const canvas = document.querySelector("#world");
const ctx = canvas.getContext("2d");
const positionLabel = document.querySelector("#position");
const inventoryLabel = document.querySelector("#inventory");
const message = document.querySelector("#message");

const TILE = 48;
const WORLD_SIZE = 240;
const WORLD_ORIGIN = -Math.floor(WORLD_SIZE / 2);

const keys = new Set();
const collectedBerries = new Set();

const player = {
  x: 0,
  y: 0,
  speed: 210,
  radius: 12,
  berries: 0
};

let lastTime = 0;
let messageTimer;
let padPointer = null;
let padDirection = { x: 0, y: 0 };

function addControls() {
  const controls = document.createElement("div");
  controls.id = "controls";
  controls.innerHTML = `
    <div id="pad" aria-label="Movement controls">
      <div id="pad-knob"></div>
    </div>
    <button id="gather" type="button">Gather</button>
  `;
  document.body.appendChild(controls);

  const pad = document.querySelector("#pad");
  const knob = document.querySelector("#pad-knob");

  function movePad(event) {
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

    padDirection = {
      x: dx / maxDistance,
      y: dy / maxDistance
    };

    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  pad.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    padPointer = event.pointerId;
    pad.setPointerCapture(event.pointerId);
    movePad(event);
  });

  pad.addEventListener("pointermove", (event) => {
    if (event.pointerId === padPointer) movePad(event);
  });

  function releasePad(event) {
    if (event.pointerId !== padPointer) return;
    padPointer = null;
    padDirection = { x: 0, y: 0 };
    knob.style.transform = "translate(0, 0)";
  }

  pad.addEventListener("pointerup", releasePad);
  pad.addEventListener("pointercancel", releasePad);
  document.querySelector("#gather").addEventListener("click", gatherNearby);
}

addControls();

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

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }

  keys.add(key);

  // Enter, Space, or E activates Gather on a TV remote or keyboard.
  if (["e", "enter", " "].includes(key) && !event.repeat) {
    gatherNearby();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

window.addEventListener("blur", () => keys.clear());

function randomFor(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function tileAt(tx, ty) {
  const r = randomFor(tx, ty);
  const safeStart = Math.abs(tx) < 2 && Math.abs(ty) < 2;

  if (!safeStart && r > 0.988) return "water";
  if (!safeStart && r > 0.965) return "flower";
  if (!safeStart && r > 0.925) return "berry";
  if (!safeStart && r > 0.84) return "tree";
  if (!safeStart && r > 0.80) return "rock";
  return "grass";
}

function drawTile(tx, ty, screenX, screenY) {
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
  } else if (type === "tree") {
    ctx.fillStyle = "#466e3e";
    ctx.fillRect(screenX + 20, screenY + 25, 9, 17);
    ctx.fillStyle = "#285f3c";
    ctx.beginPath();
    ctx.arc(screenX + 24, screenY + 20, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#39794a";
    ctx.beginPath();
    ctx.arc(screenX + 18, screenY + 17, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === "rock") {
    ctx.fillStyle = "#6d7770";
    ctx.beginPath();
    ctx.ellipse(screenX + 24, screenY + 29, 12, 9, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#a0aaa0";
    ctx.fillRect(screenX + 19, screenY + 23, 6, 3);
  } else if (type === "berry") {
    ctx.fillStyle = "#286b43";
    ctx.beginPath();
    ctx.arc(screenX + 24, screenY + 26, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#db5365";
    for (const [dx, dy] of [[-5, -2], [4, 3], [1, -7]]) {
      ctx.beginPath();
      ctx.arc(screenX + 24 + dx, screenY + 24 + dy, 3, 0, Math.PI * 2);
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

function showMessage(text) {
  message.textContent = text;
  message.classList.add("visible");
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => message.classList.remove("visible"), 1500);
}

function gatherNearby() {
  const tx = Math.floor(player.x / TILE);
  const ty = Math.floor(player.y / TILE);
  let nearest = null;
  let nearestDistance = Infinity;

  for (let y = ty - 1; y <= ty + 1; y++) {
    for (let x = tx - 1; x <= tx + 1; x++) {
      if (collectedBerries.has(`${x},${y}`) || tileAt(x, y) !== "berry") {
        continue;
      }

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

  if (nearest && nearestDistance < TILE * 1.2) {
    collectedBerries.add(`${nearest.x},${nearest.y}`);
    player.berries++;
    inventoryLabel.textContent = `Berries: ${player.berries}`;
    showMessage("Berry gathered!");
  } else {
    showMessage("No berries nearby.");
  }
}

function drawWorld() {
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
      } else if (collectedBerries.has(`${tx},${ty}`)) {
        ctx.fillStyle = "#73b169";
        ctx.fillRect(sx, sy, TILE, TILE);
      } else {
        drawTile(tx, ty, sx, sy);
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
}

function update(delta) {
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
  drawWorld();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
