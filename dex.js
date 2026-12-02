// ======================================
// Hatchoria
// dex.js
// モンスター図鑑
// ======================================

const DEX_MONSTERS = [
    { id: "leaf", name: "草属性", icon: "🌿" },
    { id: "fire", name: "火属性", icon: "🔥" },
    { id: "water", name: "水属性", icon: "💧" }
];

const DEX_STAGE_REQUIREMENTS = [1, 10, 30, 50, 80];
let dexSelectedMonster = null;
let dexSelectedStage = 1;

function dexStageForLevel(level) {
    const numericLevel = Number(level) || 1;
    if (numericLevel >= 80) return 5;
    if (numericLevel >= 50) return 4;
    if (numericLevel >= 30) return 3;
    if (numericLevel >= 10) return 2;
    return 1;
}

function dexStageUnlocked(stage, player) {
    return (Number(player?.level) || 1) >= DEX_STAGE_REQUIREMENTS[stage - 1];
}

function dexImageSrc(monsterId, stage) {
    return `assets/images/${monsterId}_${stage}.png`;
}

function dexLockedImage(monsterId, stage, className = "") {
    return `
        <span class="dex-silhouette ${className}" aria-hidden="true">
            <img class="dex-shadow-layer" src="${dexImageSrc(monsterId, stage)}" alt="">
            <img class="dex-pattern-layer" src="${dexImageSrc(monsterId, stage)}" alt="">
        </span>`;
}

function dexMonsterImage(monsterId, stage, locked = false, className = "") {
    return locked
        ? dexLockedImage(monsterId, stage, className)
        : `<img class="dex-monster-image ${className}" src="${dexImageSrc(monsterId, stage)}" alt="${monsterId}の第${stage}形態">`;
}

function dexRenderGrid() {
    const list = document.getElementById("monster-dex-grid");
    const player = window.HatchoriaPlayer;
    if (!list || !player) return;

    const ownedMonster = player.monster || "leaf";
    const currentStage = dexStageForLevel(player.level);
    const ordered = [
        ...DEX_MONSTERS.filter((monster) => monster.id === ownedMonster),
        ...DEX_MONSTERS.filter((monster) => monster.id !== ownedMonster)
    ];

    list.innerHTML = ordered.map((monster) => {
        const owned = monster.id === ownedMonster;
        const stage = owned ? currentStage : 1;
        return `
            <button class="dex-monster-card ${owned ? "owned" : "unowned"}" type="button" data-dex-monster="${monster.id}" aria-label="${owned ? monster.name : "未入手のモンスター"}">
                <span class="dex-card-image-wrap">
                    ${dexMonsterImage(monster.id, stage, !owned)}
                    ${!owned ? '<span class="dex-question-mark">?</span>' : ''}
                </span>
                <span class="dex-card-name">${owned ? `${monster.icon} ${monster.name}` : "？？？"}</span>
                ${owned ? `<span class="dex-card-stage">現在：第${stage}形態</span>` : '<span class="dex-card-stage">未入手</span>'}
            </button>`;
    }).join("");
}

function dexRenderPreview(monsterId, stage) {
    const preview = document.getElementById("monster-dex-preview");
    const note = document.getElementById("monster-dex-preview-note");
    const player = window.HatchoriaPlayer;
    const monster = DEX_MONSTERS.find((item) => item.id === monsterId);
    if (!preview || !note || !player || !monster) return;

    const unlocked = dexStageUnlocked(stage, player);
    preview.innerHTML = unlocked
        ? `${dexMonsterImage(monsterId, stage)}<div class="dex-preview-title">${monster.icon} ${monster.name}・第${stage}形態</div>`
        : `${dexMonsterImage(monsterId, stage, true)}<div class="dex-preview-lock">🔒</div>`;

    note.textContent = unlocked
        ? (stage === dexStageForLevel(player.level) ? "現在の進化形態" : "解放済みの進化形態")
        : `Lv.${DEX_STAGE_REQUIREMENTS[stage - 1]}で進化します`;
}

function dexRenderStageButtons() {
    const list = document.getElementById("monster-dex-stage-list");
    const player = window.HatchoriaPlayer;
    if (!list || !player || !dexSelectedMonster) return;

    list.innerHTML = DEX_STAGE_REQUIREMENTS.map((requiredLevel, index) => {
        const stage = index + 1;
        const unlocked = dexStageUnlocked(stage, player);
        const active = stage === dexSelectedStage;
        return `
            <button type="button" class="dex-stage-btn ${active ? "active" : ""} ${unlocked ? "" : "locked"}" data-dex-stage="${stage}">
                ${unlocked ? `第${stage}形態` : `🔒 第${stage}形態`}
            </button>`;
    }).join("");
}

function openDexMonster(monsterId) {
    const player = window.HatchoriaPlayer;
    const ownedMonster = player?.monster || "leaf";
    if (monsterId !== ownedMonster) {
        document.getElementById("monster-dex-unowned-message")?.classList.add("show");
        return;
    }

    dexSelectedMonster = monsterId;
    dexSelectedStage = dexStageForLevel(player.level);
    dexRenderStageButtons();
    dexRenderPreview(dexSelectedMonster, dexSelectedStage);
    document.getElementById("monster-dex-modal")?.classList.add("show");
}

function closeDexMonster() {
    document.getElementById("monster-dex-modal")?.classList.remove("show");
}

function closeDexUnownedMessage() {
    document.getElementById("monster-dex-unowned-message")?.classList.remove("show");
}

function refreshMonsterDex() {
    dexRenderGrid();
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

    document.getElementById("monster-dex-close-btn")?.addEventListener("click", closeDexMonster);
    document.getElementById("monster-dex-unowned-message")?.addEventListener("click", closeDexUnownedMessage);
    window.addEventListener("hatchoria:playerReady", refreshMonsterDex);
    window.addEventListener("hatchoria:enterHome", refreshMonsterDex);
    refreshMonsterDex();
}

document.addEventListener("DOMContentLoaded", initMonsterDex);

window.HatchoriaDex = {
    refresh: refreshMonsterDex
};
