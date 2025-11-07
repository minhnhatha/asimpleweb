let StartTime = 0, player_playing = 1, audio = null;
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
    else document.getElementById("showtime").innerText = "0";
}

socket.on('khoidong', data => {
    player_playing = data.player_playing;
    let k = "play-" + player_playing;
    document.getElementById(k).classList.add("playing");
    document.getElementById("question-box").innerText = data.first_question;
    Countdown();
});

socket.on('next_question', data => {
    document.getElementById("question-box").innerText = data.next_question;
});
socket.on('correct_answer', data => {
    document.getElementById("score-" + player_playing).innerText = "(" + data.play_score + ")";
    document.getElementById("qu-" + data.question_number).style.background = "lime";
});
socket.on('wrong_answer', data => {
    document.getElementById("qu-" + data.question_number).style.background = "red";
});

socket.on('game_over', () => {
    audio.pause();
    audio.currentTime = 0;
    audio.src = "";
    audio = null;
    for (let i = 1; i<=10; i++){
        document.getElementById("qu-" + i).style.background = "white";
    }
    document.getElementById("question-box").innerText = "";
    document.getElementById("showtime").innerText = "0";
    let k = "play-" + player_playing;
    document.getElementById(k).classList.remove("playing");
});

socket.on('bonus', () => {
    let audio2 = new Audio("./media/bonus.mp3");
    audio2.play().catch(err => console.error(err));
});