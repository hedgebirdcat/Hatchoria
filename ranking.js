// ======================================
// Hatchoria
// ranking.js
// 週間ランキング表示
// ======================================

import { db, auth } from "./firebase.js";
import {
    collection,
    query,
    where,
    getDocs,
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";
import { sendFriendRequest, getFriends } from "./gameFirebase.js";
import { getPlayerData } from "./save.js";

const METRICS = {
    coins: { label: "コイン", field: "weeklyCoins", unit: "コイン" },
    exp: { label: "経験値", field: "weeklyExp", unit: "XP" },
    levels: { label: "レベル", field: "weeklyLevels", unit: "回" }
};

const TITLES = {
    beginner: "ハッチョリア見習い",
    apprentice: "見習い調教師",
    skilled: "一人前の調教師",
    veteran: "熟練の調教師",
    legend: "伝説の調教師",
    friendTop: "フレンドランキング1位",
    overallTop: "総合ランキング1位",
    leafCharacter100: "雑草魂の持ち主",
    fireCharacter100: "火力の先へ",
    waterCharacter100: "水に流せない実力"
};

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

const JAPAN_TIME_ZONE = "Asia/Tokyo";
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
let loadedPeriodKey = "";
let requestSerial = 0;
let friendRequestSerial = 0;
let friendRequestTarget = null;

function getJapanDate() {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: JAPAN_TIME_ZONE,
        year: "numeric", month: "numeric", day: "numeric"
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)));
}

function getWeeklyPeriodKey() {
    const monday = getJapanDate();
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    return `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, "0")}-${String(monday.getUTCDate()).padStart(2, "0")}`;
}

function formatDate(date) {
    return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

function getWeeklyPeriodText() {
    const monday = getJapanDate();
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const sunday = new Date(monday);
    sunday.setUTCDate(sunday.getUTCDate() + 6);
    return `集計期間：${formatDate(monday)}0時00分（${WEEKDAYS[monday.getUTCDay()]}）〜${formatDate(sunday)}23時59分59秒（${WEEKDAYS[sunday.getUTCDay()]}）`;
}

function updateWeeklyPeriod() {
    const text = getWeeklyPeriodText();
    ["friend-ranking-period", "overall-ranking-period"].forEach((id) => {
        const element = document.getElementById(id);
        if (element) element.innerText = text;
    });
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>'"]/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
    }[character]));
}

function renderRankingTitle(titleId, titleLabel) {
    const normalizedTitleId = TITLE_IMAGES[titleId]
        ? titleId
        : Object.entries(TITLES).find(([, label]) => label === titleId)?.[0]
            || Object.entries(TITLES).find(([, label]) => label === titleLabel)?.[0]
            || titleId;
    const imageSrc = TITLE_IMAGES[normalizedTitleId];
    if (imageSrc) {
        return `<img class="ranking-title-image" src="${imageSrc}" alt="${escapeHtml(titleLabel)}" title="${escapeHtml(titleLabel)}">`;
    }
    return escapeHtml(titleLabel);
}

function setActiveTab(scope, metric) {
    document.querySelectorAll(`.ranking-tab[data-ranking-scope="${scope}"]`).forEach((button) => {
        const active = button.dataset.rankingMetric === metric;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
    });
}

function renderMessage(scope, message) {
    const list = document.getElementById(`${scope}-ranking-list`);
    if (list) list.innerHTML = `<li class="ranking-empty">${escapeHtml(message)}</li>`;
}

function renderRows(scope, users, metric) {
    const list = document.getElementById(`${scope}-ranking-list`);
    if (!list) return;

    const rows = Array.from({ length: 20 }, (_, index) => {
        const rank = index + 1;
        const user = users[index];

        if (!user) {
            return `<li class="ranking-row rank-${rank} ranking-no-record-row">
                <span class="ranking-rank">${rank}</span>
                <span class="ranking-no-record">記録なし</span>
                <span></span>
                <span></span>
            </li>`;
        }

        const titleId = Object.prototype.hasOwnProperty.call(TITLES, user.title)
            ? user.title
            : Object.entries(TITLES).find(([, label]) => label === user.title)?.[0] || user.title;
        const title = TITLES[titleId] || user.title || "称号なし";
        const value = Number(user[METRICS[metric].field]) || 0;
        return `<li class="ranking-row rank-${rank}">
            <span class="ranking-rank">${rank}</span>
            <button type="button" class="ranking-name ranking-name-button" data-ranking-uid="${escapeHtml(user.uid)}" data-ranking-name="${escapeHtml(user.accountName || "名前未設定")}">${escapeHtml(user.accountName || "名前未設定")}</button>
            <span class="ranking-title">${renderRankingTitle(titleId, title)}</span>
            <span class="ranking-value">${value.toLocaleString()} ${METRICS[metric].unit}</span>
        </li>`;
    });

    list.innerHTML = rows.join("");
    list.querySelectorAll(".ranking-name-button").forEach((button) => {
        button.addEventListener("click", () => openFriendRequestModal(
            button.dataset.rankingUid,
            button.dataset.rankingName
        ));
    });
}

async function loadOverallRanking(metric) {
    const periodKey = getWeeklyPeriodKey();
    const serial = ++requestSerial;
    setActiveTab("overall", metric);
    renderMessage("overall", "ランキングを読み込んでいます…");

    try {
        const rankingQuery = query(collection(db, "users"), where("weeklyPeriodKey", "==", periodKey));
        const snapshot = await getDocs(rankingQuery);
        if (serial !== requestSerial) return;

        const users = snapshot.docs.map((doc) => ({ uid: doc.id, ...doc.data() }));
        users.sort((a, b) => {
            const difference = (Number(b[METRICS[metric].field]) || 0) - (Number(a[METRICS[metric].field]) || 0);
            return difference || String(a.accountName || "").localeCompare(String(b.accountName || ""), "ja");
        });
        renderRows("overall", users.slice(0, 20), metric);
        loadedPeriodKey = periodKey;
    } catch (error) {
        console.error("総合ランキングの取得に失敗しました。", error);
        renderMessage("overall", "ランキングを取得できませんでした。Firestoreルールを確認してください。");
    }
}

function sortRankingUsers(users, metric) {
    users.sort((a, b) => {
        const difference = (Number(b[METRICS[metric].field]) || 0) - (Number(a[METRICS[metric].field]) || 0);
        return difference || String(a.accountName || "").localeCompare(String(b.accountName || ""), "ja");
    });
    return users;
}

async function loadFriendRanking(metric) {
    const periodKey = getWeeklyPeriodKey();
    const serial = ++friendRequestSerial;
    setActiveTab("friend", metric);
    renderMessage("friend", "ランキングを読み込んでいます…");

    try {
        const currentUser = auth.currentUser;
        const currentPlayer = window.HatchoriaPlayer || getPlayerData();
        const users = [];

        // 自分は友達申請一覧の取得結果に依存させず、先に必ず追加する。
        if (currentUser && currentPlayer) {
            const ownUser = { uid: currentUser.uid, ...currentPlayer };
            if (ownUser.weeklyPeriodKey !== periodKey) {
                ownUser.weeklyPeriodKey = periodKey;
                ownUser.weeklyCoins = 0;
                ownUser.weeklyExp = 0;
                ownUser.weeklyLevels = 0;
            }
            users.push(ownUser);
        }

        let friends = [];
        try {
            friends = await getFriends();
        } catch (error) {
            console.error("フレンド一覧の取得に失敗しました。自分のランキングだけ表示します。", error);
        }

        const uniqueFriends = [...new Map(friends.map((friend) => [friend.uid, friend])).values()];
        const snapshots = await Promise.all(uniqueFriends.map((friend) => getDoc(doc(db, "users", friend.uid))));
        if (serial !== friendRequestSerial) return;

        users.push(...snapshots
            .filter((snapshot) => snapshot.exists())
            .map((snapshot) => ({ uid: snapshot.id, ...snapshot.data() }))
            .filter((user) => user.weeklyPeriodKey === periodKey));

        const uniqueUsers = [...new Map(users.map((user) => [user.uid, user])).values()];
        renderRows("friend", sortRankingUsers(uniqueUsers, metric).slice(0, 20), metric);
    } catch (error) {
        console.error("フレンドランキングの取得に失敗しました。", error);
        renderMessage("friend", "フレンドランキングを取得できませんでした。");
    }
}

function updateRankingPanel(scope, metric) {
    setActiveTab(scope, metric);
    if (scope === "overall") loadOverallRanking(metric);
    else loadFriendRanking(metric);
}

function closeFriendRankingHelp() {
    document.getElementById("friend-ranking-help-modal")?.classList.remove("show");
}

function setupRankingHelp(modalId, openButtonId, closeButtonId) {
    const modal = document.getElementById(modalId);
    const openButton = document.getElementById(openButtonId);
    const closeButton = document.getElementById(closeButtonId);
    if (!modal || !openButton || !closeButton) return;

    openButton.addEventListener("click", () => modal.classList.add("show"));
    closeButton.addEventListener("click", () => modal.classList.remove("show"));
    modal.addEventListener("click", (event) => {
        if (event.target === modal) modal.classList.remove("show");
    });
}

function setupFriendRankingHelp() {
    setupRankingHelp("friend-ranking-help-modal", "friend-ranking-help-btn", "friend-ranking-help-close-btn");
    setupRankingHelp("overall-ranking-help-modal", "overall-ranking-help-btn", "overall-ranking-help-close-btn");
}

function ensureFriendRequestModal() {
    let modal = document.getElementById("ranking-friend-request-modal");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "ranking-friend-request-modal";
    modal.className = "ranking-friend-request-modal";
    modal.innerHTML = `<div class="ranking-friend-request-card" role="dialog" aria-modal="true">
        <div id="ranking-friend-request-message" class="ranking-friend-request-message"></div>
        <div id="ranking-friend-request-status" class="ranking-friend-request-status"></div>
        <div class="ranking-friend-request-actions">
            <button type="button" id="ranking-friend-request-yes">はい</button>
            <button type="button" id="ranking-friend-request-close">閉じる</button>
        </div>
    </div>`;
    document.body.appendChild(modal);

    modal.addEventListener("click", (event) => {
        if (event.target === modal) closeFriendRequestModal();
    });
    document.getElementById("ranking-friend-request-close").addEventListener("click", closeFriendRequestModal);
    document.getElementById("ranking-friend-request-yes").addEventListener("click", submitFriendRequest);
    return modal;
}

function openFriendRequestModal(uid, name) {
    const currentUser = auth.currentUser;
    const player = getPlayerData();
    if (!currentUser || !player) return;

    friendRequestTarget = { uid, name };
    const modal = ensureFriendRequestModal();
    document.getElementById("ranking-friend-request-message").innerText = `${name}にフレンド申請しますか？`;
    document.getElementById("ranking-friend-request-status").innerText = "";
    document.getElementById("ranking-friend-request-yes").disabled = currentUser.uid === uid;
    modal.classList.add("show");

    if (currentUser.uid === uid) {
        document.getElementById("ranking-friend-request-status").innerText = "自分自身には申請できません。";
    }
}

function closeFriendRequestModal() {
    document.getElementById("ranking-friend-request-modal")?.classList.remove("show");
    friendRequestTarget = null;
}

async function submitFriendRequest() {
    if (!friendRequestTarget || !auth.currentUser) return;
    const yesButton = document.getElementById("ranking-friend-request-yes");
    const status = document.getElementById("ranking-friend-request-status");
    const player = getPlayerData();
    if (!player) return;

    yesButton.disabled = true;
    status.className = "ranking-friend-request-status";
    status.innerText = "申請中…";

    try {
        const result = await sendFriendRequest(friendRequestTarget.uid, player.accountName, friendRequestTarget.name);
        if (result.ok) {
            status.classList.add("success");
            status.innerText = `${friendRequestTarget.name}さんに申請しました。`;
        } else if (result.reason === "self") {
            status.innerText = "自分自身には申請できません。";
        } else if (result.reason === "already-sent") {
            status.innerText = "すでに申請済みです。";
        } else {
            status.innerText = "申請できませんでした。";
        }
    } catch (error) {
        console.error("ランキングからのフレンド申請に失敗しました", error);
        status.innerText = "申請できませんでした。";
    } finally {
        yesButton.disabled = false;
    }
}

window.addEventListener("DOMContentLoaded", () => {
    updateWeeklyPeriod();
    setupFriendRankingHelp();
    document.querySelectorAll(".ranking-tab").forEach((button) => {
        button.addEventListener("click", () => updateRankingPanel(button.dataset.rankingScope, button.dataset.rankingMetric));
    });
});

window.addEventListener("hatchoria:playerReady", () => {
    if (document.getElementById("ranking-screen")?.style.display !== "none") {
        loadOverallRanking("coins");
        loadFriendRanking("coins");
    }
});

window.addEventListener("hatchoria:screenChanged", (event) => {
    if (event.detail?.screen !== "ranking") return;
    updateWeeklyPeriod();
    const metric = document.querySelector('.ranking-tab[data-ranking-scope="overall"].active')?.dataset.rankingMetric || "coins";
    const friendMetric = document.querySelector('.ranking-tab[data-ranking-scope="friend"].active')?.dataset.rankingMetric || "coins";
    if (loadedPeriodKey !== getWeeklyPeriodKey()) loadOverallRanking(metric);
    else setActiveTab("overall", metric);
    loadFriendRanking(friendMetric);
});
