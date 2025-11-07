let StartTime = 0, current_player = 1, current_question = 1, player_list = [], audio = null;

function SetPlayer(number){
    if (player_list.length === 0){
        current_player = number;
        socket.emit('get_player_list');
    }
    else{
        current_player = number;
        let k = "play-" + number;
        // document.getElementById("play-1").classList.remove("playing");
        // document.getElementById("play-2").classList.remove("playing");
        // document.getElementById("play-3").classList.remove("playing");
        // document.getElementById("play-4").classList.remove("playing");
        for (let i = 0; i < player_list.length; i++){
            document.getElementById("play-" + (i + 1)).classList.remove("playing");
        }
        document.getElementById(k).classList.add("playing");
    }
}
socket.on('game_start', data => { //Lấy list player từ host
    player_list = data.player_list;
    let k = "play-" + current_player;
    for (let i = 0; i < player_list.length; i++){
        document.getElementById("play-" + (i + 1)).classList.remove("playing");
    }
    document.getElementById(k).classList.add("playing");
});
function Start(){
    socket.emit('playing_khoidong', {player_playing: current_player, number_of_players: player_list.length});
}
socket.on('khoidong', data => {
    current_question = 1;
    document.getElementById("question-box").innerText = data.first_question["noiDungA"];
    document.getElementById("answer-box").innerText = data.first_question["noiDungB"];
    Countdown();
});
function Countdown(){
    StartTime = Date.now()
    audio = new Audio("./media/60_cnt.mp3");
    audio.play().catch(err => console.error(err));
    audio.addEventListener('playing', () => {Play();});
}
function Play(){
    Tm = 60000 - Date.now() + StartTime;
    document.getElementById("showtime").innerText = parseInt(Tm / 1000) + 1;
    if (Tm > 0) requestAnimationFrame(Play);
    else {
        document.getElementById("showtime").innerText = "0";
        socket.emit('time_up');
    }
}

socket.on('answer_correct', data => {
    document.getElementById("score-" + current_player).innerText = "(" + data.play_score + ")";
});

function Correct(){
    let play_circle = "qu-" + current_question;
    document.getElementById(play_circle).style.background = "lime";
    current_question += 1;
    socket.emit('correct_answer', { player_playing: player_list[current_player - 1][1], question_number: current_question - 2 });
}
function Wrong(){
    let play_circle = "qu-" + current_question;
    document.getElementById(play_circle).style.background = "red";
    current_question += 1;
    socket.emit('wrong_answer', { player_playing: player_list[current_player - 1][1], question_number: current_question - 2  });
}

function Skip(){
    current_question += 1;
    socket.emit('skip_answer', { player_playing: player_list[current_player - 1][1], question_number: current_question - 2  });
}
socket.on('next_question', data => {
    document.getElementById("question-box").innerText = data.next_question["noiDungA"];
    document.getElementById("answer-box").innerText = data.next_question["noiDungB"];
});
socket.on('game_over', () => {
    audio.pause();
    audio.currentTime = 0;
    audio.src = "";
    audio = null;
    current_player = 1;
    current_question = 1;
    for (let i = 1; i<=10; i++){
        document.getElementById("qu-" + i).style.background = "white";
    }
    document.getElementById("question-box").innerText = "";
    document.getElementById("answer-box").innerText = "";
    for (let i = 0; i < player_list.length; i++){
        document.getElementById("play-" + (i + 1)).classList.remove("playing");
    }
});

socket.on('bonus', () => {
    let audio2 = new Audio("./media/bonus.mp3");
    audio2.play().catch(err => console.error(err));
});