// ==================== KONSTANTA ====================
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const COLORS = [
    '#00f0f0', // I - Cyan
    '#f0f000', // O - Yellow
    '#a000f0', // T - Purple
    '#00f000', // S - Green
    '#f00000', // Z - Red
    '#0000f0', // J - Blue
    '#f0a000'  // L - Orange
];

// ==================== TETROMINO ====================
const TETROMINOS = {
    I: {
        matrix: [
            [0, 0, 0, 0],
            [1, 1, 1, 1],
            [0, 0, 0, 0],
            [0, 0, 0, 0]
        ],
        color: 0
    },
    O: {
        matrix: [
            [1, 1],
            [1, 1]
        ],
        color: 1
    },
    T: {
        matrix: [
            [0, 1, 0],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: 2
    },
    S: {
        matrix: [
            [0, 1, 1],
            [1, 1, 0],
            [0, 0, 0]
        ],
        color: 3
    },
    Z: {
        matrix: [
            [1, 1, 0],
            [0, 1, 1],
            [0, 0, 0]
        ],
        color: 4
    },
    J: {
        matrix: [
            [1, 0, 0],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: 5
    },
    L: {
        matrix: [
            [0, 0, 1],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: 6
    }
};

const PIECE_NAMES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

// ==================== STATE GAME ====================
let board = [];
let currentPiece = null;
let nextPiece = null;
let score = 0;
let level = 1;
let lines = 0;
let gameOver = false;
let animationId = null;
let lastDropTime = 0;
let dropInterval = 1000;

// ==================== CANVAS ====================
const boardCanvas = document.getElementById('boardCanvas');
const boardCtx = boardCanvas.getContext('2d');
const nextCanvas = document.getElementById('nextCanvas');
const nextCtx = nextCanvas.getContext('2d');

// ==================== FUNGSI BOARD ====================
function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function drawBoard() {
    // Gambar grid
    boardCtx.fillStyle = '#0f0f1a';
    boardCtx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

    // Gambar garis grid
    boardCtx.strokeStyle = '#1a1a2e';
    boardCtx.lineWidth = 0.5;

    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            boardCtx.strokeRect(
                col * BLOCK_SIZE,
                row * BLOCK_SIZE,
                BLOCK_SIZE,
                BLOCK_SIZE
            );
        }
    }

    // Gambar blok yang sudah terkunci
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            if (board[row][col] !== 0) {
                drawBlock(boardCtx, col, row, COLORS[board[row][col] - 1]);
            }
        }
    }
}

function drawBlock(ctx, x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(
        x * BLOCK_SIZE + 1,
        y * BLOCK_SIZE + 1,
        BLOCK_SIZE - 2,
        BLOCK_SIZE - 2
    );

    // Highlight effect
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(
        x * BLOCK_SIZE + 1,
        y * BLOCK_SIZE + 1,
        BLOCK_SIZE - 2,
        4
    );
    ctx.fillRect(
        x * BLOCK_SIZE + 1,
        y * BLOCK_SIZE + 1,
        4,
        BLOCK_SIZE - 2
    );
}

function drawPiece() {
    if (!currentPiece) return;

    const { matrix, x, y, colorIndex } = currentPiece;

    for (let row = 0; row < matrix.length; row++) {
        for (let col = 0; col < matrix[row].length; col++) {
            if (matrix[row][col]) {
                const drawX = x + col;
                const drawY = y + row;

                // Hanya gambar jika dalam bounds
                if (drawY >= 0) {
                    drawBlock(boardCtx, drawX, drawY, COLORS[colorIndex]);
                }
            }
        }
    }
}

function drawNextPiece() {
    nextCtx.fillStyle = '#0f0f1a';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

    if (!nextPiece) return;

    const matrix = nextPiece.matrix;
    const color = COLORS[nextPiece.colorIndex];

    // Hitung offset untuk center
    const blockSize = 25;
    const offsetX = (nextCanvas.width - matrix[0].length * blockSize) / 2;
    const offsetY = (nextCanvas.height - matrix.length * blockSize) / 2;

    for (let row = 0; row < matrix.length; row++) {
        for (let col = 0; col < matrix[row].length; col++) {
            if (matrix[row][col]) {
                nextCtx.fillStyle = color;
                nextCtx.fillRect(
                    offsetX + col * blockSize + 1,
                    offsetY + row * blockSize + 1,
                    blockSize - 2,
                    blockSize - 2
                );

                nextCtx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                nextCtx.fillRect(
                    offsetX + col * blockSize + 1,
                    offsetY + row * blockSize + 1,
                    blockSize - 2,
                    4
                );
            }
        }
    }
}

// ==================== FUNGSI PIECE ====================
function createPiece(name) {
    const piece = TETROMINOS[name || getRandomPiece()];
    const matrix = piece.matrix.map(row => [...row]);

    return {
        matrix: matrix,
        x: Math.floor((COLS - matrix[0].length) / 2),
        y: name ? 0 : -1, // Untuk first piece, spawn lebih tinggi
        colorIndex: piece.color
    };
}

function getRandomPiece() {
    return PIECE_NAMES[Math.floor(Math.random() * PIECE_NAMES.length)];
}

function spawnPiece() {
    if (!nextPiece) {
        nextPiece = createPiece();
    }

    currentPiece = {
        matrix: nextPiece.matrix.map(row => [...row]),
        x: Math.floor((COLS - nextPiece.matrix[0].length) / 2),
        y: 0,
        colorIndex: nextPiece.colorIndex
    };

    nextPiece = createPiece();

    // Cek game over
    if (checkCollision(currentPiece.matrix, currentPiece.x, currentPiece.y)) {
        gameOver = true;
        cancelAnimationFrame(animationId);
        document.getElementById('gameOver').classList.remove('hidden');
        return false;
    }

    return true;
}

// ==================== COLLISION DETECTION ====================
function checkCollision(matrix, x, y) {
    for (let row = 0; row < matrix.length; row++) {
        for (let col = 0; col < matrix[row].length; col++) {
            if (matrix[row][col]) {
                const newX = x + col;
                const newY = y + row;

                // Cek bounds
                if (newX < 0 || newX >= COLS || newY >= ROWS) {
                    return true;
                }

                // Cek tabrakan dengan blok lain (hanya jika dalam board)
                if (newY >= 0 && board[newY][newX] !== 0) {
                    return true;
                }
            }
        }
    }
    return false;
}

// ==================== MOVEMENT ====================
function movePiece(dx, dy) {
    if (!currentPiece || gameOver) return false;

    if (!checkCollision(currentPiece.matrix, currentPiece.x + dx, currentPiece.y + dy)) {
        currentPiece.x += dx;
        currentPiece.y += dy;
        return true;
    }
    return false;
}

function rotatePiece() {
    if (!currentPiece || gameOver) return;

    const matrix = currentPiece.matrix;
    const rotated = matrix[0].map((_, i) =>
        matrix.map(row => row[i]).reverse()
    );

    // Coba rotasi normal
    if (!checkCollision(rotated, currentPiece.x, currentPiece.y)) {
        currentPiece.matrix = rotated;
        return;
    }

    // Wall kick - coba geser kiri
    if (!checkCollision(rotated, currentPiece.x - 1, currentPiece.y)) {
        currentPiece.matrix = rotated;
        currentPiece.x -= 1;
        return;
    }

    // Wall kick - coba geser kanan
    if (!checkCollision(rotated, currentPiece.x + 1, currentPiece.y)) {
        currentPiece.matrix = rotated;
        currentPiece.x += 1;
        return;
    }
}

function hardDrop() {
    if (!currentPiece || gameOver) return;

    while (!checkCollision(currentPiece.matrix, currentPiece.x, currentPiece.y + 1)) {
        currentPiece.y++;
    }

    lockPiece();
}

// ==================== MERGE & CLEAR ====================
function mergePiece() {
    const { matrix, x, y, colorIndex } = currentPiece;

    for (let row = 0; row < matrix.length; row++) {
        for (let col = 0; col < matrix[row].length; col++) {
            if (matrix[row][col]) {
                const boardY = y + row;
                const boardX = x + col;

                if (boardY >= 0 && boardY < ROWS && boardX >= 0 && boardX < COLS) {
                    board[boardY][boardX] = colorIndex + 1;
                }
            }
        }
    }
}

function clearLines() {
    let linesCleared = 0;

    for (let row = ROWS - 1; row >= 0; row--) {
        if (board[row].every(cell => cell !== 0)) {
            // Hapus baris
            board.splice(row, 1);
            // Tambah baris kosong di atas
            board.unshift(new Array(COLS).fill(0));
            linesCleared++;
            row++; // Cek baris yang sama lagi
        }
    }

    if (linesCleared > 0) {
        // Update skor
        const points = [0, 100, 300, 500, 800];
        score += points[linesCleared];
        lines += linesCleared;

        // Update level setiap 10 lines
        const newLevel = Math.floor(lines / 10) + 1;
        if (newLevel > level) {
            level = newLevel;
            dropInterval = Math.max(100, 1000 - (level - 1) * 80);
        }

        // Update display
        document.getElementById('score').textContent = score;
        document.getElementById('level').textContent = level;
        document.getElementById('lines').textContent = lines;
    }
}

function lockPiece() {
    if (!currentPiece) return;

    mergePiece();
    clearLines();

    if (!spawnPiece()) {
        gameOver = true;
        cancelAnimationFrame(animationId);
    }
}

// ==================== GAME LOOP ====================
function gameLoop(timestamp) {
    if (gameOver) return;

    if (timestamp - lastDropTime >= dropInterval) {
        if (!movePiece(0, 1)) {
            lockPiece();
        }
        lastDropTime = timestamp;
    }

    // Render
    drawBoard();
    drawPiece();
    drawNextPiece();

    animationId = requestAnimationFrame(gameLoop);
}

// ==================== INPUT HANDLING ====================
document.addEventListener('keydown', (e) => {
    if (gameOver) return;

    switch (e.key) {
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
            rotatePiece();
            break;
        case ' ':
            e.preventDefault();
            hardDrop();
            break;
    }
});

// ==================== RESTART ====================
function restartGame() {
    board = createBoard();
    score = 0;
    level = 1;
    lines = 0;
    gameOver = false;
    dropInterval = 1000;
    lastDropTime = 0;

    document.getElementById('score').textContent = '0';
    document.getElementById('level').textContent = '1';
    document.getElementById('lines').textContent = '0';
    document.getElementById('gameOver').classList.add('hidden');

    nextPiece = createPiece();
    spawnPiece();

    if (animationId) {
        cancelAnimationFrame(animationId);
    }
    animationId = requestAnimationFrame(gameLoop);
}

document.getElementById('restartBtn').addEventListener('click', restartGame);

// ==================== START GAME ====================
restartGame();