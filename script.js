const canvas = document.querySelector("#world");
const ctx = canvas.getContext("2d");

const $ = (selector) => document.querySelector(selector);
const positionLabel = $("#position");
const moneyLabel = $("#money");
const inventoryLabel = $("#inventory");
const suppliesLabel = $("#supplies");
const statusLabel = $("#status");
const messageBox = $("#message");
const shopPanel = $("#shopPanel");
const shopHint = $("#shopHint");
const shopMessage = $("#shopMessage");

const TILE = 48;
const WORLD_SIZE = 240;
const WORLD_ORIGIN = -Math.floor(WORLD_SIZE / 2);
const MAX_BERRIES = 10;
const SHOP_X = 2;
const SHOP_Y = 0;
const keys = new Set();
const objects = new Map();
const collectedBerries = new Set();

const player = {
  x: 0,
  y: 0,
  speed: 210,
  radius: 12,
  money: 10,
  berries: 0,
  wood: 0,
  seeds: 0,
  saplings: 0,
  axe: false
};

let lastTime = 0;
let messageTimer;
let padPointer = null;
let padDirection = { x: 0, y: 0 };

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function showMessage(text) {
  messageBox.textContent = text;
  messageBox.classList.add("visible");
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => messageBox.classList.remove("visible"), 1700);
}

function tileKey(x, y) {
  return `${x},${y}`;
}

function randomFor(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function getObject(tx, ty) {
  return objects.get(tileKey(tx, ty));
}

function tileAt(tx, ty) {
  if (tx === SHOP_X && ty === SHOP_Y) return "shop";

  const planted = getObject(tx, ty);
  if (planted) return planted.type;

  const r = randomFor(tx, ty);
  const safeStart = Math.abs(tx) < 2 && Math.abs(ty) < 2;

  if (!safeStart && r > 0.988) return "water";
  if (!safeStart && r > 0.965) return "flower";
  if (!safeStart && r > 0.925) return "berry";
  if (!safeStart && r > 0.84) return "tree";
  if (!safeStart && r > 0.80) return "rock";
  return "grass";
}

function refreshHud() {
  moneyLabel.textContent = `Money: $${player.money}`;
  inventoryLabel.textContent =
    `Berries: ${player.berries}/${MAX_BERRIES} · Wood: ${player.wood}`;
  suppliesLabel.textContent =
    `Berry seeds: ${player.seeds} · Saplings: ${player.saplings} · Axe: ${player.axe ? "Yes" : "No"}`;
}

function drawShopSign(x, y) {
  ctx.fillStyle = "#6a402b";
  ctx.fillRect(x + 21, y + 23, 6, 19);

  ctx.fillStyle = "#f0d58d";
  ctx.fillRect(x + 5, y + 4, 38, 25);

  ctx.fillStyle = "#49351e";
  ctx.font = "bold 12px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("SHOP", x + 24, y + 21);
}

function drawTile(tx, ty, screenX, screenY, now) {
  const type = tileAt(tx, ty);
  const r = randomFor(tx + 7000, ty - 9000);

  ctx.fillStyle = r > 0.5 ? "#6eaa64" : "#73b169";
  ctx.fillRect(screenX, screenY, TILE, TILE);
  ctx.fillStyle = "#4f8e50";
  ctx.fillRect(screenX + 8 + r * 20, screenY + 11, 3, 3);
  ctx.fillRect(screenX + 27, screenY + 30 + r * 9, 2, 2);

  if (type === "water") {
    ctx.fillStyle = "#408eae";
    ctx.fillRect(screenX, screenY, TILE, TILE);
    ctx.fillStyle = "#71c0ca";
    ctx.fillRect(screenX + 7, screenY + 13, 18, 3);
    ctx.fillRect(screenX + 26, screenY + 31, 14, 3);
  } else if (type === "shop") {
    ctx.fillStyle = "#d0b76d";
    ctx.fillRect(screenX, screenY, TILE, TILE);
    drawShopSign(screenX, screenY);
  } else if (type === "tree" || type === "sapling") {
    const obj = getObject(tx, ty);
    const growing = obj && obj.readyAt > now;
    const size = type === "sapling" || growing ? 7 : 17;

    ctx.fillStyle = "#466e3e";
    ctx.fillRect(screenX + 21, screenY + 29, 7, 13);
    ctx.fillStyle = growing ? "#66a85b" : "#285f3c";
    ctx.beginPath();
    ctx.arc(screenX + 24, screenY + 23, size, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === "rock") {
    ctx.fillStyle = "#6d7770";
    ctx.beginPath();
    ctx.ellipse(screenX + 24, screenY + 29, 12, 9, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#a0aaa0";
    ctx.fillRect(screenX + 19, screenY + 23, 6, 3);
  } else if (type === "berry" || type === "berryPlant") {
    const obj = getObject(tx, ty);
    const growing = obj && obj.readyAt > now;

    ctx.fillStyle = "#286b43";
    ctx.beginPath();
    ctx.arc(screenX + 24, screenY + 27, 12, 0, Math.PI * 2);
    ctx.fill();

    if (!growing) {
      ctx.fillStyle = "#db5365";
      ctx.beginPath();
      ctx.arc(screenX + 19, screenY + 24, 3, 0, Math.PI * 2);
      ctx.arc(screenX + 28, screenY + 29, 3, 0, Math.PI * 2);
      ctx.arc(screenX + 25, screenY + 19, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === "flower") {
    ctx.fillStyle = "#ed8cac";
    for (const [dx, dy] of [[0, -5], [5, 0], [0, 5], [-5, 0]]) {
      ctx.beginPath();
      ctx.arc(screenX + 24 + dx, screenY + 24 + dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#f5e7a0";
    ctx.beginPath();
    ctx.arc(screenX + 24, screenY + 24, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function isNearShop() {
  const shopCenterX = (SHOP_X + 0.5) * TILE;
  const shopCenterY = (SHOP_Y + 0.5) * TILE;
  return Math.hypot(player.x - shopCenterX, player.y - shopCenterY) < TILE * 1.8;
}

function openShop() {
  if (!isNearShop()) {
    showMessage("The shop is near your starting point.");
    return;
  }
  shopPanel.hidden = false;
  updateShop();
  $("#closeShop").focus();
}

function closeShop() {
  shopPanel.hidden = true;
  shopHint.focus();
}

function updateShop(text = "Buy supplies, sell your harvest, or plant seeds.") {
  shopMessage.textContent = `${text}  Balance: $${player.money}`;
  $("#buyAxe").textContent = player.axe ? "Axe owned" : "Buy axe — $10";
  refreshHud();
}

function buy(cost, callback, successText) {
  if (player.money < cost) {
    updateShop("Not enough money.");
    return;
  }
  player.money -= cost;
  callback();
  updateShop(successText);
}

$("#buySeeds").addEventListener("click", () =>
  buy(1, () => player.seeds++, "Bought 1 berry seed.")
);

$("#buySaplings").addEventListener("click", () =>
  buy(2, () => player.saplings++, "Bought 1 tree sapling.")
);

$("#buyAxe").addEventListener("click", () => {
  if (player.axe) {
    updateShop("You already own an axe.");
    return;
  }
  buy(10, () => { player.axe = true; }, "Bought an axe. You can now chop trees.");
});

$("#sellBerries").addEventListener("click", () => {
  if (!player.berries) {
    updateShop("You don't have any berries to sell.");
    return;
  }
  const sold = player.berries;
  player.berries = 0;
  player.money += sold * 2;
  updateShop(`Sold ${sold} ${sold === 1 ? "berry" : "berries"} for $${sold * 2}.`);
});

$("#sellWood").addEventListener("click", () => {
  if (!player.wood) {
    updateShop("You don't have any wood to sell.");
    return;
  }
  const sold = player.wood;
  player.wood = 0;
  player.money += sold * 5;
  updateShop(`Sold ${sold} wood for $${sold * 5}.`);
});

$("#closeShop").addEventListener("click", closeShop);
shopHint.addEventListener("click", () => {
  if (isNearShop()) openShop();
  else showMessage("Follow the shop sign toward the starting area.");
});

function gatherNearby() {
  const tx = Math.floor(player.x / TILE);
  const ty = Math.floor(player.y / TILE);
  let nearest = null;
  let nearestDistance = Infinity;

  for (let y = ty - 1; y <= ty + 1; y++) {
    for (let x = tx - 1; x <= tx + 1; x++) {
      const type = tileAt(x, y);
      const key = tileKey(x, y);
      if (!["berry", "berryPlant"].includes(type)) continue;
      if (collectedBerries.has(key)) continue;

      const obj = getObject(x, y);
      if (obj && obj.readyAt > Date.now()) continue;

      const distance = Math.hypot(
        (x + 0.5) * TILE - player.x,
        (y + 0.5) * TILE - player.y
      );

      if (distance < nearestDistance) {
        nearest = { x, y, type };
        nearestDistance = distance;
      }
    }
  }

  if (!nearest || nearestDistance > TILE * 1.2) {
    const tree = findNearbyTree();
    if (tree) {
      if (!player.axe) {
        showMessage("You need to buy an axe at the shop.");
      } else {
        objects.delete(tileKey(tree.x, tree.y));
        player.wood++;
        refreshHud();
        showMessage("Chopped a tree. Wood +1.");
      }
      return;
    }
    showMessage(player.berries >= MAX_BERRIES ? "Your berry bag is full!" : "Nothing nearby to gather.");
    return;
  }

  if (player.berries >= MAX_BERRIES) {
    showMessage("Your berry bag is full! Sell berries at the shop.");
    return;
  }

  collectedBerries.add(tileKey(nearest.x, nearest.y));
  const obj = getObject(nearest.x, nearest.y);
  if (obj && obj.type === "berryPlant") {
    obj.readyAt = Date.now() + 10000;
  }

  player.berries++;
  refreshHud();
  showMessage(`Berry gathered. Bag: ${player.berries}/${MAX_BERRIES}.`);
}

function findNearbyTree() {
  const tx = Math.floor(player.x / TILE);
  const ty = Math.floor(player.y / TILE);
  let nearest = null;
  let nearestDistance = Infinity;

  for (let y = ty - 1; y <= ty + 1; y++) {
    for (let x = tx - 1; x <= tx + 1; x++) {
      if (tileAt(x, y) !== "tree") continue;

      const distance = Math.hypot(
        (x + 0.5) * TILE - player.x,
        (y + 0.5) * TILE - player.y
      );

      if (distance < nearestDistance) {
        nearest = { x, y };
        nearestDistance = distance;
      }
    }
  }

  return nearestDistance < TILE * 1.2 ? nearest : null;
}

function plantNearby() {
  const tx = Math.floor(player.x / TILE);
  const ty = Math.floor(player.y / TILE);

  // Plant on the tile the player is standing on, or the tile just ahead.
  let dx = padDirection.x;
  let dy = padDirection.y;
  if (Math.hypot(dx, dy) < 0.2) {
    if (keys.has("w") || keys.has("arrowup")) dy = -1;
    else if (keys.has("s") || keys.has("arrowdown")) dy = 1;
    else if (keys.has("a") || keys.has("arrowleft")) dx = -1;
    else if (keys.has("d") || keys.has("arrowright")) dx = 1;
  }

  const targetX = tx + (Math.abs(dx) > 0.3 ? Math.sign(dx) : 0);
  const targetY = ty + (Math.abs(dy) > 0.3 ? Math.sign(dy) : 0);

  if (tileAt(targetX, targetY) !== "grass") {
    showMessage("Plant on an open grass tile.");
    return;
  }

  if (player.seeds > 0) {
    player.seeds--;
    objects.set(tileKey(targetX, targetY), {
      type: "berryPlant",
      readyAt: Date.now() + 10000
    });
    refreshHud();
    showMessage("Berry planted. It grows in 10 seconds.");
    return;
  }

  if (player.saplings > 0) {
    player.saplings--;
    objects.set(tileKey(targetX, targetY), {
      type: "sapling",
      readyAt: Date.now() + 30000
    });
    refreshHud();
    showMessage("Sapling planted. It grows in 30 seconds.");
    return;
  }

  showMessage("Buy berry seeds or saplings at the shop first.");
}

$("#gather").addEventListener("click", gatherNearby);
$("#plant").addEventListener("click", plantNearby);

function setupMovementPad() {
  const pad = $("#pad");
  const knob = $("#pad-knob");

  function updatePad(event) {
    const rect = pad.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxDistance = rect.width * 0.32;

    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const distance = Math.hypot(dx, dy);

    if (distance > maxDistance) {
      dx = (dx / distance) * maxDistance;
      dy = (dy / distance) * maxDistance;
    }

    padDirection = { x: dx / maxDistance, y: dy / maxDistance };
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  pad.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    padPointer = event.pointerId;
    pad.setPointerCapture(event.pointerId);
    updatePad(event);
  });

  pad.addEventListener("pointermove", (event) => {
    if (event.pointerId === padPointer) updatePad(event);
  });

  function release(event) {
    if (event.pointerId !== padPointer) return;
    padPointer = null;
    padDirection = { x: 0, y: 0 };
    knob.style.transform = "translate(0, 0)";
  }

  pad.addEventListener("pointerup", release);
  pad.addEventListener("pointercancel", release);
}

setupMovementPad();

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }

  keys.add(key);

  if (event.repeat) return;

  if (key === "e") gatherNearby();
  if (key === "p") plantNearby();

  if (key === "f") {
    if (shopPanel.hidden) openShop();
    else closeShop();
  }

  // TV remote OK/Enter opens the shop when close to it.
  if (key === "enter") {
    if (shopPanel.hidden && isNearShop()) openShop();
    else if (!shopPanel.hidden) closeShop();
  }
});

window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());

function drawWorld(now) {
  const screenW = innerWidth;
  const screenH = innerHeight;
  const cameraX = player.x - screenW / 2;
  const cameraY = player.y - screenH / 2;

  ctx.clearRect(0, 0, screenW, screenH);

  const firstX = Math.floor(cameraX / TILE);
  const firstY = Math.floor(cameraY / TILE);
  const lastX = firstX + Math.ceil(screenW / TILE) + 1;
  const lastY = firstY + Math.ceil(screenH / TILE) + 1;

  for (let ty = firstY; ty <= lastY; ty++) {
    for (let tx = firstX; tx <= lastX; tx++) {
      const sx = tx * TILE - cameraX;
      const sy = ty * TILE - cameraY;
      const outside =
        tx < WORLD_ORIGIN || ty < WORLD_ORIGIN ||
        tx >= WORLD_ORIGIN + WORLD_SIZE ||
        ty >= WORLD_ORIGIN + WORLD_SIZE;

      if (outside) {
        ctx.fillStyle = "#34473a";
        ctx.fillRect(sx, sy, TILE, TILE);
      } else if (
        collectedBerries.has(tileKey(tx, ty)) &&
        !getObject(tx, ty)
      ) {
        ctx.fillStyle = "#73b169";
        ctx.fillRect(sx, sy, TILE, TILE);
      } else {
        drawTile(tx, ty, sx, sy, now);
      }
    }
  }

  const px = screenW / 2;
  const py = screenH / 2;

  ctx.fillStyle = "#24452c";
  ctx.beginPath();
  ctx.ellipse(px, py + 10, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f2c27b";
  ctx.beginPath();
  ctx.arc(px, py, player.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#496fc4";
  ctx.fillRect(px - 8, py + 2, 16, 10);

  ctx.fillStyle = "#27323a";
  ctx.fillRect(px - 5, py - 3, 3, 3);
  ctx.fillRect(px + 3, py - 3, 3, 3);

  positionLabel.textContent =
    `X: ${Math.round(player.x / TILE)} · Y: ${Math.round(player.y / TILE)}`;

  const nearShop = isNearShop();
  shopHint.classList.toggle("nearby", nearShop);
  shopHint.textContent = nearShop ? "Open Shop" : "Shop: near spawn";

  if (nearShop) {
    statusLabel.textContent = "You are near the shop. Press F / OK or tap Shop.";
  } else {
    const shopX = (SHOP_X + 0.5) * TILE - player.x;
    const shopY = (SHOP_Y + 0.5) * TILE - player.y;
    const angle = Math.atan2(shopY, shopX);
    const arrow = Math.abs(shopX) > Math.abs(shopY)
      ? (shopX > 0 ? "→" : "←")
      : (shopY > 0 ? "↓" : "↑");
    statusLabel.textContent = `Shop ${arrow} · ${Math.round(Math.hypot(shopX, shopY) / TILE)} tiles away`;
    statusLabel.dataset.angle = angle;
  }
}

function update(delta) {
  // Pause walking while the shop is open.
  if (!shopPanel.hidden) return;

  let dx = padDirection.x;
  let dy = padDirection.y;

  if (keys.has("w") || keys.has("arrowup")) dy--;
  if (keys.has("s") || keys.has("arrowdown")) dy++;
  if (keys.has("a") || keys.has("arrowleft")) dx--;
  if (keys.has("d") || keys.has("arrowright")) dx++;

  const length = Math.hypot(dx, dy);
  if (length > 1) {
    dx /= length;
    dy /= length;
  }

  player.x += dx * player.speed * delta;
  player.y += dy * player.speed * delta;

  const min = WORLD_ORIGIN * TILE + player.radius;
  const max = (WORLD_ORIGIN + WORLD_SIZE) * TILE - player.radius;
  player.x = Math.max(min, Math.min(max, player.x));
  player.y = Math.max(min, Math.min(max, player.y));
}

function loop(timestamp) {
  const delta = Math.min((timestamp - lastTime) / 1000 || 0, 0.05);
  lastTime = timestamp;

  update(delta);
  drawWorld(Date.now());
  requestAnimationFrame(loop);
}

refreshHud();
requestAnimationFrame(loop);
