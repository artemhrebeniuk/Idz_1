// Snake (Bot) game on canvas
// Змійка повністю керується ботом: гравець тільки натискає Start/Pause/Reset.

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Grid setup
const CELL_SIZE = 20;
const COLS = canvas.width / CELL_SIZE;   // 500 / 20 = 25
const ROWS = canvas.height / CELL_SIZE;  // 500 / 20 = 25

// Game state
let snake = [];
let food = { x: 0, y: 0 };
let score = 0;

let isRunning = false;
let isGameOver = false;
let gameInterval = null;

// Speed in steps per second (changes via slider)
let speed = 8;

// UI elements
const scoreSpan = document.getElementById('scoreValue');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');
const speedRange = document.getElementById('speedRange');
const speedLabel = document.getElementById('speedLabel');

// --------- Initialization ---------

function init() {
    speed = parseInt(speedRange.value, 10);
    speedLabel.textContent = speed.toString();
    resetGame();
}

// Reset game to initial state
function resetGame() {
    score = 0;
    updateScore();

    isGameOver = false;
    isRunning = false;

    if (gameInterval) {
        clearInterval(gameInterval);
        gameInterval = null;
    }

    // Start snake in the center
    const startX = Math.floor(COLS / 2);
    const startY = Math.floor(ROWS / 2);

    // Snake of length 3, moving to the right initially
    snake = [
        { x: startX,     y: startY }, // head
        { x: startX - 1, y: startY },
        { x: startX - 2, y: startY }
    ];

    placeFood();
    draw();
}

// --------- Game loop ---------

function startLoop() {
    if (gameInterval) {
        clearInterval(gameInterval);
    }
    const intervalMs = 1000 / speed;
    gameInterval = setInterval(gameLoop, intervalMs);
}

function gameLoop() {
    if (!isRunning || isGameOver) {
        return;
    }

    const nextDir = chooseDirection();
    moveSnake(nextDir);
    draw();
}

// --------- Bot logic (AI) ---------

// Bot chooses direction each tick.
// 1) Спершу пробує знайти найкоротший шлях до їжі (BFS).
// 2) Якщо шляху немає – робить безпечний рух, який наближає до їжі.
function chooseDirection() {
    const head = snake[0];

    // Obstacles for BFS: все тіло, крім хвоста (він рухається)
    const obstacles = new Set();
    for (let i = 0; i < snake.length - 1; i++) {
        const seg = snake[i];
        obstacles.add(seg.x + "," + seg.y);
    }

    const path = bfs(head, food, obstacles);

    if (path && path.length > 1) {
        const next = path[1];
        return {
            x: next.x - head.x,
            y: next.y - head.y
        };
    } else {
        // Fallback: greedy safe move
        const dirs = [
            { x: 0,  y: -1 }, // up
            { x: 1,  y: 0  }, // right
            { x: 0,  y: 1  }, // down
            { x: -1, y: 0  }  // left
        ];

        const candidates = [];

        for (const dir of dirs) {
            const nx = head.x + dir.x;
            const ny = head.y + dir.y;

            // Check bounds
            if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
                continue;
            }

            // Avoid snake body (including tail here, for extra safety)
            let collision = false;
            for (const seg of snake) {
                if (seg.x === nx && seg.y === ny) {
                    collision = true;
                    break;
                }
            }
            if (collision) {
                continue;
            }

            const dist = Math.abs(food.x - nx) + Math.abs(food.y - ny);
            candidates.push({ dir, dist });
        }

        if (candidates.length === 0) {
            // No safe moves – змейка гарантированно врежется
            return { x: 0, y: 1 }; // arbitrary
        }

        // Pick move that minimizes Manhattan distance to food
        candidates.sort((a, b) => a.dist - b.dist);
        return candidates[0].dir;
    }
}

// Breadth-First Search to find shortest path from start to target
function bfs(start, target, obstacles) {
    const queue = [];
    const visited = Array.from({ length: ROWS }, () =>
        Array(COLS).fill(false)
    );
    const prev = Array.from({ length: ROWS }, () =>
        Array(COLS).fill(null)
    );

    queue.push(start);
    visited[start.y][start.x] = true;

    const dirs = [
        { x: 0,  y: -1 },
        { x: 1,  y: 0  },
        { x: 0,  y: 1  },
        { x: -1, y: 0  }
    ];

    while (queue.length > 0) {
        const current = queue.shift();

        if (current.x === target.x && current.y === target.y) {
            break;
        }

        for (const dir of dirs) {
            const nx = current.x + dir.x;
            const ny = current.y + dir.y;

            if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
                continue;
            }
            if (visited[ny][nx]) {
                continue;
            }
            if (obstacles.has(nx + "," + ny)) {
                continue;
            }

            visited[ny][nx] = true;
            prev[ny][nx] = current;
            queue.push({ x: nx, y: ny });
        }
    }

    if (!visited[target.y][target.x]) {
        // No path
        return null;
    }

    // Reconstruct path from target to start
    const path = [];
    let cur = target;

    while (cur) {
        path.push(cur);
        const p = prev[cur.y][cur.x];
        if (!p) {
            break;
        }
        cur = p;
    }

    path.reverse();
    return path;
}

// --------- Movement & collisions ---------

function moveSnake(dir) {
    const head = snake[0];
    const newHead = {
        x: head.x + dir.x,
        y: head.y + dir.y
    };

    if (isCollision(newHead)) {
        gameOver();
        return;
    }

    // Add new head
    snake.unshift(newHead);

    // Check food
    if (newHead.x === food.x && newHead.y === food.y) {
        score++;
        updateScore();
        placeFood();
        // Do not remove tail -> змейка росте
    } else {
        // Remove tail (standard move)
        snake.pop();
    }
}

// Check collision with walls or snake body
function isCollision(pos) {
    // Walls
    if (
        pos.x < 0 ||
        pos.x >= COLS ||
        pos.y < 0 ||
        pos.y >= ROWS
    ) {
        return true;
    }

    // Body collision: check all segments except the last one (tail)
    // because tail moves away in the same tick.
    for (let i = 0; i < snake.length - 1; i++) {
        const seg = snake[i];
        if (seg.x === pos.x && seg.y === pos.y) {
            return true;
        }
    }

    return false;
}

// --------- Food ---------

function placeFood() {
    while (true) {
        const x = Math.floor(Math.random() * COLS);
        const y = Math.floor(Math.random() * ROWS);

        let onSnake = false;
        for (const seg of snake) {
            if (seg.x === x && seg.y === y) {
                onSnake = true;
                break;
            }
        }

        if (!onSnake) {
            food = { x, y };
            return;
        }
    }
}

// --------- Drawing ---------

function draw() {
    // Clear background
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Optional grid
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    for (let c = 0; c <= COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * CELL_SIZE, 0);
        ctx.lineTo(c * CELL_SIZE, canvas.height);
        ctx.stroke();
    }
    for (let r = 0; r <= ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * CELL_SIZE);
        ctx.lineTo(canvas.width, r * CELL_SIZE);
        ctx.stroke();
    }

    // Food (red circle)
    ctx.fillStyle = "#e74c3c";
    ctx.beginPath();
    const fx = food.x * CELL_SIZE + CELL_SIZE / 2;
    const fy = food.y * CELL_SIZE + CELL_SIZE / 2;
    ctx.arc(fx, fy, CELL_SIZE / 2 - 2, 0, Math.PI * 2);
    ctx.fill();

    // Snake
    for (let i = 0; i < snake.length; i++) {
        const seg = snake[i];
        ctx.fillStyle = i === 0 ? "#2ecc71" : "#27ae60";
        ctx.fillRect(
            seg.x * CELL_SIZE + 1,
            seg.y * CELL_SIZE + 1,
            CELL_SIZE - 2,
            CELL_SIZE - 2
        );
    }

    // Game over overlay
    if (isGameOver) {
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";

        ctx.font = "32px Arial";
        ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 10);

        ctx.font = "20px Arial";
        ctx.fillText(
            "Score: " + score,
            canvas.width / 2,
            canvas.height / 2 + 20
        );
    }
}

// --------- UI helpers ---------

function updateScore() {
    scoreSpan.textContent = score.toString();
}

function gameOver() {
    isGameOver = true;
    isRunning = false;
    if (gameInterval) {
        clearInterval(gameInterval);
        gameInterval = null;
    }
    draw();
}

// --------- Event listeners ---------

startBtn.addEventListener('click', () => {
    if (isGameOver) {
        resetGame();
    }
    isRunning = true;
    startLoop();
});

pauseBtn.addEventListener('click', () => {
    isRunning = false;
});

resetBtn.addEventListener('click', () => {
    resetGame();
});

speedRange.addEventListener('input', () => {
    speed = parseInt(speedRange.value, 10);
    speedLabel.textContent = speed.toString();
    if (isRunning) {
        startLoop();
    }
});

// --------- Start ---------

init();
