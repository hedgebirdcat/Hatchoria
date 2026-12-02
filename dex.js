// ======================================
// Hatchoria
// dex.js
// モンスター図鑑・キャラクターミッション
// ======================================

import { getPlayerData, saveGame } from "./save.js";

const DEX_MONSTERS = [
    { id: "leaf", name: "草属性", icon: "🌿", color: "#65a30d" },
    { id: "fire", name: "火属性", icon: "🔥", color: "#dc2626" },
    { id: "water", name: "水属性", icon: "💧", color: "#2563eb" }
];

const DEX_STAGE_REQUIREMENTS = [1, 10, 30, 50, 80];
const CHARACTER_MISSIONS = [
    { id: "character-level-10", level: 10, label: "レベル10にする", reward: 100 },
    { id: "character-level-30", level: 30, label: "レベル30にする", reward: 100 },
    { id: "character-level-50", level: 50, label: "レベル50にする", reward: 100 },
    { id: "character-level-80", level: 80, label: "レベル80にする", reward: 100 },
    { id: "character-level-100", level: 100, label: "レベル100にする", reward: 1000, titlePending: true }
];

const CHARACTER_TITLE_IDS = {
    leaf: "leafCharacter100",
    fire: "fireCharacter100",
    water: "waterCharacter100"
};

let dexSelectedMonster = null;
let dexSelectedStage = 1;
let characterMissionMonster = null;

function dexStageForLevel(level) {
    const numericLevel = Number(level) || 1;
    if (numericLevel >= 80) return 5;
    if (numericLevel >= 50) return 4;
    if (numericLevel >= 30) return 3;
    if (numericLevel >= 10) return 2;
    return 1;
}

function dexCharacterData(player, monsterId) {
    return (player?.ownedMonsters || []).find((item) => item.id === monsterId) || { id: monsterId, level: monsterId === player?.monster ? player?.level : 1, exp: 0, goal: 50 };
}

function dexStageUnlocked(stage, player, monsterId = null) {
    const level = monsterId ? dexCharacterData(player, monsterId).level : player?.level;
    return (Number(level) || 1) >= DEX_STAGE_REQUIREMENTS[stage - 1];
}

function dexImageSrc(monsterId, stage) {
    return `assets/images/${monsterId}_${stage}.webp`;
}

function dexLockedImage(monsterId, stage, className = "") {
    return `
        <span class="dex-silhouette ${className}" aria-hidden="true">
            <img class="dex-shadow-layer" src="${dexImageSrc(monsterId, stage)}" alt="" loading="lazy" decoding="async">
            <img class="dex-pattern-layer" src="${dexImageSrc(monsterId, stage)}" alt="" loading="lazy" decoding="async">
        </span>`;
}

function dexMonsterImage(monsterId, stage, locked = false, className = "") {
    return locked
        ? dexLockedImage(monsterId, stage, className)
        : `<img class="dex-monster-image ${className}" src="${dexImageSrc(monsterId, stage)}" alt="${monsterId}の第${stage}形態" loading="lazy" decoding="async">`;
}

function dexMonsterById(monsterId) {
    return DEX_MONSTERS.find((monster) => monster.id === monsterId) || DEX_MONSTERS[0];
}

function dexRenderGrid() {
    const list = document.getElementById("monster-dex-grid");
    const count = document.querySelector(".monster-dex-count");
    const player = getPlayerData();
    if (!list || !player) return;

    const ownedMonster = player.monster || "leaf";
    if (!Array.isArray(player.ownedMonsters)) player.ownedMonsters = [{ id: ownedMonster, level: Number(player.level) || 1 }];
    if (!player.ownedMonsters.some((item) => item.id === ownedMonster)) player.ownedMonsters.unshift({ id: ownedMonster, level: Number(player.level) || 1 });
    const ownedIds = new Set(player.ownedMonsters.map((item) => item.id));
    const currentStage = dexStageForLevel(dexCharacterData(player, ownedMonster).level);
    const ordered = [
        ...DEX_MONSTERS.filter((monster) => monster.id === ownedMonster),
        ...DEX_MONSTERS.filter((monster) => monster.id !== ownedMonster && ownedIds.has(monster.id)),
        ...DEX_MONSTERS.filter((monster) => monster.id !== ownedMonster && !ownedIds.has(monster.id))
    ];
    if (count) count.textContent = `キャラクター ${ownedIds.size} / ${DEX_MONSTERS.length}`;

    list.innerHTML = ordered.map((monster, index) => {
        const owned = ownedIds.has(monster.id);
        const character = dexCharacterData(player, monster.id);
        const stage = dexStageForLevel(character.level);
        return `
            <button class="dex-monster-card ${owned ? "owned" : "unowned"} ${monster.id === ownedMonster ? "current" : ""}" type="button" data-dex-monster="${monster.id}" aria-label="${owned ? monster.name : "未入手のモンスター"}" style="--dex-accent:${monster.color}">
                <span class="dex-card-image-wrap">
                    ${dexMonsterImage(monster.id, stage, !owned)}
                    ${!owned ? '<span class="dex-question-mark">?</span>' : ''}
                </span>
                <span class="dex-card-name">${owned ? `${monster.icon} ${monster.name}` : "？？？"}</span>
                <span class="dex-card-stage">${owned ? `Lv.${character.level}` : "未入手"}</span>
            </button>`;
    }).join("");
}

function dexRenderPreview(monsterId, stage) {
    const preview = document.getElementById("monster-dex-preview");
    const note = document.getElementById("monster-dex-preview-note");
    const player = getPlayerData();
    const monster = dexMonsterById(monsterId);
    if (!preview || !note || !player) return;

    const unlocked = dexStageUnlocked(stage, player, monsterId);
    preview.innerHTML = unlocked
        ? `${dexMonsterImage(monsterId, stage)}<div class="dex-preview-title">${monster.icon} ${monster.name}・第${stage}形態</div>`
        : `${dexMonsterImage(monsterId, stage, true)}<div class="dex-preview-lock">🔒</div>`;

    note.textContent = unlocked
        ? (stage === dexStageForLevel(dexCharacterData(player, monsterId).level) ? "現在の進化形態" : "解放済みの進化形態")
        : `Lv.${DEX_STAGE_REQUIREMENTS[stage - 1]}で進化します`;
}

function dexRenderStageButtons() {
    const list = document.getElementById("monster-dex-stage-list");
    const player = getPlayerData();
    if (!list || !player || !dexSelectedMonster) return;

    list.innerHTML = DEX_STAGE_REQUIREMENTS.map((requiredLevel, index) => {
        const stage = index + 1;
        const unlocked = dexStageUnlocked(stage, player, dexSelectedMonster);
        const active = stage === dexSelectedStage;
        return `
            <button type="button" class="dex-stage-btn ${active ? "active" : ""} ${unlocked ? "" : "locked"}" data-dex-stage="${stage}">
                ${unlocked ? `第${stage}形態` : `🔒 第${stage}形態`}
            </button>`;
    }).join("");
}

function ensureCharacterMissionState(player, monsterId) {
    if (!player.missions || typeof player.missions !== "object") player.missions = {};
    if (!player.missions.character || typeof player.missions.character !== "object") player.missions.character = {};
    if (!player.missions.character[monsterId] || typeof player.missions.character[monsterId] !== "object") {
        player.missions.character[monsterId] = { claimed: {} };
    }
    if (!player.missions.character[monsterId].claimed || typeof player.missions.character[monsterId].claimed !== "object") {
        player.missions.character[monsterId].claimed = {};
    }
    return player.missions.character[monsterId];
}

function renderCharacterMissions() {
    const list = document.getElementById("character-mission-list");
    const title = document.getElementById("character-mission-title");
    const player = getPlayerData();
    if (!list || !title || !player || !characterMissionMonster) return;

    const monster = dexMonsterById(characterMissionMonster);
    const state = ensureCharacterMissionState(player, characterMissionMonster);
    title.textContent = `${monster.icon} ${monster.name}のキャラクターミッション`;
    const level = Number(dexCharacterData(player, characterMissionMonster).level) || 1;

    list.innerHTML = CHARACTER_MISSIONS.map((mission) => {
        const complete = level >= mission.level;
        const claimed = state.claimed[mission.id] === true;
        const status = claimed ? "受け取り済み" : complete ? "達成しました" : `現在 Lv.${level} / Lv.${mission.level}`;
        const button = claimed
            ? `<button class="character-mission-claim claimed" type="button" disabled>受取済み</button>`
            : complete
                ? `<button class="character-mission-claim" type="button" data-character-mission-id="${mission.id}">受け取る</button>`
                : `<button class="character-mission-claim" type="button" disabled>未達成</button>`;
        return `<div class="character-mission-row ${claimed ? "complete" : ""}">
            <div class="character-mission-main">
                <div class="character-mission-label">${mission.label}</div>
                <div class="character-mission-status">${status}</div>
            </div>
            <div class="character-mission-reward">🪙 ${mission.reward}${mission.titlePending ? " + 属性称号（レベル100達成で獲得）" : ""}</div>
            ${button}
        </div>`;
    }).join("");
}

async function claimCharacterMission(missionId) {
    const player = getPlayerData();
    if (!player || !characterMissionMonster) return;
    const mission = CHARACTER_MISSIONS.find((item) => item.id === missionId);
    if (!mission || (Number(dexCharacterData(player, characterMissionMonster).level) || 1) < mission.level) return;

    const state = ensureCharacterMissionState(player, characterMissionMonster);
    if (state.claimed[mission.id] === true) return;
    state.claimed[mission.id] = true;
    player.coins = (Number(player.coins) || 0) + mission.reward;
    if (mission.titlePending) {
        const titleId = CHARACTER_TITLE_IDS[characterMissionMonster];
        if (titleId) {
            if (!player.missions.characterTitles || typeof player.missions.characterTitles !== "object") {
                player.missions.characterTitles = {};
            }
            player.missions.characterTitles[titleId] = true;
            player.missions.newTitleNotice = titleId;
        }
    }
    await saveGame();
    renderCharacterMissions();
    window.dispatchEvent(new Event("hatchoria:playerReady"));
}

function openCharacterMissions(monsterId) {
    const player = getPlayerData();
    if (!player || !(player.ownedMonsters || [{ id: player.monster || "leaf" }]).some((item) => item.id === monsterId)) return;
    characterMissionMonster = monsterId;
    ensureCharacterMissionState(player, monsterId);
    renderCharacterMissions();
    document.getElementById("character-missions-modal")?.classList.add("show");
}

function closeCharacterMissions() {
    document.getElementById("character-missions-modal")?.classList.remove("show");
}

function openDexMonster(monsterId) {
    const player = getPlayerData();
    const ownedIds = new Set((player?.ownedMonsters || [{ id: player?.monster || "leaf" }]).map((item) => item.id));
    if (!ownedIds.has(monsterId)) {
        document.getElementById("monster-dex-unowned-message")?.classList.add("show");
        return;
    }

    dexSelectedMonster = monsterId;
    dexSelectedStage = dexStageForLevel(dexCharacterData(player, monsterId).level);
    const buddyButton = document.getElementById("monster-dex-buddy-btn");
    if (buddyButton) {
        const isCurrent = player.monster === monsterId;
        buddyButton.textContent = isCurrent ? "バディ中" : "バディにする";
        buddyButton.disabled = isCurrent;
    }
    dexRenderStageButtons();
    dexRenderPreview(dexSelectedMonster, dexSelectedStage);
    document.getElementById("monster-dex-modal")?.classList.add("show");
}

function closeDexMonster() {
    closeCharacterMissions();
    document.getElementById("monster-dex-modal")?.classList.remove("show");
}

function closeDexUnownedMessage() {
    document.getElementById("monster-dex-unowned-message")?.classList.remove("show");
}

function refreshMonsterDex() {
    dexRenderGrid();
    if (characterMissionMonster && document.getElementById("character-missions-modal")?.classList.contains("show")) renderCharacterMissions();
    if (dexSelectedMonster && document.getElementById("monster-dex-modal")?.classList.contains("show")) {
        dexRenderStageButtons();
        dexRenderPreview(dexSelectedMonster, dexSelectedStage);
    }
}

function initMonsterDex() {
    document.getElementById("home-dex-btn")?.addEventListener("click", () => {
        refreshMonsterDex();
        window.HatchoriaNav?.showScreen("dex");
    });
    document.getElementById("monster-dex-back-btn")?.addEventListener("click", () => {
        closeDexMonster();
        window.HatchoriaNav?.goHome();
    });
    document.getElementById("monster-dex-grid")?.addEventListener("click", (event) => {
        const card = event.target.closest("[data-dex-monster]");
        if (card) openDexMonster(card.dataset.dexMonster);
    });
    document.getElementById("monster-dex-stage-list")?.addEventListener("click", (event) => {
        const button = event.target.closest("[data-dex-stage]");
        if (!button) return;
        dexSelectedStage = Number(button.dataset.dexStage) || 1;
        dexRenderStageButtons();
        dexRenderPreview(dexSelectedMonster, dexSelectedStage);
    });
    document.getElementById("monster-dex-character-mission-btn")?.addEventListener("click", () => openCharacterMissions(dexSelectedMonster));
    document.getElementById("monster-dex-buddy-btn")?.addEventListener("click", () => {
        const player = getPlayerData();
        if (!player || !dexSelectedMonster) return;
        const current = (player.ownedMonsters || []).find((item) => item.id === player.monster);
        const next = (player.ownedMonsters || []).find((item) => item.id === dexSelectedMonster);
        if (current) { current.level = Number(player.level) || current.level || 1; current.exp = Number(player.exp) || 0; current.goal = Number(player.goal) || 50; }
        player.monster = dexSelectedMonster;
        player.level = Number(next?.level) || 1;
        player.exp = Number(next?.exp) || 0;
        player.goal = Number(next?.goal) || 50;
        player.monsterLevel = player.level;
        saveGame();
        refreshMonsterDex();
        window.dispatchEvent(new Event("hatchoria:playerReady"));
        dexRenderPreview(dexSelectedMonster, dexSelectedStage);
        const button = document.getElementById("monster-dex-buddy-btn");
        if (button) { button.textContent = "バディ中"; button.disabled = true; }
    });
    document.getElementById("character-mission-list")?.addEventListener("click", (event) => {
        const button = event.target.closest("[data-character-mission-id]");
        if (button) claimCharacterMission(button.dataset.characterMissionId);
    });
    document.getElementById("monster-dex-close-btn")?.addEventListener("click", closeDexMonster);
    document.getElementById("character-missions-close-btn")?.addEventListener("click", closeCharacterMissions);
    document.getElementById("monster-dex-unowned-message")?.addEventListener("click", closeDexUnownedMessage);
    window.addEventListener("hatchoria:playerReady", refreshMonsterDex);
    window.addEventListener("hatchoria:enterHome", refreshMonsterDex);
    refreshMonsterDex();
}

document.addEventListener("DOMContentLoaded", initMonsterDex);
window.HatchoriaDex = { refresh: refreshMonsterDex };
