// ======================================
// Hatchoria - 毎日・週間ミッション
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
    { id: "weekly-all-clear", type: "allWeekly", label: "すべてのミッションをクリアする", target: 5, reward: 1, ticketReward: true },
    { id: "weekly-adventure-correct", type: "adventureCorrect", label: "冒険で50問正解", target: 50, reward: 50 },
    { id: "weekly-adventure-streak", type: "adventureStreak", label: "冒険で20問連続正解", target: 20, reward: 50, max: true },
    { id: "weekly-level-up", type: "levelUp", label: "モンスターのレベル50up", target: 50, reward: 50 },
    { id: "weekly-friend-match", type: "friendMatch", label: "フレンドと5回対戦", target: 5, reward: 50 },
    { id: "weekly-gacha", type: "gachaDraw", label: "ガチャを5回引く", target: 5, reward: 50 }
];
let activeCategory = "daily", toastQueue = [], toastShowing = false;
function getJapanDate() { const parts = new Intl.DateTimeFormat("en-US", { timeZone: JAPAN_TIME_ZONE, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date()); const v = Object.fromEntries(parts.map((p) => [p.type, p.value])); return new Date(Date.UTC(Number(v.year), Number(v.month) - 1, Number(v.day))); }
function getDailyKey() { const d = getJapanDate(); return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}`; }
function getWeeklyKey() { const d = getJapanDate(); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay()+6)%7)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}`; }
function createMissionState(periodKey) { return { periodKey, progress: {}, claimed: {} }; }
function ensureMissionState(player) {
    let changed = false; if (!player.missions || typeof player.missions !== "object") { player.missions = {}; changed = true; }
    const dailyKey = getDailyKey(), weeklyKey = getWeeklyKey();
    if (!player.missions.daily || player.missions.daily.periodKey !== dailyKey) { player.missions.daily = createMissionState(dailyKey); changed = true; }
    if (!player.missions.weekly || player.missions.weekly.periodKey !== weeklyKey) { player.missions.weekly = createMissionState(weeklyKey); changed = true; }
    return changed;
}
function getState(player, category) { return category === "weekly" ? player.missions.weekly : player.missions.daily; }
function getDefinitions(category) { return category === "weekly" ? WEEKLY_MISSIONS : DAILY_MISSIONS; }
function getWeeklyCompletedCount(player) { const s = player?.missions?.weekly; return s ? WEEKLY_MISSIONS.filter((m) => !m.ticketReward && (Number(s.progress[m.type]) || 0) >= m.target).length : 0; }
function getAllUnclaimedCompleted(player) {
    const completed = []; ["daily", "weekly"].forEach((category) => { const state = getState(player, category); getDefinitions(category).forEach((mission) => { const value = mission.ticketReward ? getWeeklyCompletedCount(player) : Number(state.progress[mission.type]) || 0; if (value >= mission.target && state.claimed[mission.id] !== true) completed.push({ category, mission }); }); }); return completed;
}
function updateMissionBadge(player) { const badge = document.getElementById("mission-badge"); if (!badge) return; const count = getAllUnclaimedCompleted(player).length; badge.innerText = String(count); badge.classList.toggle("show", count > 0); }
function showNextToast() { if (toastShowing || !toastQueue.length) return; const toast = document.getElementById("mission-toast"); if (!toast) return; toastShowing = true; toast.innerText = `ミッション:${toastQueue.shift()}達成`; toast.classList.add("show"); setTimeout(() => { toast.classList.remove("show"); setTimeout(() => { toastShowing = false; showNextToast(); }, 180); }, 2000); }
function enqueueToast(label) { toastQueue.push(label); showNextToast(); }
function formatProgress(mission, state, player) { const value = mission.ticketReward ? getWeeklyCompletedCount(player) : Math.min(Number(state.progress[mission.type]) || 0, mission.target); return `${value}/${mission.target}`; }
function renderMissionList(player) {
    const list = document.getElementById("mission-list"); if (!list) return; const state = getState(player, activeCategory);
    list.innerHTML = getDefinitions(activeCategory).map((mission) => { const value = mission.ticketReward ? getWeeklyCompletedCount(player) : Number(state.progress[mission.type]) || 0; const complete = value >= mission.target, claimed = state.claimed[mission.id] === true; const status = claimed ? "受け取り済み" : complete ? "達成しました" : `進捗 ${formatProgress(mission, state, player)}`; const button = claimed ? `<button class="mission-claim-btn claimed" type="button" disabled>受取済み</button>` : complete ? `<button class="mission-claim-btn" type="button" data-mission-category="${activeCategory}" data-mission-id="${mission.id}">受け取る</button>` : `<button class="mission-claim-btn" type="button" disabled>未達成</button>`; return `<div class="mission-card${claimed ? " mission-complete" : ""}"><div class="mission-card-main"><div class="mission-card-label">${mission.label}</div><div class="mission-card-status">${status}</div></div><div class="mission-card-reward">${mission.ticketReward ? "🎟️ 1枚" : `🪙 ${mission.reward}`}</div>${button}</div>`; }).join("");
    list.querySelectorAll(".mission-claim-btn[data-mission-id]").forEach((button) => button.addEventListener("click", () => claimMission(button.dataset.missionCategory, button.dataset.missionId)));
}
function updateMissionTabs() { document.querySelectorAll(".mission-tab").forEach((button) => button.classList.toggle("active", button.dataset.missionCategory === activeCategory)); }
async function refreshMissions() { const player = getPlayerData(); if (!player) return; if (ensureMissionState(player)) await saveGame(); updateMissionBadge(player); renderMissionList(player); updateMissionTabs(); }
async function claimMission(category, missionId) { const player = getPlayerData(); if (!player) return; ensureMissionState(player); const state = getState(player, category), mission = getDefinitions(category).find((item) => item.id === missionId); if (!mission || state.claimed[mission.id] === true) return; const value = mission.ticketReward ? getWeeklyCompletedCount(player) : Number(state.progress[mission.type]) || 0; if (value < mission.target) return; if (mission.ticketReward) player.characterTickets = (Number(player.characterTickets) || 0) + 1; else player.coins = (Number(player.coins) || 0) + mission.reward; state.claimed[mission.id] = true; await saveGame(); updateMissionBadge(player); renderMissionList(player); window.dispatchEvent(new Event("hatchoria:playerReady")); }
function recordMission(type, amount = 1) {
    const player = getPlayerData(); if (!player) return; ensureMissionState(player);
    ["daily", "weekly"].forEach((category) => { const state = getState(player, category), definitions = getDefinitions(category); definitions.filter((m) => m.type === type).forEach((mission) => { const before = Number(state.progress[type]) || 0; state.progress[type] = type === "adventureStreak" ? Math.max(before, Number(amount) || 0) : before + (Number(amount) || 0); if (before < mission.target && state.progress[type] >= mission.target && state.claimed[mission.id] !== true && window.HatchoriaNav?.getCurrentScreen() !== "missions") enqueueToast(mission.label); }); }); updateMissionBadge(player); if (window.HatchoriaNav?.getCurrentScreen() === "missions") renderMissionList(player); saveGame();
}
function setupMissionScreen() { document.querySelectorAll(".mission-tab").forEach((button) => button.addEventListener("click", () => { if (button.disabled) return; activeCategory = button.dataset.missionCategory; const player = getPlayerData(); if (player) renderMissionList(player); updateMissionTabs(); })); window.addEventListener("hatchoria:enterMissions", refreshMissions); window.addEventListener("hatchoria:playerReady", refreshMissions); }
window.HatchoriaMissions = { record: recordMission, refresh: refreshMissions };
window.addEventListener("DOMContentLoaded", setupMissionScreen);
