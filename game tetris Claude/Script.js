/* =============================================
   TETRIS — script.js
   Logika game murni tanpa library/framework
   ============================================= */

'use strict';

// ===== KONSTANTA =====
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;   // pixel per sel
const NEXT_SIZE = 30;   // pixel per sel di preview

// Kecepatan awal (ms per drop) dan pengurangan per level
const BASE_SPEED = 800;
const SPEED_STEP = 70;
const MIN_SPEED = 80;

// Poin per baris yang dihapus (standar Nintendo)
const SCORE_TABLE = [0, 100, 300, 500, 800];

// ===== WARNA TETROMINO =====
const COLORS = {
    I: '#00cfcf',
    O: '#cfcf00',
    T: '#9f00cf',
    S: '#00cf00',
    Z: '#cf0000',
    J: '#0044cf',
    L: '#cf7f00',
};

// ===== DEFINISI TETROMINO (matrix 2D) =====
const TETROMINOES = {
    I: [
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
    ],
    O: [
        [1, 1],
        [1, 1],
    ],
    T: [
        [0, 1, 0],
        [1, 1, 1],
        [0, 0, 0],
    ],
    S: [
        [0, 1, 1],
        [1, 1, 0],
        [0, 0, 0],
    ],
    Z: [
        [1, 1, 0],
        [0, 1, 1],
        [0, 0, 0],
    ],
    J: [
        [1, 0, 0],
        [1, 1, 1],
        [0, 0, 0],
    ],
    L: [
        [0, 0, 1],
        [1, 1, 1],
        [0, 0, 0],
    ],
};

// ===== ELEMEN DOM =====
const boardCanvas = document.getElementById('board');
const ctx = boardCanvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const overlay = document.getElementById('overlay');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');

// ===== STATE GAME =====
let board = [];
let currentPiece = null;
let nextPiece = null;
let score = 0;
let level = 1;
let linesCleared = 0;
let gameOver = false;
let paused = false;
let lastTime = 0;
let dropCounter = 0;
let dropInterval = BASE_SPEED;
let animFrameId = null;

// Tambah overlay pause ke DOM secara dinamis
const pauseOverlay = document.createElement('div');
pauseOverlay.id = 'pause-overlay';
pauseOverlay.classList.add('hidden');
pauseOverlay.innerHTML = '<div id="pause-text">PAUSE</div>';
document.getElementById('canvas-wrapper').appendChild(pauseOverlay);

/* =============================================
   FUNGSI: createBoard
   Buat array 2D ROWS × COLS berisi null
   ============================================= */
function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

/* =============================================
   FUNGSI: getRandomType
   Ambil tipe tetromino acak
   ============================================= */
function getRandomType() {
    const types = Object.keys(TETROMINOES);
    return types[Math.floor(Math.random() * types.length)];
}

/* =============================================
   FUNGSI: createPiece
   Buat objek piece baru
   ============================================= */
function createPiece(type) {
    // Deep copy matrix agar tidak saling referensi
    const matrix = TETROMINOES[type].map(row => [...row]);
    return {
        type,
        color: COLORS[type],
        matrix,
        // Spawn di tengah atas
        x: Math.floor((COLS - matrix[0].length) / 2),
        y: 0,
    };
}

/* =============================================
   FUNGSI: rotatePiece
   Rotasi matrix 90 derajat searah jarum jam
   ============================================= */
function rotatePiece(matrix) {
    const N = matrix.length;
    const rotated = Array.from({ length: N }, () => Array(N).fill(0));
    for (let r = 0; r < N; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
            rotated[c][N - 1 - r] = matrix[r][c];
        }
    }
    return rotated;
}

/* =============================================
   FUNGSI: checkCollision
   Cek apakah piece akan bertabrakan
   dx, dy = delta posisi (opsional)
   matrix = matrix yang ingin dites (opsional, untuk rotasi)
   ============================================= */
function checkCollision(piece, dx = 0, dy = 0, matrix = null) {
    const m = matrix || piece.matrix;
    for (let r = 0; r < m.length; r++) {
        for (let c = 0; c < m[r].length; c++) {
            if (!m[r][c]) continue; // sel kosong, skip

            const newX = piece.x + c + dx;
            const newY = piece.y + r + dy;

            // Keluar batas kiri/kanan
            if (newX < 0 || newX >= COLS) return true;
            // Keluar batas bawah
            if (newY >= ROWS) return true;
            // Atas (boleh keluar atas saat spawn)
            if (newY < 0) continue;
            // Benturan dengan blok lain di board
            if (board[newY][newX] !== null) return true;
        }
    }
    return false;
}

/* =============================================
   FUNGSI: mergePiece
   Kunci piece ke board
   ============================================= */
function mergePiece(piece) {
    piece.matrix.forEach((row, r) => {
        row.forEach((val, c) => {
            if (!val) return;
            const bY = piece.y + r;
            const bX = piece.x + c;
            if (bY >= 0 && bY < ROWS && bX >= 0 && bX < COLS) {
                board[bY][bX] = piece.color;
            }
        });
    });
}

/* =============================================
   FUNGSI: clearLines
   Hapus baris yang penuh, geser baris atas turun
   Kembalikan jumlah baris yang dihapus
   ============================================= */
function clearLines() {
    let count = 0;

    for (let r = ROWS - 1; r >= 0; r--) {
        // Baris penuh jika tidak ada sel null
        if (board[r].every(cell => cell !== null)) {
            board.splice(r, 1);
            board.unshift(Array(COLS).fill(null));
            count++;
            r++; // periksa baris yang sama lagi karena baris baru turun
        }
    }

    return count;
}

/* =============================================
   FUNGSI: updateScore
   Hitung skor dan update level
   ============================================= */
function updateScore(lines) {
    score += SCORE_TABLE[lines] * level;
    linesCleared += lines;
    level = Math.floor(linesCleared / 10) + 1;
    dropInterval = Math.max(MIN_SPEED, BASE_SPEED - (level - 1) * SPEED_STEP);

    scoreEl.textContent = score;
    levelEl.textContent = level;
    linesEl.textContent = linesCleared;
}

/* =============================================
   FUNGSI: spawnNewPiece
   Ambil piece berikutnya, cek game over
   ============================================= */
function spawnNewPiece() {
    currentPiece = nextPiece || createPiece(getRandomType());
    nextPiece = createPiece(getRandomType());

    // Game over: spawn langsung tabrakan
    if (checkCollision(currentPiece)) {
        triggerGameOver();
    }
}

/* =============================================
   FUNGSI: triggerGameOver
   Tampilkan overlay game over
   ============================================= */
function triggerGameOver() {
    gameOver = true;
    overlayScore.textContent = `Skor Akhir: ${score}`;
    overlay.classList.remove('hidden');
    cancelAnimationFrame(animFrameId);
}

/* =============================================
   FUNGSI: movePiece
   Geser piece secara horizontal (dx) atau vertikal (dy)
   Jika jatuh dan tabrakan → lock
   ============================================= */
function movePiece(dx, dy) {
    if (gameOver || paused) return;

    if (dy > 0) {
        // Bergerak ke bawah
        if (checkCollision(currentPiece, 0, dy)) {
            lockAndSpawn();
        } else {
            currentPiece.y += dy;
            if (dy === 1) score += 0; // soft drop: tidak ada bonus default
        }
    } else {
        // Geser kiri/kanan
        if (!checkCollision(currentPiece, dx, 0)) {
            currentPiece.x += dx;
        }
    }
}

/* =============================================
   FUNGSI: hardDrop
   Jatuhkan piece sejauh mungkin sekaligus
   ============================================= */
function hardDrop() {
    if (gameOver || paused) return;
    let dropDist = 0;
    while (!checkCollision(currentPiece, 0, 1)) {
        currentPiece.y++;
        dropDist++;
    }
    score += dropDist * 2; // bonus hard drop
    scoreEl.textContent = score;
    lockAndSpawn();
}

/* =============================================
   FUNGSI: lockAndSpawn
   Kunci piece, clear lines, spawn baru
   ============================================= */
function lockAndSpawn() {
    mergePiece(currentPiece);
    const lines = clearLines();
    if (lines > 0) updateScore(lines);
    spawnNewPiece();
    drawNext();
}

/* =============================================
   FUNGSI: tryRotate
   Rotasi dengan wall-kick sederhana
   ============================================= */
function tryRotate() {
    if (gameOver || paused) return;

    const rotated = rotatePiece(currentPiece.matrix);

    // Coba rotasi normal
    if (!checkCollision(currentPiece, 0, 0, rotated)) {
        currentPiece.matrix = rotated;
        return;
    }

    // Wall-kick: coba geser kiri atau kanan
    const kicks = [1, -1, 2, -2];
    for (const kick of kicks) {
        if (!checkCollision(currentPiece, kick, 0, rotated)) {
            currentPiece.x += kick;
            currentPiece.matrix = rotated;
            return;
        }
    }
    // Tidak bisa dirotasi sama sekali → biarkan
}

/* =============================================
   FUNGSI: drawBlock
   Gambar satu blok pada konteks canvas
   ============================================= */
function drawBlock(context, x, y, color, size = BLOCK_SIZE) {
    context.fillStyle = color;
    context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);

    // Highlight atas-kiri (efek 3D ringan)
    context.fillStyle = 'rgba(255,255,255,0.18)';
    context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
    context.fillRect(x * size + 1, y * size + 1, 4, size - 2);

    // Shadow bawah-kanan
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(x * size + 1, y * size + size - 5, size - 2, 4);
    context.fillRect(x * size + size - 5, y * size + 1, 4, size - 2);
}

/* =============================================
   FUNGSI: drawGrid
   Gambar garis grid tipis
   ============================================= */
function drawGrid() {
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 0.5;

    for (let r = 0; r < ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * BLOCK_SIZE);
        ctx.lineTo(COLS * BLOCK_SIZE, r * BLOCK_SIZE);
        ctx.stroke();
    }
    for (let c = 0; c < COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * BLOCK_SIZE, 0);
        ctx.lineTo(c * BLOCK_SIZE, ROWS * BLOCK_SIZE);
        ctx.stroke();
    }
}

/* =============================================
   FUNGSI: drawBoard
   Render semua blok yang sudah terkunci di board
   ============================================= */
function drawBoard() {
    ctx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
    drawGrid();

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (board[r][c]) {
                drawBlock(ctx, c, r, board[r][c]);
            }
        }
    }
}

/* =============================================
   FUNGSI: drawGhost
   Gambar posisi bayangan (ghost piece)
   ============================================= */
function drawGhost() {
    let ghostY = currentPiece.y;
    while (!checkCollision(currentPiece, 0, ghostY - currentPiece.y + 1)) {
        ghostY++;
    }
    if (ghostY === currentPiece.y) return;

    currentPiece.matrix.forEach((row, r) => {
        row.forEach((val, c) => {
            if (!val) return;
            const gx = currentPiece.x + c;
            const gy = ghostY + r;
            if (gy >= 0 && gy < ROWS) {
                ctx.fillStyle = 'rgba(255,255,255,0.08)';
                ctx.fillRect(gx * BLOCK_SIZE + 1, gy * BLOCK_SIZE + 1, BLOCK_SIZE - 2, BLOCK_SIZE - 2);
                ctx.strokeStyle = 'rgba(255,255,255,0.2)';
                ctx.lineWidth = 1;
                ctx.strokeRect(gx * BLOCK_SIZE + 1, gy * BLOCK_SIZE + 1, BLOCK_SIZE - 2, BLOCK_SIZE - 2);
            }
        });
    });
}

/* =============================================
   FUNGSI: drawPiece
   Render piece yang sedang aktif (dan ghost-nya)
   ============================================= */
function drawPiece() {
    if (!currentPiece) return;
    drawGhost();
    currentPiece.matrix.forEach((row, r) => {
        row.forEach((val, c) => {
            if (!val) return;
            const bX = currentPiece.x + c;
            const bY = currentPiece.y + r;
            if (bY >= 0) {
                drawBlock(ctx, bX, bY, currentPiece.color);
            }
        });
    });
}

/* =============================================
   FUNGSI: drawNext
   Render preview piece berikutnya
   ============================================= */
function drawNext() {
    if (!nextPiece) return;
    const size = NEXT_SIZE;
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);

    const m = nextPiece.matrix;
    const offsetX = Math.floor((nextCanvas.width / size - m[0].length) / 2);
    const offsetY = Math.floor((nextCanvas.height / size - m.length) / 2);

    m.forEach((row, r) => {
        row.forEach((val, c) => {
            if (!val) return;
            const px = (offsetX + c) * size + 1;
            const py = (offsetY + r) * size + 1;

            nextCtx.fillStyle = nextPiece.color;
            nextCtx.fillRect(px, py, size - 2, size - 2);

            // Highlight
            nextCtx.fillStyle = 'rgba(255,255,255,0.18)';
            nextCtx.fillRect(px, py, size - 2, 4);
            nextCtx.fillRect(px, py, 4, size - 2);

            // Shadow
            nextCtx.fillStyle = 'rgba(0,0,0,0.35)';
            nextCtx.fillRect(px, py + size - 5, size - 2, 4);
            nextCtx.fillRect(px + size - 5, py, 4, size - 2);
        });
    });
}

/* =============================================
   GAME LOOP
   Gunakan requestAnimationFrame untuk drop otomatis
   ============================================= */
function gameLoop(timestamp = 0) {
    if (gameOver) return;

    const delta = timestamp - lastTime;
    lastTime = timestamp;

    if (!paused) {
        dropCounter += delta;
        if (dropCounter >= dropInterval) {
            movePiece(0, 1);
            dropCounter = 0;
        }

        drawBoard();
        drawPiece();
    }

    animFrameId = requestAnimationFrame(gameLoop);
}

/* =============================================
   FUNGSI: initGame
   Reset semua state, mulai game baru
   ============================================= */
function initGame() {
    board = createBoard();
    score = 0;
    level = 1;
    linesCleared = 0;
    gameOver = false;
    paused = false;
    dropInterval = BASE_SPEED;
    dropCounter = 0;
    lastTime = 0;

    scoreEl.textContent = 0;
    levelEl.textContent = 1;
    linesEl.textContent = 0;
    overlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');

    cancelAnimationFrame(animFrameId);

    nextPiece = createPiece(getRandomType());
    spawnNewPiece();
    drawNext();

    animFrameId = requestAnimationFrame(gameLoop);
}

/* =============================================
   KONTROL KEYBOARD
   ============================================= */
document.addEventListener('keydown', (e) => {
    if (gameOver) return;

    switch (e.code) {
        case 'ArrowLeft':
            e.preventDefault();
            movePiece(-1, 0);
            break;
        case 'ArrowRight':
            e.preventDefault();
            movePiece(1, 0);
            break;
        case 'ArrowDown':
            e.preventDefault();
            movePiece(0, 1);
            break;
        case 'ArrowUp':
            e.preventDefault();
            tryRotate();
            break;
        case 'Space':
            e.preventDefault();
            hardDrop();
            break;
        case 'KeyP':
            togglePause();
            break;
    }
});

/* =============================================
   FUNGSI: togglePause
   ============================================= */
function togglePause() {
    if (gameOver) return;
    paused = !paused;

    if (paused) {
        pauseOverlay.classList.remove('hidden');
    } else {
        pauseOverlay.classList.add('hidden');
        lastTime = performance.now();
        dropCounter = 0;
    }
}

/* =============================================
   EVENT: Tombol Restart
   ============================================= */
restartBtn.addEventListener('click', initGame);

/* =============================================
   MULAI GAME
   ============================================= */
initGame();