const canvas = document.getElementById('tetris');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nextCtx = nextCanvas.getContext('2d');

const scoreElement = document.getElementById('score');
const levelElement = document.getElementById('level');
const restartButton = document.getElementById('restart');

const COLS = 10;
const ROWS = 20;
const BLOCK = 30; // Size of a block in pixels

// Matrix representation of Tetrominoes
const TETROMINOES = {
    I: [
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
    ],
    O: [
        [2, 2],
        [2, 2]
    ],
    T: [
        [0, 3, 0],
        [3, 3, 3],
        [0, 0, 0]
    ],
    S: [
        [0, 4, 4],
        [4, 4, 0],
        [0, 0, 0]
    ],
    Z: [
        [5, 5, 0],
        [0, 5, 5],
        [0, 0, 0]
    ],
    J: [
        [6, 0, 0],
        [6, 6, 6],
        [0, 0, 0]
    ],
    L: [
        [0, 0, 7],
        [7, 7, 7],
        [0, 0, 0]
    ]
};

const COLORS = [
    null,
    '#00FFFF', // I - Cyan
    '#FFFF00', // O - Yellow
    '#800080', // T - Purple
    '#00FF00', // S - Green
    '#FF0000', // Z - Red
    '#0000FF', // J - Blue
    '#FFA500'  // L - Orange
];

let board = [];
let piece = null;
let nextPiece = null;
let score = 0;
let level = 1;
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let animationId = null;
let isGameOver = false;

function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function getRandomPiece() {
    const keys = Object.keys(TETROMINOES);
    const randomKey = keys[Math.floor(Math.random() * keys.length)];
    const matrix = TETROMINOES[randomKey];
    return {
        matrix: matrix,
        x: Math.floor(COLS / 2) - Math.floor(matrix[0].length / 2),
        y: 0
    };
}

function drawBlock(context, x, y, color) {
    context.fillStyle = color;
    context.fillRect(x * BLOCK, y * BLOCK, BLOCK, BLOCK);
    context.strokeStyle = '#111';
    context.strokeRect(x * BLOCK, y * BLOCK, BLOCK, BLOCK);
}

function drawBoard() {
    // Clear canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid and existing blocks
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (board[y][x]) {
                drawBlock(ctx, x, y, COLORS[board[y][x]]);
            } else {
                ctx.strokeStyle = '#222';
                ctx.strokeRect(x * BLOCK, y * BLOCK, BLOCK, BLOCK);
            }
        }
    }
}

function drawPiece() {
    piece.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                drawBlock(ctx, piece.x + x, piece.y + y, COLORS[value]);
            }
        });
    });
}

function drawNextPiece() {
    nextCtx.fillStyle = '#111';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    
    if (!nextPiece) return;
    
    // Calculate bounding box of the piece to center it
    let minX = nextPiece.matrix[0].length;
    let maxX = 0;
    let minY = nextPiece.matrix.length;
    let maxY = 0;

    nextPiece.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        });
    });

    const pieceWidth = (maxX - minX + 1) * BLOCK;
    const pieceHeight = (maxY - minY + 1) * BLOCK;

    const offsetX = (nextCanvas.width - pieceWidth) / 2 - minX * BLOCK;
    const offsetY = (nextCanvas.height - pieceHeight) / 2 - minY * BLOCK;

    nextPiece.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                drawBlock(nextCtx, offsetX / BLOCK + x, offsetY / BLOCK + y, COLORS[value]);
            }
        });
    });
}

function checkCollision(offsetX = 0, offsetY = 0, matrix = piece.matrix) {
    for (let y = 0; y < matrix.length; y++) {
        for (let x = 0; x < matrix[y].length; x++) {
            if (matrix[y][x] !== 0) {
                const newX = piece.x + x + offsetX;
                const newY = piece.y + y + offsetY;

                if (newX < 0 || newX >= COLS || newY >= ROWS || (newY >= 0 && board[newY][newX] !== 0)) {
                    return true;
                }
            }
        }
    }
    return false;
}

function mergePiece() {
    piece.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                board[piece.y + y][piece.x + x] = value;
            }
        });
    });
}

function clearLines() {
    let linesCleared = 0;

    for (let y = ROWS - 1; y >= 0; y--) {
        let isRowFull = true;
        for (let x = 0; x < COLS; x++) {
            if (board[y][x] === 0) {
                isRowFull = false;
                break;
            }
        }

        if (isRowFull) {
            // Remove the row
            board.splice(y, 1);
            // Add empty row at top
            board.unshift(Array(COLS).fill(0));
            linesCleared++;
            y++; // Check the same row index again because we shifted down
        }
    }

    if (linesCleared > 0) {
        score += linesCleared * 100;
        level = Math.floor(score / 500) + 1;
        dropInterval = Math.max(100, 1000 - (level - 1) * 100);
        
        scoreElement.textContent = score;
        levelElement.textContent = level;
    }
}

function movePiece(dir) {
    if (!checkCollision(dir, 0)) {
        piece.x += dir;
    }
}

function rotatePiece() {
    // Transpose matrix then reverse rows for 90 degree clockwise rotation
    const rotatedMatrix = piece.matrix[0].map((_, i) =>
        piece.matrix.map(row => row[i]).reverse()
    );

    if (!checkCollision(0, 0, rotatedMatrix)) {
        piece.matrix = rotatedMatrix;
    }
}

function update(time = 0) {
    if (isGameOver) return;

    const deltaTime = time - lastTime;
    lastTime = time;
    dropCounter += deltaTime;

    if (dropCounter > dropInterval) {
        if (!checkCollision(0, 1)) {
            piece.y++;
        } else {
            mergePiece();
            clearLines();
            
            piece = nextPiece;
            nextPiece = getRandomPiece();
            drawNextPiece();

            if (checkCollision()) {
                isGameOver = true;
                ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.fillStyle = 'white';
                ctx.font = '30px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2);
                return;
            }
        }
        dropCounter = 0;
    }

    drawBoard();
    drawPiece();

    animationId = requestAnimationFrame(update);
}

function resetGame() {
    board = createBoard();
    score = 0;
    level = 1;
    dropInterval = 1000;
    dropCounter = 0;
    isGameOver = false;
    
    scoreElement.textContent = score;
    levelElement.textContent = level;

    piece = getRandomPiece();
    nextPiece = getRandomPiece();
    
    drawNextPiece();

    if (animationId) {
        cancelAnimationFrame(animationId);
    }
    
    lastTime = performance.now();
    update(performance.now());
}

document.addEventListener('keydown', event => {
    // Prevent default scrolling for arrow keys
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(event.code) > -1) {
        event.preventDefault();
    }
    
    if (isGameOver) return;

    switch (event.key) {
        case 'ArrowLeft':
            movePiece(-1);
            break;
        case 'ArrowRight':
            movePiece(1);
            break;
        case 'ArrowDown':
            if (!checkCollision(0, 1)) {
                piece.y++;
                dropCounter = 0; // Reset counter for smooth falling
            }
            break;
        case 'ArrowUp':
            rotatePiece();
            break;
    }
});

restartButton.addEventListener('click', resetGame);

// Start game initially
resetGame();