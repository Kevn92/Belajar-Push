const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const gridSize = 20;
const tileCount = canvas.width / gridSize;

let snake = [];
let dx = 0;
let dy = 0;
let newDx = 0;
let newDy = 0;

let foods = [];
const maxFoods = 10; 

let score = 0;
let highScore = localStorage.getItem('snakeHighScore') || 0;
document.getElementById('high-score').textContent = highScore;

let gameLoopTimeout;
let isGameRunning = false;
let baseGameSpeed = 120;
let gameSpeed = baseGameSpeed;
let lastLogicTime = 0;

// Elemen UI
const startOverlay = document.getElementById("start-overlay");
const gameOverOverlay = document.getElementById("game-over-overlay");
const currentScoreElement = document.getElementById("current-score");
const finalScoreElement = document.getElementById("final-score");
const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");

// Theme Buttons
const themeBtns = document.querySelectorAll(".theme-btn");
let currentTheme = "cyber";

// Audio Context untuk Sound Effects (Web Audio API)
const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx = new AudioContext();

function playSound(type) {
    if(audioCtx.state === 'suspended') audioCtx.resume();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    if (type === 'eat') {
        oscillator.type = currentTheme === 'pixel' ? 'square' : (currentTheme === 'mono' ? 'triangle' : 'sine');
        oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'eat-gold') {
        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(400, audioCtx.currentTime);
        oscillator.frequency.setValueAtTime(600, audioCtx.currentTime + 0.1);
        oscillator.frequency.setValueAtTime(1000, audioCtx.currentTime + 0.2);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.3);
    } else if (type === 'crash') {
        oscillator.type = currentTheme === 'pixel' ? 'square' : 'sawtooth';
        oscillator.frequency.setValueAtTime(150, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.3);
        gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.3);
    }
}

// Event Listeners
document.addEventListener('keydown', handleKeyPress);
startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

// Theme Switcher Logic
themeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        themeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const theme = btn.id.replace('theme-', '');
        currentTheme = theme;
        if (theme === 'cyber') {
            document.documentElement.removeAttribute('data-theme');
        } else {
            document.documentElement.setAttribute('data-theme', theme);
        }
    });
});

function handleKeyPress(e) {
    if (!isGameRunning) return;

    if (['w', 'a', 's', 'd'].includes(e.key.toLowerCase())) {
        e.preventDefault();
    }
    
    switch (e.key.toLowerCase()) {
        case 'w': if (dy !== 1) { newDx = 0; newDy = -1; } break;
        case 's': if (dy !== -1) { newDx = 0; newDy = 1; } break;
        case 'a': if (dx !== 1) { newDx = -1; newDy = 0; } break;
        case 'd': if (dx !== -1) { newDx = 1; newDy = 0; } break;
    }
}

let particles = [];

function createParticles(x, y, color) {
    for (let i = 0; i < 15; i++) {
        particles.push({
            x: x * gridSize + gridSize / 2,
            y: y * gridSize + gridSize / 2,
            vx: (Math.random() - 0.5) * 8,
            vy: (Math.random() - 0.5) * 8,
            life: 1.0,
            color: color
        });
    }
}

function updateAndDrawParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.05;
        
        if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
        }
        
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        
        if (currentTheme === 'pixel' || currentTheme === 'mono') {
            ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1.0;
    }
}

function initializeGame() {
    snake = [
        { x: 10, y: 10 },
        { x: 10, y: 11 },
        { x: 10, y: 12 }
    ];
    dx = 0;
    dy = -1;
    newDx = 0;
    newDy = -1;
    score = 0;
    gameSpeed = baseGameSpeed;
    foods = [];
    particles = [];
    updateScore();
    placeFood();
}

function startGame() {
    if(audioCtx.state === 'suspended') audioCtx.resume();
    startOverlay.classList.remove("active");
    gameOverOverlay.classList.remove("active");
    initializeGame();
    isGameRunning = true;
    lastLogicTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function gameOver() {
    isGameRunning = false;
    playSound('crash');
    finalScoreElement.textContent = score;
    gameOverOverlay.classList.add("active");
    
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('snakeHighScore', highScore);
        document.getElementById('high-score').textContent = highScore;
    }
}

function updateScore() {
    currentScoreElement.textContent = score;
}

function placeFood() {
    while (foods.length < maxFoods) {
        let newFoodX, newFoodY;
        let safeLocation = false;
        
        while (!safeLocation) {
            newFoodX = Math.floor(Math.random() * tileCount);
            newFoodY = Math.floor(Math.random() * tileCount);
            
            safeLocation = true;
            for (let part of snake) {
                if (part.x === newFoodX && part.y === newFoodY) {
                    safeLocation = false;
                    break;
                }
            }
            for (let f of foods) {
                if (f.x === newFoodX && f.y === newFoodY) {
                    safeLocation = false;
                    break;
                }
            }
        }
        
        let isGolden = Math.random() < 0.1;
        foods.push({x: newFoodX, y: newFoodY, golden: isGolden});
    }
}

function getCSSVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function drawGame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const neonBlue = getCSSVar('--neon-blue') || "#00f3ff";
    const foodColor = getCSSVar('--food-color') || "#ff0055";
    const snakeHead = getCSSVar('--snake-head') || "#ffffff";
    const goldColor = "#ffd700";

    if (currentTheme === 'pixel') {
        // Draw checkered grass
        ctx.fillStyle = "#8cbf5e";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#83b357";
        for(let i=0; i<tileCount; i++){
            for(let j=0; j<tileCount; j++){
                if ((i+j)%2 === 0) {
                    ctx.fillRect(i*gridSize, j*gridSize, gridSize, gridSize);
                }
            }
        }
    } else if (currentTheme === 'mono') {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = "rgba(0,0,0,0.05)";
        for(let i=0; i<tileCount; i++){
            for(let j=0; j<tileCount; j++){
                ctx.strokeRect(i*gridSize, j*gridSize, gridSize, gridSize);
            }
        }
    } else {
        // Draw neon grid
        ctx.strokeStyle = neonBlue;
        ctx.globalAlpha = 0.03;
        for(let i=0; i<tileCount; i++){
            for(let j=0; j<tileCount; j++){
                ctx.strokeRect(i*gridSize, j*gridSize, gridSize, gridSize);
            }
        }
        ctx.globalAlpha = 1.0;
    }

    for (let f of foods) {
        let color = f.golden ? goldColor : foodColor;
        
        if (currentTheme === 'pixel') {
            ctx.fillStyle = color;
            ctx.fillRect(f.x * gridSize + 2, f.y * gridSize + 2, gridSize - 4, gridSize - 4);
        } else if (currentTheme === 'mono') {
            ctx.fillStyle = "#000000";
            if (f.golden) {
                // draw diamond for golden
                ctx.save();
                ctx.translate(f.x * gridSize + gridSize/2, f.y * gridSize + gridSize/2);
                ctx.rotate(Math.PI / 4);
                ctx.fillRect(-gridSize/3, -gridSize/3, gridSize/1.5, gridSize/1.5);
                ctx.restore();
            } else {
                ctx.fillRect(f.x * gridSize + 5, f.y * gridSize + 5, gridSize - 10, gridSize - 10);
            }
        } else {
            ctx.shadowBlur = 15;
            ctx.shadowColor = color;
            ctx.fillStyle = color;
            
            ctx.beginPath();
            let radius = f.golden ? gridSize / 2 : gridSize / 2.5;
            ctx.arc(f.x * gridSize + gridSize / 2, f.y * gridSize + gridSize / 2, radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    if (currentTheme === 'cyber') {
        ctx.shadowColor = neonBlue;
    } else {
        ctx.shadowBlur = 0;
    }

    for (let i = 0; i < snake.length; i++) {
        if (i === 0) {
            ctx.fillStyle = snakeHead;
            if (currentTheme === 'cyber') ctx.shadowBlur = 20;
        } else {
            ctx.fillStyle = neonBlue;
            if (currentTheme === 'cyber') ctx.shadowBlur = i > 3 ? 5 : 10;
        }
        
        if (currentTheme === 'pixel') {
            ctx.fillRect(snake[i].x * gridSize, snake[i].y * gridSize, gridSize, gridSize);
            ctx.strokeStyle = "rgba(0,0,0,0.2)";
            ctx.strokeRect(snake[i].x * gridSize, snake[i].y * gridSize, gridSize, gridSize);
        } else if (currentTheme === 'mono') {
            ctx.fillStyle = "#000000";
            ctx.fillRect(snake[i].x * gridSize + 1, snake[i].y * gridSize + 1, gridSize - 2, gridSize - 2);
            if (i === 0) {
               // Draw a white core for the head to distinguish it
               ctx.fillStyle = "#ffffff";
               ctx.fillRect(snake[i].x * gridSize + 5, snake[i].y * gridSize + 5, gridSize - 10, gridSize - 10);
            }
        } else {
            ctx.fillRect(snake[i].x * gridSize + 1, snake[i].y * gridSize + 1, gridSize - 2, gridSize - 2);
        }
    }
    ctx.shadowBlur = 0;

    updateAndDrawParticles();
}

function gameLogic() {
    dx = newDx;
    dy = newDy;
    
    const head = { x: snake[0].x + dx, y: snake[0].y + dy };
    
    if (head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount) {
        gameOver();
        return;
    }
    
    for (let i = 0; i < snake.length; i++) {
        if (head.x === snake[i].x && head.y === snake[i].y) {
            gameOver();
            return;
        }
    }
    
    snake.unshift(head);
    
    let ateFoodIndex = -1;
    for (let i = 0; i < foods.length; i++) {
        if (head.x === foods[i].x && head.y === foods[i].y) {
            ateFoodIndex = i;
            break;
        }
    }
    
    if (ateFoodIndex !== -1) {
        const eatenFood = foods[ateFoodIndex];
        const particleColor = currentTheme === 'mono' ? "#000000" : (eatenFood.golden ? "#ffd700" : (getCSSVar('--food-color') || "#ff0055"));
        
        createParticles(eatenFood.x, eatenFood.y, particleColor);
        
        if (eatenFood.golden) {
            score += 50;
            playSound('eat-gold');
        } else {
            score += 10;
            playSound('eat');
        }
        
        updateScore();
        foods.splice(ateFoodIndex, 1);
        placeFood();
        
        if (gameSpeed > 50) {
            gameSpeed -= 1; // get slightly faster
        }
    } else {
        snake.pop();
    }
}

function gameLoop(timestamp) {
    if (!isGameRunning) {
        drawGame(); // continue drawing particles even when game over
        if (particles.length > 0) requestAnimationFrame(gameLoop);
        return;
    }
    
    if (timestamp - lastLogicTime >= gameSpeed) {
        gameLogic();
        lastLogicTime = timestamp;
    }
    
    drawGame();
    requestAnimationFrame(gameLoop);
}

// Initial draw (wrapped in setTimeout to wait for CSS variables)
setTimeout(() => {
    drawGame();
}, 100);
