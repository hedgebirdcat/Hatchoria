// ======================================
// Hatchoria - 初回チュートリアル
// ======================================

let tutorialStage = "idle";
let tutorialStarted = false;
let elements = {};

function player() {
    return window.HatchoriaPlayer;
}

function isActive() {
    return Boolean(player() && player().tutorialCompleted === false);
}

function targetFor(stage) {
    if (stage === "homeAdventure") return document.querySelector("#home-screen .adventure");
    if (stage === "adventure") return document.querySelector("#story-adventure-screen .adventure-choice");
    if (stage === "answer") return document.getElementById("ans-input");
    if (stage === "correct") return document.getElementById("next-btn");
    if (stage === "wrong") return document.getElementById("ans-input");
    return null;
}

function clearTarget() {
    document.querySelectorAll(".tutorial-target").forEach((node) => node.classList.remove("tutorial-target"));
    elements.spotlight?.classList.remove("show");
}

function positionSpotlight(target) {
    if (!target || !elements.spotlight) return;
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const padding = 10;
    elements.spotlight.style.left = `${Math.max(4, rect.left - padding)}px`;
    elements.spotlight.style.top = `${Math.max(4, rect.top - padding)}px`;
    elements.spotlight.style.width = `${rect.width + padding * 2}px`;
    elements.spotlight.style.height = `${rect.height + padding * 2}px`;
    elements.spotlight.classList.add("show");
}

function setStage(stage, text) {
    if (!isActive()) return;
    tutorialStage = stage;
    clearTarget();
    const target = targetFor(stage);
    if (target) {
        target.classList.add("tutorial-target");
        requestAnimationFrame(() => positionSpotlight(target));
    }
    elements.text.textContent = text;
    elements.overlay.classList.add("show");
    elements.overlay.dataset.stage = stage;
}

function hideGuide() {
    elements.overlay.classList.remove("show");
    clearTarget();
}

function startAfterStarter() {
    if (!isActive()) return;
    tutorialStarted = true;
    setStage("homeAdventure", "まずは「ストーリー＆育成」を押してみましょう。ほかのボタンはチュートリアル終了まで使えません。");
}

function startAdventureGuide() {
    if (!isActive()) return;
    setStage("adventure", "次に「冒険」を押して、英単語クイズを始めましょう。");
}

function startAnswerGuide() {
    if (!isActive()) return;
    setStage("answer", "問題の英単語の意味を答えの欄に入力して、「決定！」を押しましょう。");
}

function correctGuide(event) {
    if (!isActive()) return;
    const gained = event.detail?.gainedXP || 0;
    const combo = event.detail?.combo || 0;
    const comboText = combo > 1 ? `現在${combo}コンボです。連続正解するとコンボが続きます。` : "正解を続けるとコンボが増え、ボーナスXPを狙えます。";
    setStage("correct", `正解！ +${gained}XPとコインが入りました。${comboText}「次へ進む」を押してください。`);
}

function wrongGuide(event) {
    if (!isActive()) return;
    setStage("wrong", `答えが違います。正解は表示せず、もう一度答えを考えて入力してみましょう。`);
}

async function finishTutorial() {
    const data = player();
    if (!isActive()) return;
    data.tutorialCompleted = true;
    tutorialStage = "finished";
    clearTarget();
    // クイズ終了時にゲーム本体が表示するクリア画面と重ならないようにする。
    const clearOverlay = document.getElementById("clear-overlay");
    if (clearOverlay) {
        clearOverlay.classList.remove("show");
        clearOverlay.style.display = "none";
    }
    elements.text.textContent = "チュートリアルは終了です！これからは自由にHatchoriaを遊んでみてください。";
    elements.finishButton.hidden = false;
    elements.overlay.classList.add("show");
    await window.HatchoriaSave?.save?.();
}

function resumeAfterPlayerReady() {
    const data = player();
    if (!data || data.starterChosen !== true || data.tutorialCompleted !== false) return;
    // Firebaseからの復元時はstarterChosenイベントが発火しないため、ホーム誘導を復元する。
    tutorialStarted = true;
    setStage("homeAdventure", "まずは「ストーリー＆育成」を押してみましょう。ほかのボタンはチュートリアル終了まで使えません。");
}

function continueToGame() {
    elements.finishButton.hidden = true;
    hideGuide();
    window.HatchoriaNav?.goHome();
}

function bindNavigationGuards() {
    document.addEventListener("click", (event) => {
        if (!isActive() || !tutorialStarted) return;
        // プレゼントボックスはチュートリアル中でも確認できるようにする。
        // 開いた後の閉じる・受け取る操作もギフトオーバーレイ内として許可する。
        const targetElement = event.target?.closest ? event.target : event.target?.parentElement;
        const allowed = targetElement?.closest?.(".tutorial-target, #tutorial-finish-btn, #home-gift-btn, #gift-overlay")
            || event.composedPath?.().some((node) => node?.id === "home-gift-btn" || node?.id === "gift-overlay");
        if (!allowed) {
            const current = window.HatchoriaNav?.getCurrentScreen();
            if (current === "home" || current === "adventure" || current === "game") event.stopImmediatePropagation();
        }
    }, true);
}

window.HatchoriaTutorial = {
    isActive,
    startAfterStarter,
    startAdventureGuide,
    startAnswerGuide,
    correctGuide,
    wrongGuide
};

window.addEventListener("DOMContentLoaded", () => {
    elements = {
        overlay: document.getElementById("tutorial-overlay"),
        spotlight: document.getElementById("tutorial-spotlight"),
        text: document.getElementById("tutorial-text"),
        finishButton: document.getElementById("tutorial-finish-btn")
    };
    if (!elements.overlay) return;
    elements.finishButton.addEventListener("click", continueToGame);
    bindNavigationGuards();
    window.addEventListener("resize", () => {
        const target = document.querySelector(".tutorial-target");
        if (target && isActive()) positionSpotlight(target);
    });
    window.addEventListener("scroll", () => {
        const target = document.querySelector(".tutorial-target");
        if (target && isActive()) positionSpotlight(target);
    }, true);
});

window.addEventListener("hatchoria:starterChosen", startAfterStarter);
window.addEventListener("hatchoria:playerReady", resumeAfterPlayerReady);
window.addEventListener("hatchoria:tutorialAdventure", startAdventureGuide);
window.addEventListener("hatchoria:tutorialGameStarted", startAnswerGuide);
window.addEventListener("hatchoria:tutorialCorrect", (event) => correctGuide(event));
window.addEventListener("hatchoria:tutorialWrong", (event) => wrongGuide(event));
window.addEventListener("hatchoria:tutorialFinished", finishTutorial);
