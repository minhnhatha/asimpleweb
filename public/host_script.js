const socket = io({query : {role: 'host'}});
const room_players = {};
socket.on('host-registered', data => {
    document.getElementById('show_code').innerText = `Mã phòng: ${data.room_code}`;
});
socket.on('new_player', data => {
    let { play_id, play_name } = data;
    room_players[play_id] = play_name;
    Waiting();
});
// socket.on('player_left', ({ play_id }) => {
//     delete room_players[play_id];
//     const player_li = document.getElementById(`player_${play_id}`);
//     if (player_li) player_li.remove();
// });
function Waiting(){
    let text_html = "";
    for (const id in room_players) {
        text_html +=`
        <div class="row text-center">
            <div class="col-1"></div>
            <div class="col-9 line_board">${room_players[id]}</div>
            <div class="col-1 line_board">
                <button type="button" id="del_button" onclick="Delete_play('${id}')"
                style="width: 5vw; border-radius: 1vw; border: none; color: white; background: red;">
                    Xóa
                </button>
            </div>
        </div>
        `;

    }
    document.getElementById("player_list").innerHTML = text_html;
}
function Delete_play(play_id){
    if (play_id in room_players) delete room_players[play_id];
    socket.emit('remove_player', { play_id });
    Waiting();
}
socket.on('player_left', ({ play_id }) => {
    if (play_id in room_players) delete room_players[play_id];
    Waiting();
});

function GameStart(){
    if (Object.keys(room_players).length === 0) alert("Cần có người chơi để bắt đầu!");
    else{
        fetch('host_player.html')
        .then(response => response.text())
        .then(html => {
            const oldScript = document.getElementById('scriptjs');
            const newScript = document.createElement('script');
            newScript.id = 'my-scriptjs';
            newScript.src = "host_player_script.js" + '?t=' + Date.now();
            oldScript.parentNode.replaceChild(newScript, oldScript);
            document.getElementById("StyleGame").innerHTML = `
                body{
                    background-repeat: no-repeat;
                    background-image: url(./image/play_bg.jpg);
                    background-size: 100%;
                    background-color: rgb(3, 12, 27);
                }
            `;
            document.getElementById('main-style').href = './player_style.css' + '?t=' + Date.now();
            document.getElementById("TheContainer").innerHTML = html;
            let k = "", cnt = 1;
            for (let i in room_players){
                k += `<div class="gs-player" onclick="SetPlayer(${cnt})" id="play-${cnt}">${room_players[i]}<br><span id="score-${cnt}">(0)</span></div>`;
                cnt += 1;
            }
            document.getElementById("player_list").innerHTML = k;
        })
        .catch(err => {
            document.getElementById("TheContainer").innerHTML = err;
        });
        socket.emit('start_game');
    }
}