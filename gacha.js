// ======================================
// Hatchoria - ガチャ機能
// ======================================
import { getPlayerData, saveGame } from "./save.js";

const rewards = [
    { name: "賢者の石 🪨", icon: "🪨", rarity: "ULTRA", cssClass: "item-ultra", tagClass: "tag-ultra" },
    { name: "聖なる遺体 💀", icon: "💀", rarity: "LEGENDARY", cssClass: "item-legendary", tagClass: "tag-legendary" },
    { name: "神秘の果実 🍋", icon: "🍋", rarity: "RARE", cssClass: "item-rare", tagClass: "tag-rare" },
    { name: "道化師の仮面 🎭", icon: "🎭", rarity: "COMMON", cssClass: "item-common", tagClass: "tag-common" }
];
const GACHA_COST = 500;
const CHARACTER_DUPLICATE_CONVERT_REWARD = 200;
const CHARACTER_TICKET_KEY = "characterTickets";
const CHARACTER_POOL = [
    { id: "fire", name: "火属性キャラクター", icon: "🔥", color: "#ef4444" },
    { id: "leaf", name: "草属性キャラクター", icon: "🌿", color: "#65a30d" },
    { id: "water", name: "水属性キャラクター", icon: "💧", color: "#2563eb" }
];
let currentGachaReward = null;
let currentCharacterResult = null;
let els = {};

function cacheElements() {
    els = {
        coinText: document.getElementById("gacha-screen-coin-text"), mainBox: document.getElementById("gacha-main-box"),
        drawBtn: document.getElementById("gacha-draw-action-btn"), choiceContainer: document.getElementById("gacha-choice-container"),
        holdBtn: document.getElementById("gacha-hold-btn"), keepBtn: document.getElementById("gacha-keep-btn"),
        tickets: document.getElementById("character-ticket-count"), characterDrawBtn: document.getElementById("character-gacha-draw-btn"),
        characterResult: document.getElementById("character-gacha-result"), characterBanner: document.getElementById("character-gacha-banner"),
        characterResultActions: document.getElementById("character-gacha-result-actions"),
        characterConvertBtn: document.getElementById("character-gacha-convert-btn"),
        characterGetBtn: document.getElementById("character-gacha-get-btn")
    };
}
function updateCoinDisplay() {
    const player = getPlayerData();
    if (!player) return;
    if (els.coinText) els.coinText.innerText = `所持コイン: 🪙 ${Number(player.coins) || 0}`;
    if (els.tickets) els.tickets.innerHTML = `<img class="ticket-inline-image" src="assets/images/ticket-common.png" alt="">キャラクターチケット: ${Number(player[CHARACTER_TICKET_KEY]) || 0}枚`;
}
function resetGachaState() {
    if (!els.mainBox) return;
    els.mainBox.innerHTML = "📦"; els.drawBtn.style.display = "inline-block"; els.choiceContainer.style.display = "none"; currentGachaReward = null;
    currentCharacterResult = null;
    if (els.characterResult) els.characterResult.innerHTML = "";
    els.characterResultActions?.classList.remove("show");
    if (els.characterDrawBtn) els.characterDrawBtn.disabled = false;
    updateCoinDisplay();
}
function drawGacha() {
    const player = getPlayerData();
    if (!player) return;
    if ((Number(player.coins) || 0) < GACHA_COST) { alert(`🪙 コインが足りません！ (1回${GACHA_COST}コイン必要です)`); return; }
    player.coins -= GACHA_COST; updateCoinDisplay(); window.HatchoriaMissions?.record("gachaDraw", 1); saveGame();
    els.drawBtn.style.display = "none"; els.mainBox.innerHTML = "🌀";
    setTimeout(() => {
        const rand = Math.random() * 100;
        currentGachaReward = rand < 10 ? rewards[0] : rand < 25 ? rewards[1] : rand < 55 ? rewards[2] : rewards[3];
        els.mainBox.innerHTML = `<div><div class="rarity-tag ${currentGachaReward.tagClass}">${currentGachaReward.rarity}</div><div style="font-size:60px;margin-bottom:5px">${currentGachaReward.icon}</div><div class="nyanko-black-box"><div class="${currentGachaReward.cssClass}" style="font-size:22px;white-space:nowrap">${currentGachaReward.name}</div></div></div>`;
        window.playFireworks?.(); els.choiceContainer.style.display = "flex";
    }, 800);
}
function holdItem() {
    const player = getPlayerData(); if (!currentGachaReward || !player) return;
    player.storage = Array.isArray(player.storage) ? player.storage : [];
    player.storage.push({ id: Date.now().toString(36), name: currentGachaReward.name, level: 1 });
    els.mainBox.innerHTML = `<div class="gacha-result-msg">🗄️ 貯蔵庫に保留しました</div>`; els.choiceContainer.style.display = "none"; setTimeout(resetGachaState, 2500); saveGame();
}
function keepItem() {
    const player = getPlayerData(); if (!currentGachaReward || !player) return;
    player.inventory = Array.isArray(player.inventory) ? player.inventory : [];
    const existing = player.inventory.find((it) => it.name === currentGachaReward.name);
    if (existing) existing.duplicates = (existing.duplicates || 0) + 1;
    else player.inventory.push({ id: Date.now().toString(36), name: currentGachaReward.name, level: 1, duplicates: 0 });
    els.mainBox.innerHTML = `<div class="gacha-result-msg"><div class="nyanko-black-box"><span class="${currentGachaReward.cssClass}" style="font-size:22px">${currentGachaReward.name}</span></div><div>をゲットした！🎒</div></div>`;
    els.choiceContainer.style.display = "none"; setTimeout(resetGachaState, 2500); saveGame();
}

function ensureOwnedMonsters(player) {
    if (!Array.isArray(player.ownedMonsters)) player.ownedMonsters = [{ id: player.monster || "leaf", level: Number(player.level) || 1, exp: Number(player.exp) || 0, goal: Number(player.goal) || 50 }];
    if (!player.ownedMonsters.some((m) => m.id === (player.monster || "leaf"))) player.ownedMonsters.unshift({ id: player.monster || "leaf", level: Number(player.level) || 1, exp: Number(player.exp) || 0, goal: Number(player.goal) || 50 });
    return player.ownedMonsters;
}
function drawCharacterGacha() {
    const player = getPlayerData(); if (!player) return;
    const tickets = Number(player[CHARACTER_TICKET_KEY]) || 0;
    if (tickets < 1) { alert("キャラクターチケットがありません。週間ミッションをすべて達成すると獲得できます。"); return; }
    player[CHARACTER_TICKET_KEY] = tickets - 1;
    const result = CHARACTER_POOL[Math.floor(Math.random() * CHARACTER_POOL.length)];
    const owned = ensureOwnedMonsters(player);
    const alreadyOwned = owned.some((m) => m.id === result.id);
    const existing = owned.find((m) => m.id === result.id);
    const currentLevel = existing ? Math.max(1, Number(existing.level) || 1) : 1;
    currentCharacterResult = { result, alreadyOwned, currentLevel };
    els.characterDrawBtn.disabled = true;
    els.characterResult.innerHTML = `<div class="character-gacha-flash" style="--character-color:${result.color}"><img class="character-gacha-egg" src="assets/images/${result.id}_1.webp" alt="${result.name}の卵" decoding="async"><strong>${result.icon} ${result.name}</strong><small>${alreadyOwned ? `所持済み・レベル${currentLevel}に被り分＋1` : "レベル1・卵の状態で獲得！"}</small></div>`;
    els.characterResultActions?.classList.add("show");
    els.characterBanner.classList.add("is-drawing");
    setTimeout(() => els.characterBanner.classList.remove("is-drawing"), 900);
    window.playFireworks?.(); updateCoinDisplay(); void saveGame();
}

async function convertCharacterResult() {
    const player = getPlayerData();
    if (!player || !currentCharacterResult) return;
    player.coins = (Number(player.coins) || 0) + CHARACTER_DUPLICATE_CONVERT_REWARD;
    await saveGame();
    updateCoinDisplay();
    els.characterResult.innerHTML = `<div class="gacha-result-msg">🪙 ${CHARACTER_DUPLICATE_CONVERT_REWARD}コインに変換しました</div>`;
    els.characterResultActions?.classList.remove("show");
    currentCharacterResult = null;
    setTimeout(resetGachaState, 1800);
}

async function getCharacterResult() {
    const player = getPlayerData();
    if (!player || !currentCharacterResult) return;
    const { result, alreadyOwned } = currentCharacterResult;
    const owned = ensureOwnedMonsters(player);
    const existing = owned.find((monster) => monster.id === result.id);
    let previousLevel = 0;
    let duplicateCount = 0;
    if (existing) {
        previousLevel = Math.max(1, Number(existing.level) || 1);
        // 重複入手分はキャラクターレベルへ加算せず、入手回数だけ記録する。
        existing.gachaObtained = (Number(existing.gachaObtained) || 0) + 1;
        duplicateCount = Math.max(1, existing.gachaObtained - 1);
    } else {
        owned.push({ id: result.id, level: 1, exp: 0, goal: 50, egg: true, gachaObtained: 1 });
    }
    if (player.monster === result.id && existing) {
        player.level = existing.level;
        player.exp = Number(existing.exp) || 0;
        player.goal = Number(existing.goal) || 50;
        player.monsterLevel = existing.level;
    }
    await saveGame();
    updateCoinDisplay();
    const levelMessage = alreadyOwned
        ? ` キャラクターレベル ${previousLevel} ＋${duplicateCount}`
        : "";
    els.characterResult.innerHTML = `<div class="gacha-result-msg">${result.icon} ${result.name}をゲットしました！${levelMessage}</div>`;
    els.characterResultActions?.classList.remove("show");
    currentCharacterResult = null;
    window.HatchoriaDex?.refresh();
    window.dispatchEvent(new Event("hatchoria:shopUpdated"));
    setTimeout(resetGachaState, 1800);
}
function setupGachaTabs() {
    document.querySelectorAll("[data-gacha-tab]").forEach((tab) => tab.addEventListener("click", () => {
        const target = tab.dataset.gachaTab;
        document.querySelectorAll("[data-gacha-tab]").forEach((button) => button.classList.toggle("active", button === tab));
        document.querySelectorAll("[data-gacha-panel]").forEach((panel) => panel.classList.toggle("active", panel.dataset.gachaPanel === target));
    }));
}
function setup() {
    cacheElements(); if (!els.mainBox) return;
    els.drawBtn?.addEventListener("click", drawGacha); els.holdBtn?.addEventListener("click", holdItem); els.keepBtn?.addEventListener("click", keepItem); els.characterDrawBtn?.addEventListener("click", drawCharacterGacha);
    els.characterConvertBtn?.addEventListener("click", convertCharacterResult);
    els.characterGetBtn?.addEventListener("click", getCharacterResult);
    setupGachaTabs();
    updateCoinDisplay();
}
window.addEventListener("DOMContentLoaded", setup);
window.addEventListener("hatchoria:enterGacha", () => { resetGachaState(); updateCoinDisplay(); });
window.addEventListener("hatchoria:playerReady", updateCoinDisplay);
