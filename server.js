const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const players = {};
const hosts = {};
const room = {};

const fs = require('fs').promises;
const path = require('path');

// Khai báo thư mục chứa các file .txt
const dataDirectory = path.join(__dirname, './backend_file/khoidong');

/**
 * Hàm tách nội dung A và B từ một dòng đã chọn.
 * Format: Nội dung A * Nội dung B
 * @param {string} line - Dòng text cần xử lý
 * @returns {{noiDungA: string, noiDungB: string} | null}
 */
function processLine(line) {
  // Bỏ qua nếu dòng rỗng sau khi trim
  if (line.trim() === '') {
    return null; 
  }

  const separatorIndex = line.indexOf('*'); 

  if (separatorIndex === -1) {
    // Trường hợp dòng không có dấu *
    return {
      noiDungA: line.trim(),
      noiDungB: 'N/A (Không có dấu *)'
    };
  }

  const noiDungA = line.substring(0, separatorIndex).trim();
  const noiDungB = line.substring(separatorIndex + 1).trim();

  // Đã loại bỏ 'originalLine'
  return {
    noiDungA,
    noiDungB
  };
}


/**
 * Hàm chính để đọc từng file, chọn ngẫu nhiên 1 dòng và xử lý.
 */
async function getOneRandomLinePerFile() {
  try {
    // 1. Đọc danh sách file và lọc lấy file .txt
    const files = await fs.readdir(dataDirectory);
    const txtFiles = files.filter(file => file.endsWith('.txt'));

    if (txtFiles.length === 0) {
      console.log('Không tìm thấy file .txt nào trong thư mục "data".');
      return [];
    }
    
    // Tạo một mảng các "lời hứa" để xử lý từng file
    const resultsPromises = txtFiles.map(async (fileName) => {
      const filePath = path.join(dataDirectory, fileName);
      
      // 2. Đọc nội dung file
      const content = await fs.readFile(filePath, 'utf8');
      
      // 3. Tách nội dung thành các dòng và lọc bỏ dòng trống
      const allLines = content.split(/\r?\n/).filter(line => line.trim() !== '');

      if (allLines.length === 0) {
        return { 
            fileName, 
            data: null, 
            status: 'EMPTY' 
        };
      }
      
      // 4. Chọn 1 dòng ngẫu nhiên
      const randomIndex = Math.floor(Math.random() * allLines.length);
      const randomLine = allLines[randomIndex];

      // 5. Tách nội dung A và B
      const processedData = processLine(randomLine);

      return {
        fileName,
        data: processedData,
        status: 'OK'
      };
    });

    // Chờ tất cả các file được xử lý xong
    const finalResults = await Promise.all(resultsPromises);
    
    // Lọc các kết quả bị lỗi hoặc trống
    const successfulResults = finalResults.filter(r => r.data !== null);

    // 6. Hiển thị kết quả
    // console.log(`Đã cố gắng xử lý ${txtFiles.length} file.`);
    // console.log(`Tổng cộng có ${successfulResults.length} dòng hợp lệ được chọn.`);
    // console.log('================================================================');

    // successfulResults.forEach((result, index) => {
    //     // Đã bỏ 'originalLine' ra khỏi đây
    //     const { noiDungA, noiDungB } = result.data;
    //     console.log(`[${index + 1}/${successfulResults.length}] File: ${result.fileName}`);
    //     // Đã xóa dòng log 'Dòng gốc'
    //     console.log(`     A: ${noiDungA}`);
    //     console.log(`     B: ${noiDungB}`);
    //     console.log('---');
    // });
    
    // Trả về mảng dữ liệu đã xử lý để dùng tiếp
    // Kết quả sẽ là một mảng các object, kèm theo tên file
    return successfulResults.map(r => ({
        fileName: r.fileName,
        noiDungA: r.data.noiDungA,
        noiDungB: r.data.noiDungB
    }));

  } catch (err) {
    console.error('Đã xảy ra lỗi trong quá trình xử lý file:', err.message);
    return [];
  }
}

app.use(express.static('public'));

io.on('connection', socket => {
    const isHost = socket.handshake.query.role === 'host';
    if (isHost) {
        console.log('Host connected:', socket.id);
        let rm = (Math.floor(Math.random() * 900000) + 100000).toString();//generate room code
        if (room[rm]) {
            for (let i = 100000; i < 999999; i++) {
                if (!room[i]) {
                    rm = i.toString();
                    room[rm] = {};
                    break;
                }
            }
        }
        else room[rm] = {};
        room[rm]["host"] = socket.id;
        hosts[socket.id] = {
            id: socket.id,
            room_code: rm,
        }//create host
        console.log('- Number of hosts:', Object.keys(hosts).length);
        io.to(socket.id).emit('host-registered', { room_code: rm });//send room code to host
        socket.on('remove_player', data => {//delete player by host
            let { play_id } = data;
            if (room[rm][play_id]) {
                delete room[rm][play_id];
                io.to(play_id).emit('removed_by_host');
            }
        });
        socket.on('playing_khoidong', data => {
            getOneRandomLinePerFile().then(finalDataArray => {
                room[rm]['questions'] = finalDataArray;
                for (let i in room[rm]) {
                    if (players[i])
                        io.to(i).emit('khoidong', {first_question: room[rm]['questions'][0]["noiDungA"], player_playing: data.player_playing, number_of_players: data.number_of_players});//notify players  
                }
                socket.emit('khoidong', {first_question: room[rm]['questions'][0]});//notify host
            });
        });
        socket.on('correct_answer', data => {//player answered correctly, need to next question
            let { player_playing, question_number } = data;
            // console.log(player_playing, question_number);
            room[rm][player_playing].score += 10;
            room[rm][player_playing].combo += 1;
            if (room[rm][player_playing].combo === 5) {
                room[rm][player_playing].score += 20; //bonus for 5 correct answers in a row
                room[rm][player_playing].combo = 0;
                for (let i in room[rm]){
                    if (players[i]) io.to(i).emit('bonus');
                }
                socket.emit('bonus');
            }
            for (let i in room[rm]){
                if (players[i]){
                    io.to(i).emit('correct_answer', {play_score: room[rm][player_playing].score, question_number: question_number + 1});//players
                    if (question_number < 9) io.to(i).emit('next_question', {
                        next_question: room[rm]['questions'][question_number + 1]["noiDungA"]
                    });//more questions if not 10 questions
                }
            }
            socket.emit('answer_correct', {play_score: room[rm][player_playing].score});//host
            if (question_number < 9) socket.emit('next_question', {next_question: room[rm]['questions'][question_number + 1]});
            else{
                for (let i in room[rm]){
                    if (players[i]) io.to(i).emit('game_over');
                }
                socket.emit('game_over');
            }
        });
        socket.on('wrong_answer', data => {//player answered wrongly, need to next question
            let { player_playing, question_number } = data;
            room[rm][player_playing].combo = 0;
            for (let i in room[rm]){
                if (players[i]){
                    io.to(i).emit('wrong_answer', {question_number: question_number + 1});//players
                    if (question_number < 9) io.to(i).emit('next_question', {
                        next_question: room[rm]['questions'][question_number + 1]["noiDungA"]
                    });
                }
            }
            if (question_number < 9) socket.emit('next_question', {next_question: room[rm]['questions'][question_number + 1]});
            else{
                for (let i in room[rm]){
                    if (players[i]) io.to(i).emit('game_over');
                }
                socket.emit('game_over');
            }
        });
        socket.on('skip_answer', data => {//player answered wrongly, need to next question
            let { player_playing, question_number } = data;
            room[rm][player_playing].combo = 0;
            for (let i in room[rm]){
                if (players[i]){
                    if (question_number < 9) io.to(i).emit('next_question', {
                        next_question: room[rm]['questions'][question_number + 1]["noiDungA"]
                    });
                }
            }
            if (question_number < 9) socket.emit('next_question', {next_question: room[rm]['questions'][question_number + 1]});
            else{
                for (let i in room[rm]){
                    if (players[i]) io.to(i).emit('game_over');
                }
                socket.emit('game_over');
            }
        });
        socket.on('time_up', () => {
            for (let i in room[rm]){
                if (players[i]) io.to(i).emit('game_over');
            }
            socket.emit('game_over');
        });
        socket.on('start_game', () => {
            console.log('Game started in room:', rm);
            // getOneRandomLinePerFile().then(finalDataArray => {
            //     console.log('Dữ liệu cuối cùng (mảng object) để sử dụng trong JS:');
            //     console.log(finalDataArray);
            //     // finalDataArray bây giờ sẽ có dạng:
            //     // [
            //     //   { fileName: 'file1.txt', noiDungA: '...', noiDungB: '...' },
            //     //   { fileName: 'file2.txt', noiDungA: '...', noiDungB: '...' },
            //     //   ...
            //     // ]
            // });
            let ls = [];
            for (let i in room[rm]){
                if (players[i]) ls.push(room[rm][i].name);
            }
            console.log(ls);
            for (let i in room[rm]) {
                if (players[i]) io.to(i).emit('game_start', {player_list: ls});//notify players
            }
        });
        socket.on('get_player_list', () => {
            let ls = [];//lấy danh sách người chơi
            for (let i in room[rm]){
                if (players[i]) ls.push([room[rm][i].name, i]);
            }
            socket.emit('game_start', {player_list: ls});//send player list to host
        });
        socket.on('disconnect', () => {
            console.log('Host disconnected:', socket.id);
            for (let i in room[hosts[socket.id].room_code]) {
                if (players[i]) socket.to(i).emit('removed_by_host');
            }
            delete room[hosts[socket.id].room_code];
            delete hosts[socket.id];
            console.log('- Number of hosts:', Object.keys(hosts).length);
        });
        return;
    }
    console.log('User connected:', socket.id);
    // console.log('- Number of players:', Object.keys(players).length);
    socket.on('player_joining', data => {
        let { code, play_name } = data;
        if (room[code]) {
            room[code][socket.id] = {
                id: socket.id,
                name: play_name,
                score: 0,
                combo: 0,
            };
            players[socket.id] = code;
            io.to(socket.id).emit('player_joined', { success: true, code, play_name });//confirm joining
            io.to(room[code]["host"]).emit('new_player', { play_id: socket.id, play_name });//send to host
        }
        else{
            io.to(socket.id).emit('player_joined', { success: false });//reject joining
        }
    });
    
    //player disconnect
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        if (players[socket.id] in room){
            delete room[players[socket.id]][socket.id];//delete player from play room if exists
            io.to(room[players[socket.id]]["host"]).emit('player_left', { play_id: socket.id });//send to host
        }
        delete players[socket.id];
         
        // for (let rm in room) {
        //     if (room[rm][socket.id]) {
        //         delete room[rm][socket.id];//delete player from play room if exists
        //         io.to(room[rm]["host"]).emit('player_left', { play_id: socket.id }); //send to host
        //         break;
        //     }
        // }
        // console.log('- Number of players:', Object.keys(players).length);
    });    
    // console.log('Player connected:', socket.id);

    // // Gán playerId
    // players[socket.id] = {
    //     name: "Null",
    //     score: 0,
    // };

    // // socket.emit('init', { id: socket.id, players });
    // // socket.broadcast.emit('player-joined', { id: socket.id, player: players[socket.id] });

    // // // Nhận vị trí mới
    // // socket.on('move', data => {
    // //     if (players[socket.id]) {
    // //         players[socket.id].x = data.x;
    // //         players[socket.id].y = data.y;
    // //         socket.broadcast.emit('player-moved', { id: socket.id, x: data.x, y: data.y });
    // //     }
    // // });

    // // Ngắt kết nối
    // socket.on('disconnect', () => {
    //     console.log('User disconnected:', socket.id);
    //     delete players[socket.id];
    //     socket.broadcast.emit('player-left', socket.id);
    // });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server chạy port ${PORT}`);
});
app.get('/host', (req, res) => {
    res.sendFile(__dirname + '/public/host.html');
});

//Ko có wifi thì chạy 169.254.110.133:3000