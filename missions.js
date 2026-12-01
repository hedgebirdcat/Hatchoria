// ======================================
// Hatchoria
// missions.js
// 毎日・週間ミッション
// ======================================

import { getPlayerData, saveGame } from "./save.js";

const JAPAN_TIME_ZONE = "Asia/Tokyo";

const DAILY_MISSIONS = [
    { id: "daily-level-up", type: "levelUp", label: "モンスターのレベル5up", target: 5, reward: 5 },
    { id: "daily-adventure-correct", type: "adventureCorrect", label: "冒険で10問正解", target: 10, reward: 5 },
    { id: "daily-adventure-streak", type: "adventureStreak", label: "冒険で5問連続正解", target: 5, reward: 5, max: true },
    { id: "daily-friend-match", type: "friendMatch", label: "フレンドと1回対戦", target: 1, reward: 5 },
    { id: "daily-gacha", type: "gachaDraw", label: "ガチャを1回引く", target: 1, reward: 5 }
];

const WEEKLY_MISSIONS = [
    { id: "weekly-adventure-correct", type: "adventureCorrect", label: "冒険で50問正解", target: 50, reward: 50 },
    { id: "weekly-adventure-streak", type: "adventureStreak", label: "冒険で20問連続正解", target: 20, reward: 50, max: true },
    { id: "weekly-level-up", type: "levelUp", label: "モンスターのレベル50up", target: 50, reward: 50 },
    { id: "weekly-friend-match", type: "friendMatch", label: "フレンドと5回対戦", target: 5, reward: 50 },
    { id: "weekly-gacha", type: "gachaDraw", label: "ガチャを5回引く", target: 5, reward: 50 }
];

let activeCategory = "daily";
let toastQueue = [];
let toastShowing = false;

function getJapanDate() {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: JAPAN_TIME_ZONE,
        year: "numeric", month: "numeric", day: "numeric"
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)));
}

function getDailyKey() {
    const date = getJapanDate();
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function getWeeklyKey() {
    const date = getJapanDate();
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function createMissionState(periodKey) {
    return { periodKey, progress: {}, claimed: {} };
}

function ensureMissionState(player) {
    let changed = false;
    if (!player.missions || typeof player.missions !== "object") {
        player.missions = {};
        changed = true;
    }
    const dailyKey = getDailyKey();
    const weeklyKey = getWeeklyKey();
    if (!player.missions.daily || player.missions.daily.periodKey !== dailyKey) {
        player.missions.daily = createMissionState(dailyKey);
        changed = true;
    }
    if (!player.missions.weekly || player.missions.weekly.periodKey !== weeklyKey) {
        player.missions.weekly = createMissionState(weeklyKey);
        changed = true;
    }
    return changed;
}

function getState(player, category) {
    return category === "weekly" ? player.missions.weekly : player.missions.daily;
}

function getDefinitions(category) {
    return category === "weekly" ? WEEKLY_MISSIONS : DAILY_MISSIONS;
}

function getAllUnclaimedCompleted(player) {
    const completed = [];
    ["daily", "weekly"].forEach((category) => {
        const state = getState(player, category);
        getDefinitions(category).forEach((mission) => {
            const value = Number(state.progress[mission.type]) || 0;
            if (value >= mission.target && state.claimed[mission.id] !== true) {
                completed.push({ category, mission });
            }
        });
    });
    return completed;
}

function updateMissionBadge(player) {
    const badge = document.getElementById("mission-badge");
    if (!badge) return;
    const count = getAllUnclaimedCompleted(player).length;
    badge.innerText = String(count);
    badge.classList.toggle("show", count > 0);
}

function showNextToast() {
    if (toastShowing || !toastQueue.length) return;
    const toast = document.getElementById("mission-toast");
    if (!toast) return;
    toastShowing = true;
    toast.innerText = `ミッション:${toastQueue.shift()}達成`;
    toast.classList.add("show");
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => {
            toastShowing = false;
            showNextToast();
        }, 180);
    }, 2000);
}

function enqueueToast(label) {
    toastQueue.push(label);
    showNextToast();
}

function formatProgress(mission, state) {
    const value = Math.min(Number(state.progress[mission.type]) || 0, mission.target);
    return `${value}/${mission.target}`;
}

function renderMissionList(player) {
    const list = document.getElementById("mission-list");
    if (!list) return;
    const state = getState(player, activeCategory);
    list.innerHTML = getDefinitions(activeCategory).map((mission) => {
        const value = Number(state.progress[mission.type]) || 0;
        const complete = value >= mission.target;
        const claimed = state.claimed[mission.id] === true;
        const status = claimed ? "受け取り済み" : complete ? "達成しました" : `進捗 ${formatProgress(mission, state)}`;
        const button = claimed
            ? `<button class="mission-claim-btn claimed" type="button" disabled>受取済み</button>`
            : complete
                ? `<button class="mission-claim-btn" type="button" data-mission-category="${activeCategory}" data-mission-id="${mission.id}">受け取る</button>`
                : `<button class="mission-claim-btn" type="button" disabled>未達成</button>`;
        return `<div class="mission-card${claimed ? " mission-complete" : ""}">
            <div class="mission-card-main">
                <div class="mission-card-label">${mission.label}</div>
                <div class="mission-card-status">${status}</div>
            </div>
            <div class="mission-card-reward">🪙 ${mission.reward}</div>
            ${button}
        </div>`;
    }).join("");

    list.querySelectorAll(".mission-claim-btn[data-mission-id]").forEach((button) => {
        button.addEventListener("click", () => claimMission(button.dataset.missionCategory, button.dataset.missionId));
    });
}

function updateMissionTabs() {
    document.querySelectorAll(".mission-tab").forEach((button) => {
        button.classList.toggle("active", button.dataset.missionCategory === activeCategory);
    });
}

async function refreshMissions() {
    const player = getPlayerData();
    if (!player) return;
    const periodChanged = ensureMissionState(player);
    if (periodChanged) await saveGame();
    updateMissionBadge(player);
    renderMissionList(player);
    updateMissionTabs();
}

async function claimMission(category, missionId) {
    const player = getPlayerData();
    if (!player) return;
    ensureMissionState(player);
    const state = getState(player, category);
    const mission = getDefinitions(category).find((item) => item.id === missionId);
    if (!mission || state.claimed[mission.id] === true) return;
    if ((Number(state.progress[mission.type]) || 0) < mission.target) return;

    player.coins = (Number(player.coins) || 0) + mission.reward;
    state.claimed[mission.id] = true;
    await saveGame();
    updateMissionBadge(player);
    renderMissionList(player);
    window.dispatchEvent(new Event("hatchoria:playerReady"));
}

function recordMission(type, amount = 1) {
    const player = getPlayerData();
    if (!player) return;
    ensureMissionState(player);

    ["daily", "weekly"].forEach((category) => {
        const state = getState(player, category);
        const definitions = getDefinitions(category);
        const before = {};
        definitions.filter((mission) => mission.type === type).forEach((mission) => {
            before[mission.id] = Number(state.progress[type]) || 0;
        });

        const current = Number(state.progress[type]) || 0;
        state.progress[type] = type === "adventureStreak"
            ? Math.max(current, Number(amount) || 0)
            : current + (Number(amount) || 0);

        definitions.filter((mission) => mission.type === type).forEach((mission) => {
            if (before[mission.id] < mission.target && state.progress[type] >= mission.target && state.claimed[mission.id] !== true) {
                if (window.HatchoriaNav?.getCurrentScreen() !== "missions") {
                    enqueueToast(mission.label);
                }
            }
        });
    });

    updateMissionBadge(player);
    if (window.HatchoriaNav?.getCurrentScreen() === "missions") renderMissionList(player);
    saveGame();
}

function setupMissionScreen() {
    document.querySelectorAll(".mission-tab").forEach((button) => {
        button.addEventListener("click", () => {
            if (button.disabled) return;
            activeCategory = button.dataset.missionCategory;
            const player = getPlayerData();
            if (player) renderMissionList(player);
            updateMissionTabs();
        });
    });
    window.addEventListener("hatchoria:enterMissions", refreshMissions);
    window.addEventListener("hatchoria:playerReady", refreshMissions);
}

window.HatchoriaMissions = { record: recordMission, refresh: refreshMissions };
window.addEventListener("DOMContentLoaded", setupMissionScreen);
