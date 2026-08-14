const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

ctx.imageSmoothingEnabled = false;


/* ==================================================
   SCREEN MANAGEMENT
================================================== */

const screens = {
    welcome: document.getElementById("welcomeScreen"),
    mode: document.getElementById("modeScreen"),
    selection: document.getElementById("selectionScreen"),
    game: document.getElementById("gameScreen"),
    finish: document.getElementById("finishScreen")
};

function showScreen(screen) {

    Object.values(screens).forEach(s => {
        s.classList.remove("active");
    });

    screen.classList.add("active");
}


/* ==================================================
   GAME DATA
================================================== */

let gameMode = null;
let selectedCar = null;

const TOTAL_LAPS = 5;
const NPC_COUNT = 10;

let raceStarted = false;

let keys = {};

let player;
let npcs = [];

let raceTimer = 0;


/* ==================================================
   CAR DEFINITIONS
================================================== */

const F1_TEAMS = [
    {
        name: "RED BULL",
        color: "#1d4ed8",
        speed: 8,
        handling: 8
    },

    {
        name: "FERRARI",
        color: "#e11d48",
        speed: 9,
        handling: 7
    },

    {
        name: "MCLAREN",
        color: "#f97316",
        speed: 8,
        handling: 8
    },

    {
        name: "MERCEDES",
        color: "#22d3ee",
        speed: 7,
        handling: 9
    }
];


const GT_CARS = [
    {
        name: "BMW",
        color: "#2563eb",
        speed: 8,
        handling: 8
    },

    {
        name: "FERRARI",
        color: "#dc2626",
        speed: 9,
        handling: 7
    },

    {
        name: "LAMBORGHINI",
        color: "#facc15",
        speed: 10,
        handling: 6
    },

    {
        name: "PORSCHE",
        color: "#e5e7eb",
        speed: 8,
        handling: 8
    }
];


/* ==================================================
   MENU
================================================== */

document.getElementById("playBtn").onclick = () => {

    showScreen(screens.mode);

};


document.querySelectorAll(".gameCard").forEach(card => {

    card.onclick = () => {

        gameMode = card.dataset.mode;

        createCarSelection();

        showScreen(screens.selection);

    };

});


/* ==================================================
   CAR SELECTION
================================================== */

function createCarSelection() {

    const container = document.getElementById("carChoices");

    container.innerHTML = "";

    const cars =
        gameMode === "f1"
            ? F1_TEAMS
            : GT_CARS;

    document.getElementById("selectionTitle").textContent =
        gameMode === "f1"
            ? "SELECT F1 TEAM"
            : "SELECT GT CAR";


    cars.forEach((car, index) => {

        const card = document.createElement("div");

        card.className = "carCard";

        card.innerHTML = `
            <div
                class="carIcon"
                style="color:${car.color}"
            >
                🏎
            </div>

            <div class="carName">
                ${car.name}
            </div>
        `;

        card.onclick = () => {

            document
                .querySelectorAll(".carCard")
                .forEach(c => c.classList.remove("selected"));

            card.classList.add("selected");

            selectedCar = car;

        };

        container.appendChild(card);

    });
}


/* ==================================================
   START RACE
================================================== */

document.getElementById("startRaceBtn").onclick = () => {

    if (!selectedCar) {
        alert("SELECT A CAR FIRST!");
        return;
    }

    startRace();

};


function startRace() {

    showScreen(screens.game);

    raceStarted = true;

    raceTimer = 0;

    player = createPlayer();

    npcs = [];

    for (let i = 0; i < NPC_COUNT; i++) {

        npcs.push(createNPC(i));

    }

    requestAnimationFrame(gameLoop);

}


/* ==================================================
   PLAYER
================================================== */

function createPlayer() {

    return {

        x: 500,
        y: 480,

        angle: 0,

        speed: 0,

        maxSpeed: selectedCar.speed,

        acceleration: .12,

        braking: .2,

        handling: selectedCar.handling,

        health: 100,

        lap: 1,

        distance: 0,

        pitDone: false,

        color: selectedCar.color,

        name: "PLAYER"

    };

}


/* ==================================================
   NPC
================================================== */

function createNPC(index) {

    const colors = [
        "#ff0000",
        "#00aaff",
        "#ffff00",
        "#ff8800",
        "#ffffff",
        "#aa00ff",
        "#00ff88",
        "#ff00aa",
        "#888888",
        "#00ffff"
    ];

    return {

        x: 430 + index * 15,
        y: 450 + index * 12,

        angle: 0,

        speed: 3 + Math.random() * 3,

        maxSpeed: 5 + Math.random() * 3,

        health: 100,

        lap: 1,

        distance: 0,

        pitDone: false,

        color: colors[index],

        /* AI personality */

        aggression: .5 + Math.random() * .5,

        skill: .5 + Math.random() * .5,

        mistakeTimer: 0,

        name: "NPC " + (index + 1)

    };

}


/* ==================================================
   KEYBOARD
================================================== */

window.addEventListener("keydown", e => {

    keys[e.key.toLowerCase()] = true;

    if (e.code === "Space") {

        attemptPitStop();

    }

});


window.addEventListener("keyup", e => {

    keys[e.key.toLowerCase()] = false;

});


/* ==================================================
   PLAYER UPDATE
================================================== */

function updatePlayer() {

    if (keys["arrowup"] || keys["w"]) {

        player.speed += player.acceleration;

    }

    else {

        player.speed -= .04;

    }


    if (keys["arrowdown"] || keys["s"]) {

        player.speed -= player.braking;

    }


    player.speed = Math.max(
        0,
        Math.min(player.speed, getEffectiveSpeed(player))
    );


    if (keys["arrowleft"] || keys["a"]) {

        player.angle -= .035 * player.handling;

    }


    if (keys["arrowright"] || keys["d"]) {

        player.angle += .035 * player.handling;

    }


    player.x += Math.sin(player.angle) * player.speed * 2;

    player.y -= Math.cos(player.angle) * player.speed * 2;


    player.distance += player.speed;


    keepOnTrack(player);

    checkPlayerCollisions();

}


/* ==================================================
   HEALTH AFFECTS SPEED
================================================== */

function getEffectiveSpeed(car) {

    const healthMultiplier =
        0.4 + (car.health / 100) * 0.6;

    return car.maxSpeed * healthMultiplier;

}


/* ==================================================
   NPC AI
================================================== */

function updateNPC(npc) {

    /*
       NPC tries to follow the track center.
       Later we can replace this with
       waypoint-based AI.
    */

    const targetX = 500;
    const targetY = 300;

    const dx = targetX - npc.x;
    const dy = targetY - npc.y;

    const desiredAngle =
        Math.atan2(dx, -dy);


    let difference =
        desiredAngle - npc.angle;


    while (difference > Math.PI)
        difference -= Math.PI * 2;

    while (difference < -Math.PI)
        difference += Math.PI * 2;


    npc.angle += difference * .01 * npc.skill;


    npc.speed += .05 * npc.aggression;

    npc.speed *= .99;


    npc.speed = Math.min(
        npc.speed,
        getEffectiveSpeed(npc)
    );


    npc.x += Math.sin(npc.angle) * npc.speed;

    npc.y -= Math.cos(npc.angle) * npc.speed;


    npc.distance += npc.speed;


    npc.mistakeTimer -= 1;

    if (npc.mistakeTimer <= 0) {

        /*
          5% chance of going off-track.
        */

        if (Math.random() < .05) {

            npc.health = 5;

            npc.mistakeTimer = 500;

        }

    }

}


/* ==================================================
   TRACK
================================================== */

function drawTrack() {

    ctx.fillStyle = "#27752b";

    ctx.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
    );


    /*
      Outer track
    */

    ctx.fillStyle = "#333";

    ctx.beginPath();

    ctx.ellipse(
        500,
        300,
        430,
        230,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();


    /*
      Grass inside
    */

    ctx.fillStyle = "#27752b";

    ctx.beginPath();

    ctx.ellipse(
        500,
        300,
        240,
        110,
        0,
        0,
        Math.PI * 2
    );

    ctx.fill();


    /*
      Track center line
    */

    ctx.strokeStyle = "#fff";

    ctx.lineWidth = 4;

    ctx.setLineDash([20, 20]);

    ctx.beginPath();

    ctx.ellipse(
        500,
        300,
        335,
        170,
        0,
        0,
        Math.PI * 2
    );

    ctx.stroke();

    ctx.setLineDash([]);


    /*
      Start line
    */

    ctx.fillStyle = "white";

    ctx.fillRect(
        490,
        125,
        20,
        70
    );

}


/* ==================================================
   CAR DRAWING
================================================== */

function drawCar(car) {

    ctx.save();

    ctx.translate(car.x, car.y);

    ctx.rotate(car.angle);


    /*
       shadow
    */

    ctx.fillStyle = "#000";

    ctx.fillRect(
        -12,
        -18,
        24,
        40
    );


    /*
       body
    */

    ctx.fillStyle = car.color;

    ctx.fillRect(
        -9,
        -17,
        18,
        34
    );


    /*
       cockpit
    */

    ctx.fillStyle = "#111";

    ctx.fillRect(
        -6,
        -7,
        12,
        10
    );


    /*
       wheels
    */

    ctx.fillStyle = "#050505";

    ctx.fillRect(-14, -14, 5, 10);
    ctx.fillRect(9, -14, 5, 10);

    ctx.fillRect(-14, 5, 5, 10);
    ctx.fillRect(9, 5, 5, 10);


    ctx.restore();

}


/* ==================================================
   TRACK COLLISION
================================================== */

function keepOnTrack(car) {

    const dx = car.x - 500;
    const dy = car.y - 300;

    const distance =
        Math.sqrt(dx * dx + dy * dy);


    /*
       If outside track:
    */

    if (distance > 430) {

        car.health = 5;

        car.speed *= .5;

    }

}


/* ==================================================
   PLAYER COLLISIONS
================================================== */

function checkPlayerCollisions() {

    npcs.forEach(npc => {

        const dx = player.x - npc.x;
        const dy = player.y - npc.y;

        const distance =
            Math.sqrt(dx * dx + dy * dy);


        if (distance < 25) {

            player.health -= 10;

            npc.health -= 10;

            player.speed *= .7;

        }

    });

}


/* ==================================================
   PIT STOP
================================================== */

function attemptPitStop() {

    if (!raceStarted)
        return;


    /*
      Simple pit area:
      near bottom of track
    */

    const nearPit =
        player.y > 430 &&
        Math.abs(player.x - 500) < 80;


    if (!nearPit) {

        document.getElementById("pitMessage").style.display = "block";

        setTimeout(() => {

            document.getElementById("pitMessage").style.display = "none";

        }, 1200);

        return;

    }


    if (player.pitDone)
        return;


    player.speed = 0;

    player.health = 100;

    player.pitDone = true;


    document.getElementById("pitMessage").textContent =
        "PIT STOP COMPLETE!";

    document.getElementById("pitMessage").style.display = "block";


    setTimeout(() => {

        document.getElementById("pitMessage").style.display = "none";

    }, 1500);

}


/* ==================================================
   LAP SYSTEM
================================================== */

function updateLap(car) {

    /*
       Simplified lap detection.
       For a polished version use checkpoints.
    */

    if (car.distance > 2000) {

        car.distance = 0;

        car.lap++;

        /*
           5% health loss every lap
        */

        car.health -= 5;

        if (car.health < 1)
            car.health = 1;

    }

}


/* ==================================================
   RANKING
================================================== */

function calculatePosition() {

    const racers = [player, ...npcs];

    racers.sort((a, b) => {

        const aProgress =
            a.lap * 10000 + a.distance;

        const bProgress =
            b.lap * 10000 + b.distance;

        return bProgress - aProgress;

    });


    return racers.indexOf(player) + 1;

}


/* ==================================================
   HUD
================================================== */

function updateHUD() {

    document.getElementById("currentLap").textContent =
        Math.min(player.lap, TOTAL_LAPS);

    document.getElementById("totalLaps").textContent =
        TOTAL_LAPS;


    document.getElementById("position").textContent =
        calculatePosition();


    document.getElementById("speed").textContent =
        Math.round(player.speed * 35);


    document.getElementById("healthText").textContent =
        Math.round(player.health) + "%";


    document.getElementById("healthBar").style.width =
        player.health + "%";


    if (player.health > 60) {

        document.getElementById("healthBar").style.background =
            "#28e228";

    }

    else if (player.health > 30) {

        document.getElementById("healthBar").style.background =
            "#ffd000";

    }

    else {

        document.getElementById("healthBar").style.background =
            "#ff2020";

    }

}


/* ==================================================
   DRAW
================================================== */

function draw() {

    ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
    );


    drawTrack();


    /*
       Draw NPCs
    */

    npcs.forEach(npc => {

        drawCar(npc);

    });


    /*
       Draw player last
    */

    drawCar(player);

}


/* ==================================================
   GAME LOOP
================================================== */

function gameLoop() {

    if (!raceStarted)
        return;


    updatePlayer();


    npcs.forEach(npc => {

        updateNPC(npc);

    });


    updateLap(player);

    npcs.forEach(npc => {

        updateLap(npc);

    });


    updateHUD();

    draw();


    /*
       Mandatory pit stop
    */

    if (
        player.lap >= TOTAL_LAPS &&
        !player.pitDone
    ) {

        document.getElementById("pitMessage").textContent =
            "YOU MUST PIT BEFORE FINISHING!";

        document.getElementById("pitMessage").style.display =
            "block";

    }


    /*
       Finish
    */

    if (
        player.lap >= TOTAL_LAPS &&
        player.pitDone
    ) {

        finishRace();

        return;

    }


    requestAnimationFrame(gameLoop);

}


/* ==================================================
   FINISH
================================================== */

function finishRace() {

    raceStarted = false;

    const position = calculatePosition();

    document.getElementById("result").innerHTML = `
        <h2>YOU FINISHED</h2>
        <div style="
            font-size:60px;
            color:#ff2020;
            margin:30px;
        ">
            P${position}
        </div>

        <p>
            HEALTH: ${Math.round(player.health)}%
        </p>

        <p style="margin-top:20px;">
            PIT STOP: COMPLETE
        </p>
    `;

    showScreen(screens.finish);

}


/* ==================================================
   RESTART
================================================== */

document.getElementById("restartBtn").onclick = () => {

    selectedCar = null;

    gameMode = null;

    showScreen(screens.welcome);

};
