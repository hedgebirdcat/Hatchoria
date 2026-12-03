// ======================================
// Hatchoria - ショップ
// ======================================

import { getPlayerData, saveGame } from "./save.js";

const WEEKLY_TICKET_COST = 1000;
const TICKET_LIMIT = 3;
let activeCategory = "daily";
let elements = {};

function tokyoParts() {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Tokyo",
        year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

function tokyoDateKey() {
    const p = tokyoParts();
    return `${p.year}-${p.month}-${p.day}`;
}

function tokyoWeekKey() {
    const p = tokyoParts();
    const date = new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)));
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function ensurePlayerDefaults(player) {
    player.coins = Number(player.coins) || 0;
    player.exp = Number(player.exp) || 0;
    player.level = Math.max(1, Number(player.level) || 1);
    player.goal = Math.max(10, Number(player.goal) || 50);
    player.characterTickets = Math.max(0, Number(player.characterTickets) || 0);
    const weekKey = tokyoWeekKey();
    if (player.shopWeeklyTicketClaimedKey !== weekKey) {
        player.shopWeeklyTicketExchangeCount = 0;
    } else if (player.shopWeeklyTicketExchangeCount === undefined) {
        // 旧仕様で今週1回交換済みのデータは1回分として引き継ぐ。
        player.shopWeeklyTicketExchangeCount = 1;
    }
    player.shopWeeklyTicketExchangeCount = Math.max(0, Math.min(TICKET_LIMIT, Number(player.shopWeeklyTicketExchangeCount) || 0));
    if (!Array.isArray(player.ownedMonsters)) player.ownedMonsters = [];
}

function addExperience(player, amount) {
    player.exp += amount;
    player.weeklyExp = (Number(player.weeklyExp) || 0) + amount;

    while (player.exp >= player.goal) {
        player.exp -= player.goal;
        player.level += 1;
        player.goal += 10;
        player.weeklyLevels = (Number(player.weeklyLevels) || 0) + 1;
        player.coins += 10;
    }

    const current = player.ownedMonsters.find((item) => item.id === player.monster);
    if (current) {
        current.level = player.level;
        current.exp = player.exp;
        current.goal = player.goal;
    }
    player.monsterLevel = player.level;
}

function currentState(player) {
    ensurePlayerDefaults(player);
    return {
        dailyAvailable: player.shopDailyXpClaimedDate !== tokyoDateKey(),
        weeklyExchangeCount: player.shopWeeklyTicketExchangeCount,
        weeklyAvailable: player.shopWeeklyTicketExchangeCount < TICKET_LIMIT
    };
}

function renderCategoryButtons() {
    elements.categoryButtons.forEach((button) => {
        const selected = button.dataset.shopCategory === activeCategory;
        button.classList.toggle("active", selected);
        button.setAttribute("aria-selected", selected ? "true" : "false");
    });
}

function productMarkup(player) {
    const state = currentState(player);
    if (activeCategory === "daily") {
        const unavailable = !state.dailyAvailable;
        return `<article class="shop-product-card${unavailable ? " unavailable" : ""}">
            <div class="shop-product-icon">✨</div>
            <h2>毎日無料XP</h2>
            <p>無料で100XPを受け取れます</p>
            <div class="shop-product-price">無料</div>
            <button class="shop-exchange-btn" type="button" data-shop-product="daily-xp" ${unavailable ? "disabled" : ""}>受け取る</button>
            ${unavailable ? '<div class="shop-unavailable-label">本日の交換上限に達しました</div>' : ""}
        </article>`;
    }

    const unavailable = !state.weeklyAvailable;
    const message = unavailable ? "交換上限に達しました" : "";
    return `<article class="shop-product-card${unavailable ? " unavailable" : ""}">
        <div class="shop-product-icon"><img src="assets/images/ticket-common.png" alt="キャラクターチケット"></div>
        <h2>キャラクターチケット</h2>
        <p>3属性ガチャを1回引けます</p>
        <div class="shop-product-stock">交換済み ${state.weeklyExchangeCount} / ${TICKET_LIMIT}　残り ${Math.max(0, TICKET_LIMIT - state.weeklyExchangeCount)} / ${TICKET_LIMIT}</div>
        <div class="shop-product-price">🪙 ${WEEKLY_TICKET_COST}</div>
        <button class="shop-exchange-btn" type="button" data-shop-product="weekly-ticket" ${unavailable ? "disabled" : ""}>交換する</button>
        ${unavailable ? `<div class="shop-unavailable-label">${message}</div>` : ""}
    </article>`;
}

function renderShop() {
    const player = getPlayerData();
    if (!player || !elements.grid) return;
    renderCategoryButtons();
    elements.coinText.textContent = `所持コイン: 🪙 ${Number(player.coins) || 0}`;
    elements.grid.innerHTML = productMarkup(player);
    elements.grid.querySelectorAll("[data-shop-product]").forEach((button) => {
        button.addEventListener("click", () => exchangeProduct(button.dataset.shopProduct));
    });
}

async function exchangeProduct(productId) {
    const player = getPlayerData();
    if (!player) return;
    ensurePlayerDefaults(player);
    const state = currentState(player);

    if (productId === "daily-xp") {
        if (!state.dailyAvailable) return;
        addExperience(player, 100);
        player.shopDailyXpClaimedDate = tokyoDateKey();
        await saveGame();
        renderShop();
        window.dispatchEvent(new Event("hatchoria:shopUpdated"));
        alert("100XPを受け取りました！");
        return;
    }

    if (productId === "weekly-ticket") {
        if (!state.weeklyAvailable) return;
        if (player.coins < WEEKLY_TICKET_COST) {
            alert(`コインが足りません。${WEEKLY_TICKET_COST}コイン必要です。`);
            return;
        }
        player.coins -= WEEKLY_TICKET_COST;
        player.characterTickets += 1;
        player.shopWeeklyTicketClaimedKey = tokyoWeekKey();
        player.shopWeeklyTicketExchangeCount += 1;
        await saveGame();
        renderShop();
        window.dispatchEvent(new Event("hatchoria:shopUpdated"));
        alert("キャラクターチケットを1枚交換しました！");
    }
}

function cacheElements() {
    elements = {
        screen: document.getElementById("shop-screen"),
        grid: document.getElementById("shop-product-grid"),
        coinText: document.getElementById("shop-coin-text"),
        categoryButtons: Array.from(document.querySelectorAll("[data-shop-category]"))
    };
}

window.addEventListener("DOMContentLoaded", () => {
    cacheElements();
    if (!elements.screen) return;
    elements.categoryButtons.forEach((button) => {
        button.addEventListener("click", () => {
            if (button.disabled) return;
            activeCategory = button.dataset.shopCategory;
            renderShop();
        });
    });
    window.addEventListener("hatchoria:enterShop", renderShop);
    window.addEventListener("hatchoria:playerReady", () => {
        if (window.HatchoriaNav?.getCurrentScreen() === "shop") renderShop();
    });
});
