// ======================================
// Hatchoria
// profile.js
// プロフィール・設定・アカウント作成(Firebase統一版)
// ======================================
//
// アカウント名・フレンドコードは save.js が管理する
// Firestore上のプレイヤーデータ(accountName / friendCode)を
// そのまま読み書きする。ここではローカルの username/usercode は持たない。

import { getPlayerData, saveGame } from "./save.js";
import { deletePlayerAccountData, registerFriendCode } from "./gameFirebase.js";
import { auth } from "./firebase.js";
import {
    deleteUser,
    signOut
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

const DEFAULT_MONSTER = "leaf";
const DEFAULT_GOAL = 50;
const NAME_CHANGE_COST = 1500;

// レベルに応じて自動解除される称号一覧
const TITLES = [
    { id: "beginner",   label: "ハッチョリア見習い", minLevel: 1 },
    { id: "apprentice", label: "見習い調教師",       minLevel: 10 },
    { id: "skilled",    label: "一人前の調教師",     minLevel: 30 },
    { id: "veteran",    label: "熟練の調教師",       minLevel: 50 },
    { id: "legend",     label: "伝説の調教師",       minLevel: 80 },
    { id: "friendTop",  label: "フレンドランキング1位", minLevel: 0, unlockKey: "friendRankingTopTitleUnlocked" },
    { id: "overallTop", label: "総合ランキング1位",     minLevel: 0, unlockKey: "overallRankingTopTitleUnlocked" },
    { id: "leafCharacter100",  label: "雑草魂の持ち主",       minLevel: 0, characterId: "leaf" },
    { id: "fireCharacter100",  label: "火力の先へ",           minLevel: 0, characterId: "fire" },
    { id: "waterCharacter100", label: "水に流せない実力",     minLevel: 0, characterId: "water" }
];

function isTitleUnlocked(title, player) {
    if (title.unlockKey) return player?.[title.unlockKey] === true;
    if (title.characterId) return player?.missions?.characterTitles?.[title.id] === true;
    return Number(player?.level) >= title.minLevel;
}

function getTitleLabel(id) {
    const t = TITLES.find((t) => t.id === id);
    return t ? t.label : "なし";
}

const TITLE_IMAGES = {
    beginner: "assets/images/syougou-HatchOria.png",
    apprentice: "assets/images/syougou-minarai.png",
    skilled: "assets/images/syougou-itininmae.png",
    veteran: "assets/images/syougou-zyukuren.png",
    legend: "assets/images/syougou-densetsu.png",
    friendTop: "assets/images/syougou-friendtop.png",
    overallTop: "assets/images/syougou-zensekaisimeitehai.png",
    leafCharacter100: "assets/images/syougou-reef-1.png",
    fireCharacter100: "assets/images/syougou-fire-1.png",
    waterCharacter100: "assets/images/syougou-water-1.png"
};

function getTitleDisplayHtml(id) {
    const label = getTitleLabel(id);
    const imageSrc = TITLE_IMAGES[id];
    return imageSrc
        ? `<img class="profile-title-image" src="${imageSrc}" alt="${label}" title="${label}">`
        : label;
}

let selectedTitleId = "";

function getTitleImageSrc(id) {
    return TITLE_IMAGES[id] || "";
}

function getTitleDescription(title) {
    if (!title) return "称号を付けずにプレイします。";
    if (title.id === "friendTop") return "フレンドランキング1位になることで獲得できます。";
    if (title.id === "overallTop") return "総合ランキング1位になることで獲得できます。";
    if (title.characterId) return `${title.characterId === "leaf" ? "草" : title.characterId === "fire" ? "火" : "水"}属性モンスターをレベル100にすると獲得できます。`;
    return `モンスターレベル${title.minLevel}達成で解放される称号です。`;
}

function updateTitleDescription() {
    if (!els.titleDescription) return;
    const title = TITLES.find((item) => item.id === selectedTitleId);
    els.titleDescription.innerText = title ? getTitleDescription(title) : "称号を付けずにプレイします。";
}

function renderTitleOptions(player) {
    if (!els.titleOptions) return;

    const options = [{ id: "", label: "称号なし", minLevel: 0 }, ...TITLES];
    els.titleOptions.innerHTML = options.map((title) => {
        const isLocked = title.id && !isTitleUnlocked(title, player);
        const imageSrc = getTitleImageSrc(title.id);
        const selected = title.id === selectedTitleId;
        const lockedClass = isLocked ? " locked" : "";
        const selectedClass = selected ? " selected" : "";
        const lockMark = isLocked ? `<span class="title-option-lock" aria-label="未解放">🔒</span>` : "";
        const visual = imageSrc && isLocked
            ? `<div class="title-option-shadow"><img class="title-option-image" src="${imageSrc}" alt="未入手の称号"><span>?</span></div>`
            : imageSrc
                ? `<img class="title-option-image" src="${imageSrc}" alt="${title.label}">`
            : `<div class="title-option-text">${title.label}</div>`;
        return `<button type="button" class="title-option-card${lockedClass}${selectedClass}" data-title-id="${title.id}" data-locked="${Boolean(isLocked)}">
            ${visual}${lockMark}<div class="title-option-name">${title.label}</div>
        </button>`;
    }).join("");

    els.titleOptions.querySelectorAll(".title-option-card").forEach((button) => {
        button.addEventListener("click", () => {
            if (button.dataset.locked === "true") {
                const lockedTitle = TITLES.find((item) => item.id === button.dataset.titleId);
                els.titleDescription.innerText = lockedTitle
                    ? getTitleDescription(lockedTitle)
                    : "この称号はまだ選択できません。";
                return;
            }
            selectedTitleId = button.dataset.titleId || "";
            const player = getPlayerData();
            const newTitleId = player?.missions?.newTitleNotice;
            if (newTitleId && newTitleId === selectedTitleId) {
                delete player.missions.newTitleNotice;
                saveGame().catch((error) => console.error("称号通知の保存に失敗しました。", error));
                window.dispatchEvent(new Event("hatchoria:titleNoticeCleared"));
            }
            els.titleOptions.querySelectorAll(".title-option-card").forEach((option) => {
                option.classList.toggle("selected", option.dataset.titleId === selectedTitleId);
            });
            updateTitleDescription();
        });
    });
}

let els = {};

function cacheElements() {

    els = {
        settingBtn: document.getElementById("setting-btn"),
        settingMenuOverlay: document.getElementById("setting-menu-overlay"),
        settingMenuCloseBtn: document.getElementById("setting-menu-close-btn"),
        menuProfileBtn: document.getElementById("menu-profile-btn"),
        menuAccountBtn: document.getElementById("menu-account-btn"),
        menuLogoutBtn: document.getElementById("menu-logout-btn"),
        accountOverlay: document.getElementById("account-overlay"),
        accountResetBtn: document.getElementById("account-reset-btn"),
        accountDeleteBtn: document.getElementById("account-delete-btn"),
        accountDeleteConfirmArea: document.getElementById("account-delete-confirm-area"),
        accountDeleteRequiredName: document.getElementById("account-delete-required-name"),
        accountDeleteNameInput: document.getElementById("account-delete-name-input"),
        accountDeleteMessage: document.getElementById("account-delete-message"),
        accountDeleteConfirmBtn: document.getElementById("account-delete-confirm-btn"),
        accountCloseBtn: document.getElementById("account-close-btn"),

        profileOverlay: document.getElementById("profile-overlay"),
        profileCloseBtn: document.getElementById("profile-close-btn"),
        profileCopyBtn: document.getElementById("profile-copy-btn"),
        profileNameDisplay: document.getElementById("profile-name-display"),
        profileCodeDisplay: document.getElementById("profile-code-display"),
        profileRankDisplay: document.getElementById("profile-rank-display"),

        nameEditBtn: document.getElementById("profile-name-edit-btn"),
        nameEditBox: document.getElementById("profile-name-edit-box"),
        nameInput: document.getElementById("profile-name-input"),
        nameCostNote: document.getElementById("profile-name-cost-note"),
        nameSaveBtn: document.getElementById("profile-name-save-btn"),
        nameCancelBtn: document.getElementById("profile-name-cancel-btn"),

        titleDisplay: document.getElementById("profile-title-display"),
        titleEditBtn: document.getElementById("profile-title-edit-btn"),
        titleEditBox: document.getElementById("profile-title-edit-box"),
        titleOptions: document.getElementById("profile-title-options"),
        titleDescription: document.getElementById("profile-title-description"),
        titleSaveBtn: document.getElementById("profile-title-save-btn"),
        titleCancelBtn: document.getElementById("profile-title-cancel-btn"),

        introDisplay: document.getElementById("profile-intro-display"),
        introEditBtn: document.getElementById("profile-intro-edit-btn"),
        introEditBox: document.getElementById("profile-intro-edit-box"),
        introInput: document.getElementById("profile-intro-input"),
        introSaveBtn: document.getElementById("profile-intro-save-btn"),
        introCancelBtn: document.getElementById("profile-intro-cancel-btn"),

        accountCreationOverlay: document.getElementById("account-creation-overlay"),
        accountNameInput: document.getElementById("account-name-input"),
        accountSubmitBtn: document.getElementById("account-submit-btn"),

        starterSelectOverlay: document.getElementById("starter-select-overlay"),
        starterEggChoices: Array.from(document.querySelectorAll(".starter-egg-choice"))
    };

}

// ======================================
// フレンドコード生成
// ======================================

function generateFriendCode() {

    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let result = "";

    for (let i = 0; i < 10; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    return result;

}

// ======================================
// 初回アカウント名設定(フレンドコード未発行の場合のみ)
// ======================================

function checkAccountSetup() {

    const player = getPlayerData();

    if (!player) return;

    if (!player.friendCode) {

        els.accountCreationOverlay.classList.add("show");
        return;

    }

    // アカウントはあるが、卵をまだ選んでいない
    // (リセット直後など)場合は選択画面を出す
    if (player.starterChosen === false) {
        els.starterSelectOverlay.classList.add("show");
    }

}

function submitAccountName() {

    const player = getPlayerData();

    if (!player) return;

    const inputName = els.accountNameInput.value.trim();

    if (!inputName) {
        alert("アカウント名を入力してください！");
        return;
    }

    player.accountName = inputName;
    player.friendCode = generateFriendCode();
    if (player.tutorialCompleted === undefined) player.tutorialCompleted = false;

    saveGame();
    registerFriendCode(player.friendCode, player.accountName);

    els.accountCreationOverlay.classList.remove("show");
    els.starterSelectOverlay.classList.add("show");

}

// ======================================
// 卵選択(新規登録時、最初にどちらのモンスターを
// 育てるか選ぶ)
// ======================================

function handleStarterChoice(type) {

    const player = getPlayerData();
    if (!player) return;

    player.monster = type;
    player.monsterLevel = 1;
    player.starterChosen = true;
    if (player.tutorialCompleted === undefined) player.tutorialCompleted = false;

    saveGame();

    els.starterSelectOverlay.classList.remove("show");

    // ホーム画面の表示更新・ログインボーナス確認をトリガーする
    window.dispatchEvent(new Event("hatchoria:playerReady"));
    window.dispatchEvent(new Event("hatchoria:starterChosen"));

}

// ======================================
// 設定メニュー
// ======================================

function openSettingMenu() {
    els.settingMenuOverlay.classList.add("show");
}

function closeSettingMenu() {
    els.settingMenuOverlay.classList.remove("show");
}

async function logout() {

    const ok = confirm("本当にログアウトしますか？");
    if (!ok) return;

    if (els.menuLogoutBtn) {
        els.menuLogoutBtn.disabled = true;
        els.menuLogoutBtn.textContent = "ログアウト中…";
    }

    try {
        await signOut(auth);
        window.location.replace("index.html");
    } catch (error) {
        console.error("ログアウトに失敗しました。", error);
        if (els.menuLogoutBtn) {
            els.menuLogoutBtn.disabled = false;
            els.menuLogoutBtn.innerHTML = `
                <svg class="logout-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H12v2H6.5a.5.5 0 0 0-.5.5v15a.5.5 0 0 0 .5.5H12v2H6.5A2.5 2.5 0 0 1 4 19.5v-15Z"/>
                    <path d="M13 7l1.4-1.4L20.9 12l-6.5 6.4L13 17l4-4H8v-2h9l-4-4Z"/>
                </svg>
                ログアウト`;
        }
        alert("ログアウトに失敗しました。通信状態を確認してもう一度お試しください。");
    }
}

// ======================================
// プロフィール確認
// ======================================

function openProfile() {

    const player = getPlayerData();

    els.settingMenuOverlay.classList.remove("show");

    els.profileNameDisplay.innerText = player ? player.accountName : "---";
    els.profileCodeDisplay.innerText = player ? player.friendCode : "----------";
    els.profileRankDisplay.innerText = player ? "Lv." + player.level : "Lv.1";
    els.titleDisplay.innerHTML = player ? getTitleDisplayHtml(player.title) : "なし";
    els.introDisplay.innerText = (player && player.selfIntro) ? player.selfIntro : "未設定";

    els.profileCopyBtn.innerText = "コピー";
    els.profileCopyBtn.classList.remove("copied");

    // 編集ボックスは毎回閉じた状態から始める
    els.nameEditBox.classList.remove("show");
    els.titleEditBox.classList.remove("show");
    els.introEditBox.classList.remove("show");

    els.profileOverlay.classList.add("show");

}

function closeProfile() {
    els.profileOverlay.classList.remove("show");
}

// ======================================
// アカウント名の編集(2回目以降は1500コイン消費)
// ======================================

function openNameEdit() {

    const player = getPlayerData();
    if (!player) return;

    els.nameInput.value = player.accountName || "";

    els.nameCostNote.innerText = player.nameChangeCount > 0
        ? `変更には🪙${NAME_CHANGE_COST}コイン必要です(所持: ${player.coins})`
        : "初回の変更は無料です";

    els.nameEditBox.classList.add("show");

}

function cancelNameEdit() {
    els.nameEditBox.classList.remove("show");
}

async function saveNameEdit() {

    const player = getPlayerData();
    if (!player) return;

    const newName = els.nameInput.value.trim();

    if (!newName) {
        alert("アカウント名を入力してください。");
        return;
    }

    if (player.nameChangeCount > 0) {

        if (player.coins < NAME_CHANGE_COST) {
            alert(`コインが足りません。(変更には🪙${NAME_CHANGE_COST}必要です)`);
            return;
        }

        player.coins -= NAME_CHANGE_COST;

    }

    player.accountName = newName;
    player.nameChangeCount = (player.nameChangeCount || 0) + 1;

    await saveGame();
    registerFriendCode(player.friendCode, player.accountName);

    els.profileNameDisplay.innerText = player.accountName;
    els.nameEditBox.classList.remove("show");

    window.dispatchEvent(new Event("hatchoria:playerReady"));

}

// ======================================
// 称号の変更(レベルに応じて解除された一覧から選ぶ)
// ======================================

function openTitleEdit() {

    const player = getPlayerData();
    if (!player) return;

    selectedTitleId = player.title || "";
    renderTitleOptions(player);
    updateTitleDescription();

    els.titleEditBox.classList.add("show");

}

function cancelTitleEdit() {
    els.titleEditBox.classList.remove("show");
}

async function saveTitleEdit() {

    const player = getPlayerData();
    if (!player) return;

    player.title = selectedTitleId;

    await saveGame();

    els.titleDisplay.innerHTML = getTitleDisplayHtml(player.title);
    els.titleEditBox.classList.remove("show");
    window.dispatchEvent(new Event("hatchoria:playerReady"));

}

// ======================================
// 自己紹介の編集
// ======================================

function openIntroEdit() {

    const player = getPlayerData();
    if (!player) return;

    els.introInput.value = player.selfIntro || "";

    els.introEditBox.classList.add("show");

}

function cancelIntroEdit() {
    els.introEditBox.classList.remove("show");
}

async function saveIntroEdit() {

    const player = getPlayerData();
    if (!player) return;

    player.selfIntro = els.introInput.value.trim();

    await saveGame();

    els.introDisplay.innerText = player.selfIntro || "未設定";
    els.introEditBox.classList.remove("show");

}

function copyFriendCode() {

    const player = getPlayerData();

    if (!player) return;

    navigator.clipboard.writeText(player.friendCode).then(() => {

        els.profileCopyBtn.innerText = "コピー完了！";
        els.profileCopyBtn.classList.add("copied");

        setTimeout(() => {
            els.profileCopyBtn.innerText = "コピー";
            els.profileCopyBtn.classList.remove("copied");
        }, 2000);

    }).catch(() => {

        alert("コピーに失敗しました。お使いのブラウザを手動で選択してください。");

    });

}

// ======================================
// セーブデータのリセット
// ======================================
//
// アカウント名・フレンドコードはそのままに、
// レベル・XP・コイン・モンスター・所持アイテムを初期状態に戻す。

function resetSaveData() {

    const player = getPlayerData();

    if (!player) return;

    const ok = confirm(

        "本当に最初からやり直しますか？\n" +
        "（レベル・コイン・アイテムなどのゲーム進行データが削除されます）"

    );

    if (!ok) return;

    player.level = 1;
    player.exp = 0;
    player.coins = 0;
    player.goal = DEFAULT_GOAL;
    player.monster = null;
    player.monsterLevel = 1;
    player.inventory = [];
    player.storage = [];
    player.equippedItemId = null;
    player.starterChosen = false;

    saveGame().then(() => {
        location.reload();
    });

}

function openAccount() {

    els.settingMenuOverlay.classList.remove("show");
    els.accountOverlay.classList.add("show");

}

function closeAccount() {

    els.accountOverlay.classList.remove("show");

}

function openAccountDeleteConfirmation() {

    const player = getPlayerData();
    if (!player) return;

    els.accountDeleteRequiredName.innerText = `確認のため「${player.accountName || ""}」と同じ名前を入力してください。`;
    els.accountDeleteConfirmArea.style.display = "block";
    els.accountDeleteNameInput.value = "";
    els.accountDeleteMessage.innerText = "";
    els.accountDeleteConfirmBtn.disabled = true;
    els.accountDeleteConfirmBtn.style.opacity = ".5";
    els.accountDeleteNameInput.focus();

}

function updateAccountDeleteButton() {

    const player = getPlayerData();
    const matches = player && els.accountDeleteNameInput.value === (player.accountName || "");

    els.accountDeleteConfirmBtn.disabled = !matches;
    els.accountDeleteConfirmBtn.style.opacity = matches ? "1" : ".5";

}

async function permanentlyDeleteAccount() {

    const player = getPlayerData();
    const user = auth.currentUser;

    if (!player || !user) return;

    if (els.accountDeleteNameInput.value !== (player.accountName || "")) {
        els.accountDeleteMessage.innerText = "アカウント名が一致していません。";
        return;
    }

    els.accountDeleteConfirmBtn.disabled = true;
    els.accountDeleteConfirmBtn.innerText = "削除中...";
    els.accountDeleteMessage.innerText = "セーブデータとアカウントを削除しています。";

    try {
        await deletePlayerAccountData();
        await deleteUser(user);
        window.location.href = "index.html";
    } catch (error) {
        console.error("アカウント削除に失敗しました。", error);
        els.accountDeleteConfirmBtn.disabled = false;
        els.accountDeleteConfirmBtn.innerText = "アカウントを完全に削除する";
        els.accountDeleteMessage.innerText = error.code === "auth/requires-recent-login"
            ? "安全のため、いったんログアウトして再ログインしてからもう一度お試しください。"
            : "削除に失敗しました。時間を置いてもう一度お試しください。";
    }

}

// ======================================
// 初期化
// ======================================

window.addEventListener("DOMContentLoaded", () => {

    cacheElements();

    if (!els.settingBtn) {

        // 設定・プロフィールのUIが存在しないページでは何もしない
        return;

    }

    els.settingBtn.addEventListener("click", openSettingMenu);
    els.settingMenuCloseBtn.addEventListener("click", closeSettingMenu);
    els.menuProfileBtn.addEventListener("click", openProfile);
    els.menuAccountBtn.addEventListener("click", openAccount);
    els.menuLogoutBtn.addEventListener("click", logout);
    els.accountResetBtn.addEventListener("click", resetSaveData);
    els.accountDeleteBtn.addEventListener("click", openAccountDeleteConfirmation);
    els.accountDeleteNameInput.addEventListener("input", updateAccountDeleteButton);
    els.accountDeleteConfirmBtn.addEventListener("click", permanentlyDeleteAccount);
    els.accountCloseBtn.addEventListener("click", closeAccount);

    els.profileCloseBtn.addEventListener("click", closeProfile);
    els.profileCopyBtn.addEventListener("click", copyFriendCode);

    els.nameEditBtn.addEventListener("click", openNameEdit);
    els.nameCancelBtn.addEventListener("click", cancelNameEdit);
    els.nameSaveBtn.addEventListener("click", saveNameEdit);

    els.titleEditBtn.addEventListener("click", openTitleEdit);
    els.titleCancelBtn.addEventListener("click", cancelTitleEdit);
    els.titleSaveBtn.addEventListener("click", saveTitleEdit);

    els.introEditBtn.addEventListener("click", openIntroEdit);
    els.introCancelBtn.addEventListener("click", cancelIntroEdit);
    els.introSaveBtn.addEventListener("click", saveIntroEdit);

    els.accountSubmitBtn.addEventListener("click", submitAccountName);

    els.starterEggChoices.forEach((el) => {

        el.addEventListener("click", () => {
            handleStarterChoice(el.dataset.type);
        });

    });

});

// game.js がFirestoreからプレイヤーデータを読み込み終えたら、
// アカウント未設定(フレンドコード未発行)なら作成画面を出す
window.addEventListener("hatchoria:playerReady", checkAccountSetup);
