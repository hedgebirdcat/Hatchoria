// ======================================
// Hatchoria
// screenNav.js
// 画面切り替え専用
// ======================================
//
// 各画面(ホーム/アドベンチャー/ゲーム/ガチャ)の
// 表示切り替えだけを担当する。
//
// 他の機能(ゲーム本体・ガチャ・ホーム表示など)は
// それぞれ独立したファイルに任せ、ここからは
// CustomEvent で「今この画面に入った」ことだけを知らせる。
// これにより、screenNav.js は他のファイルの中身を
// 一切知らなくてよくなる。
//
//   window に発火するイベント一覧:
//     hatchoria:enterHome    ホーム画面に入った
//     hatchoria:enterGame    ゲーム画面に入った(クイズ開始)
//     hatchoria:enterGacha   ガチャ画面に入った

const SCREENS = {
    home:          document.getElementById("home-screen"),
    adventure:     document.getElementById("story-adventure-screen"),
    game:          document.getElementById("game-screen"),
    gacha:         document.getElementById("gacha-screen"),
    friendProfile: document.getElementById("friend-profile-screen"),
    match:         document.getElementById("match-screen"),
    matchGame:     document.getElementById("match-game-screen"),
    ranking:       document.getElementById("ranking-screen"),
    dailyBonus:   document.getElementById("daily-login-bonus-screen"),
    missions:      document.getElementById("missions-screen"),
    dex:           document.getElementById("monster-dex-screen"),
    shop:          document.getElementById("shop-screen")
};

let currentScreen = "home";

function showScreen(name) {

    Object.values(SCREENS).forEach((el) => {
        if (el) el.style.display = "none";
    });

    if (SCREENS[name]) {
        SCREENS[name].style.display = "block";
    }

    currentScreen = name;

    // match.js など、画面によって表示を変えたい他のファイルへ通知する
    window.dispatchEvent(new CustomEvent("hatchoria:screenChanged", {
        detail: { screen: name }
    }));

}

function goHome() {

    document.body.classList.remove("bonus-active");
    showScreen("home");

    window.dispatchEvent(new Event("hatchoria:enterHome"));

}

// friends.js など他のファイルから画面遷移を呼べるように公開する
window.HatchoriaNav = {
    showScreen,
    goHome,
    getCurrentScreen: () => currentScreen
};

// ホーム → アドベンチャー選択画面
document.querySelector(".adventure")
    ?.addEventListener("click", () => {
        showScreen("adventure");
        window.dispatchEvent(new Event("hatchoria:tutorialAdventure"));
    });

// アドベンチャー → ホームに戻る
document.getElementById("home-btn")
    ?.addEventListener("click", goHome);

// アドベンチャー → ゲーム画面(クイズ開始)
document.querySelector(".adventure-choice")
    ?.addEventListener("click", () => {

        showScreen("game");
        window.dispatchEvent(new Event("hatchoria:enterGame"));
        window.dispatchEvent(new Event("hatchoria:tutorialGameStarted"));

    });

// ゲーム画面 → ホームに戻る
document.getElementById("back-btn")
    ?.addEventListener("click", goHome);

// ホーム → ガチャ画面
document.getElementById("home-gacha-btn")
    ?.addEventListener("click", () => {

        showScreen("gacha");
        window.dispatchEvent(new Event("hatchoria:enterGacha"));

    });

// ホーム → ショップ画面
document.getElementById("home-shop-btn")
    ?.addEventListener("click", () => {
        showScreen("shop");
        window.dispatchEvent(new Event("hatchoria:enterShop"));
    });

// ホーム → ランキング画面
const rankingDiamond = document.getElementById("home-ranking-diamond");
rankingDiamond?.addEventListener("click", () => showScreen("ranking"));
rankingDiamond?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        showScreen("ranking");
    }
});

// ランキング画面 → ホーム
document.getElementById("ranking-back-btn")
    ?.addEventListener("click", goHome);

// ガチャ画面 → ホームに戻る
document.getElementById("gacha-back-btn")
    ?.addEventListener("click", goHome);

// デイリーログインボーナス画面 → ホーム
document.getElementById("daily-login-bonus-back-btn")
    ?.addEventListener("click", goHome);

// ミッション画面 → ホーム
document.getElementById("missions-back-btn")
    ?.addEventListener("click", goHome);

// 図鑑画面 → ホーム
document.getElementById("monster-dex-back-btn")
    ?.addEventListener("click", goHome);

// ショップ → ガチャ画面
document.getElementById("shop-back-btn")
    ?.addEventListener("click", () => {
        showScreen("gacha");
        window.dispatchEvent(new Event("hatchoria:enterGacha"));
    });

// ホーム → ミッション画面
document.getElementById("home-missions-btn")
    ?.addEventListener("click", () => {
        showScreen("missions");
        window.dispatchEvent(new Event("hatchoria:enterMissions"));
    });

// フレンドプロフィール画面 → ホームに戻る
document.getElementById("friend-profile-back-btn")
    ?.addEventListener("click", goHome);

// マッチ画面 → ホームに戻る
document.getElementById("match-back-btn")
    ?.addEventListener("click", goHome);

// game.js から「ホームに戻りたい」という要求を受けたら戻る
// (ゲームオーバー時・全問終了時など)
window.addEventListener("hatchoria:requestHome", goHome);
