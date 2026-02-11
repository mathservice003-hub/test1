/* ============================================
   ANTIGRAVITY TETRIS - Core Game Engine
   ============================================ */

(() => {
    'use strict';

    // ─── Polyfill: roundRect for older browsers ──
    if (!CanvasRenderingContext2D.prototype.roundRect) {
        CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
            const r = typeof radii === 'number' ? radii : (Array.isArray(radii) ? radii[0] : 0);
            this.moveTo(x + r, y);
            this.lineTo(x + w - r, y);
            this.quadraticCurveTo(x + w, y, x + w, y + r);
            this.lineTo(x + w, y + h - r);
            this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            this.lineTo(x + r, y + h);
            this.quadraticCurveTo(x, y + h, x, y + h - r);
            this.lineTo(x, y + r);
            this.quadraticCurveTo(x, y, x + r, y);
            this.closePath();
        };
    }

    // ─── Configuration ───────────────────────────
    const CONFIG = {
        COLS: 10,
        ROWS: 20,
        CELL_SIZE: 30,        // synced with CSS --cell-size
        INITIAL_TICK: 1000,   // ms
        TICK_DECREASE: 100,   // ms per level
        MIN_TICK: 100,        // ms minimum
        LINES_PER_LEVEL: 10,
        LOCK_DELAY: 500,      // ms before piece locks after landing
        DAS_DELAY: 170,       // Delayed Auto Shift initial delay
        DAS_REPEAT: 50,       // DAS repeat rate
    };

    // ─── Scoring Table ───────────────────────────
    const SCORE_TABLE = {
        1: 100,   // Single
        2: 300,   // Double
        3: 500,   // Triple
        4: 800,   // Tetris
    };

    const COMBO_NAMES = {
        1: 'SINGLE',
        2: 'DOUBLE',
        3: 'TRIPLE',
        4: 'TETRIS!',
    };

    const COMBO_CLASSES = {
        1: 'single',
        2: 'double',
        3: 'triple',
        4: 'tetris',
    };

    // ─── Tetromino Definitions ───────────────────
    // Each shape is defined as a 2D array of rotations
    const TETROMINOES = {
        I: {
            shapes: [
                [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
                [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]],
                [[0, 0, 0, 0], [0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0]],
                [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]],
            ],
            color: '#67e8f9',
            glow: 'rgba(103, 232, 249, 0.4)',
        },
        J: {
            shapes: [
                [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
                [[0, 1, 1], [0, 1, 0], [0, 1, 0]],
                [[0, 0, 0], [1, 1, 1], [0, 0, 1]],
                [[0, 1, 0], [0, 1, 0], [1, 1, 0]],
            ],
            color: '#60a5fa',
            glow: 'rgba(96, 165, 250, 0.4)',
        },
        L: {
            shapes: [
                [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
                [[0, 1, 0], [0, 1, 0], [0, 1, 1]],
                [[0, 0, 0], [1, 1, 1], [1, 0, 0]],
                [[1, 1, 0], [0, 1, 0], [0, 1, 0]],
            ],
            color: '#fb923c',
            glow: 'rgba(251, 146, 60, 0.4)',
        },
        O: {
            shapes: [
                [[1, 1], [1, 1]],
                [[1, 1], [1, 1]],
                [[1, 1], [1, 1]],
                [[1, 1], [1, 1]],
            ],
            color: '#fbbf24',
            glow: 'rgba(251, 191, 36, 0.4)',
        },
        S: {
            shapes: [
                [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
                [[0, 1, 0], [0, 1, 1], [0, 0, 1]],
                [[0, 0, 0], [0, 1, 1], [1, 1, 0]],
                [[1, 0, 0], [1, 1, 0], [0, 1, 0]],
            ],
            color: '#4ade80',
            glow: 'rgba(74, 222, 128, 0.4)',
        },
        T: {
            shapes: [
                [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
                [[0, 1, 0], [0, 1, 1], [0, 1, 0]],
                [[0, 0, 0], [1, 1, 1], [0, 1, 0]],
                [[0, 1, 0], [1, 1, 0], [0, 1, 0]],
            ],
            color: '#c084fc',
            glow: 'rgba(192, 132, 252, 0.4)',
        },
        Z: {
            shapes: [
                [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
                [[0, 0, 1], [0, 1, 1], [0, 1, 0]],
                [[0, 0, 0], [1, 1, 0], [0, 1, 1]],
                [[0, 1, 0], [1, 1, 0], [1, 0, 0]],
            ],
            color: '#f87171',
            glow: 'rgba(248, 113, 113, 0.4)',
        },
    };

    // ─── SRS Wall Kick Data ──────────────────────
    // Standard: J, L, S, T, Z
    const WALL_KICK_JLSTZ = {
        '0>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
        '1>0': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
        '1>2': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
        '2>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
        '2>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
        '3>2': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
        '3>0': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
        '0>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    };

    // I-piece wall kick
    const WALL_KICK_I = {
        '0>1': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
        '1>0': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
        '1>2': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
        '2>1': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
        '2>3': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
        '3>2': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
        '3>0': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
        '0>3': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
    };

    // ─── Utility: 7-Bag Randomizer ──────────────
    class BagRandomizer {
        constructor() {
            this.pieces = Object.keys(TETROMINOES);
            this.bag = [];
        }

        next() {
            if (this.bag.length === 0) {
                this.bag = [...this.pieces];
                // Fisher-Yates shuffle
                for (let i = this.bag.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
                }
            }
            return this.bag.pop();
        }
    }

    // ─── Sound Effects (Web Audio API) ──────────
    class SoundEngine {
        constructor() {
            this.ctx = null;
            this.initialized = false;
        }

        init() {
            if (this.initialized) return;
            try {
                this.ctx = new (window.AudioContext || window.webkitAudioContext)();
                this.initialized = true;
            } catch (e) {
                console.warn('Web Audio API not available');
            }
        }

        play(type) {
            if (!this.ctx) return;
            const now = this.ctx.currentTime;

            // Tetris fanfare uses its own oscillators
            if (type === 'tetris') {
                [400, 500, 600, 800].forEach((freq, i) => {
                    const o = this.ctx.createOscillator();
                    const g = this.ctx.createGain();
                    o.type = 'square';
                    o.connect(g);
                    g.connect(this.ctx.destination);
                    o.frequency.setValueAtTime(freq, now + i * 0.08);
                    g.gain.setValueAtTime(0.06, now + i * 0.08);
                    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.15);
                    o.start(now + i * 0.08);
                    o.stop(now + i * 0.08 + 0.15);
                });
                return;
            }

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);

            switch (type) {
                case 'move':
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(300, now);
                    gain.gain.setValueAtTime(0.05, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                    osc.start(now);
                    osc.stop(now + 0.08);
                    break;
                case 'rotate':
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(500, now);
                    osc.frequency.exponentialRampToValueAtTime(700, now + 0.08);
                    gain.gain.setValueAtTime(0.06, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                    osc.start(now);
                    osc.stop(now + 0.1);
                    break;
                case 'drop':
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(200, now);
                    osc.frequency.exponentialRampToValueAtTime(80, now + 0.15);
                    gain.gain.setValueAtTime(0.1, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                    osc.start(now);
                    osc.stop(now + 0.2);
                    break;
                case 'clear':
                    osc.type = 'square';
                    osc.frequency.setValueAtTime(400, now);
                    osc.frequency.exponentialRampToValueAtTime(800, now + 0.15);
                    gain.gain.setValueAtTime(0.07, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
                    osc.start(now);
                    osc.stop(now + 0.3);
                    break;
                case 'gameover':
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(400, now);
                    osc.frequency.exponentialRampToValueAtTime(100, now + 0.8);
                    gain.gain.setValueAtTime(0.08, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 1);
                    osc.start(now);
                    osc.stop(now + 1);
                    break;
                case 'lock':
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(150, now);
                    gain.gain.setValueAtTime(0.06, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                    osc.start(now);
                    osc.stop(now + 0.1);
                    break;
            }
        }
    }

    // ─── Game State ──────────────────────────────
    class TetrisGame {
        constructor() {
            // DOM references
            this.gameCanvas = document.getElementById('game-canvas');
            this.gameCtx = this.gameCanvas.getContext('2d');
            this.holdCanvas = document.getElementById('hold-canvas');
            this.holdCtx = this.holdCanvas.getContext('2d');
            this.nextCanvases = [0, 1, 2].map(i => {
                const c = document.getElementById(`next-canvas-${i}`);
                return { canvas: c, ctx: c.getContext('2d') };
            });

            this.scoreDisplay = document.getElementById('score-display');
            this.levelDisplay = document.getElementById('level-display');
            this.linesDisplay = document.getElementById('lines-display');
            this.lineClearOverlay = document.getElementById('line-clear-overlay');
            this.comboPopup = document.getElementById('combo-popup');

            // Screens
            this.startScreen = document.getElementById('start-screen');
            this.gameScreen = document.getElementById('game-screen');
            this.gameoverScreen = document.getElementById('gameover-screen');
            this.pauseOverlay = document.getElementById('pause-overlay');

            // Sound
            this.sound = new SoundEngine();

            // State
            this.grid = [];
            this.currentPiece = null;
            this.holdPiece = null;
            this.canHold = true;
            this.bag = new BagRandomizer();
            this.nextQueue = [];
            this.score = 0;
            this.level = 1;
            this.totalLines = 0;
            this.combo = -1;
            this.isRunning = false;
            this.isPaused = false;
            this.gameOver = false;
            this.tickTimer = null;
            this.lockTimer = null;
            this.lockMoves = 0;
            this.lastFrameTime = 0;

            // DAS state
            this.dasDirection = null;
            this.dasTimer = null;
            this.dasActive = false;

            // Touch state
            this.touchStartX = 0;
            this.touchStartY = 0;
            this.touchStartTime = 0;

            this.init();
        }

        init() {
            this.setupCanvas();
            this.bindEvents();
        }

        setupCanvas() {
            // Detect mobile and adjust cell size
            const isMobile = window.innerWidth <= 768;
            if (isMobile) {
                const maxWidth = window.innerWidth - 32;
                CONFIG.CELL_SIZE = Math.floor(maxWidth / CONFIG.COLS);
                if (CONFIG.CELL_SIZE > 30) CONFIG.CELL_SIZE = 30;
                // Update CSS variable
                document.documentElement.style.setProperty('--cell-size', CONFIG.CELL_SIZE + 'px');
            } else {
                CONFIG.CELL_SIZE = 30;
            }

            this.gameCanvas.width = CONFIG.COLS * CONFIG.CELL_SIZE;
            this.gameCanvas.height = CONFIG.ROWS * CONFIG.CELL_SIZE;

            // Hi-DPI support
            const dpr = window.devicePixelRatio || 1;
            if (dpr > 1) {
                this.gameCanvas.width = CONFIG.COLS * CONFIG.CELL_SIZE * dpr;
                this.gameCanvas.height = CONFIG.ROWS * CONFIG.CELL_SIZE * dpr;
                this.gameCanvas.style.width = CONFIG.COLS * CONFIG.CELL_SIZE + 'px';
                this.gameCanvas.style.height = CONFIG.ROWS * CONFIG.CELL_SIZE + 'px';
                this.gameCtx.scale(dpr, dpr);
            }
        }

        bindEvents() {
            // Start button
            document.getElementById('btn-start').addEventListener('click', () => this.startGame());
            document.getElementById('btn-restart').addEventListener('click', () => this.startGame());
            document.getElementById('btn-pause').addEventListener('click', () => this.togglePause());
            document.getElementById('btn-resume').addEventListener('click', () => this.togglePause());

            // Keyboard
            document.addEventListener('keydown', (e) => this.handleKeyDown(e));
            document.addEventListener('keyup', (e) => this.handleKeyUp(e));

            // Touch (swipe on game canvas)
            const boardFrame = document.querySelector('.board-frame');
            boardFrame.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false });
            boardFrame.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
            boardFrame.addEventListener('touchend', (e) => this.handleTouchEnd(e), { passive: false });

            // Mobile buttons
            document.getElementById('btn-left')?.addEventListener('touchstart', (e) => {
                e.preventDefault(); this.movePiece(-1, 0);
            });
            document.getElementById('btn-right')?.addEventListener('touchstart', (e) => {
                e.preventDefault(); this.movePiece(1, 0);
            });
            document.getElementById('btn-down')?.addEventListener('touchstart', (e) => {
                e.preventDefault(); this.movePiece(0, 1);
            });
            document.getElementById('btn-rotate')?.addEventListener('touchstart', (e) => {
                e.preventDefault(); this.rotatePiece(1);
            });
            document.getElementById('btn-hard-drop')?.addEventListener('touchstart', (e) => {
                e.preventDefault(); this.hardDrop();
            });

            // Resize handling
            window.addEventListener('resize', () => {
                this.setupCanvas();
                this.render();
            });
        }

        // ─── Input Handling ─────────────────────
        handleKeyDown(e) {
            if (!this.isRunning || this.gameOver) {
                if (e.key === 'Enter' && this.gameOver) this.startGame();
                return;
            }

            if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
                e.preventDefault();
                this.togglePause();
                return;
            }

            if (this.isPaused) return;

            switch (e.key) {
                case 'ArrowLeft':
                    e.preventDefault();
                    this.movePiece(-1, 0);
                    this.startDAS('left');
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    this.movePiece(1, 0);
                    this.startDAS('right');
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    this.softDrop();
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    this.rotatePiece(1);
                    break;
                case 'z': case 'Z':
                    e.preventDefault();
                    this.rotatePiece(-1);
                    break;
                case ' ':
                    e.preventDefault();
                    this.hardDrop();
                    break;
                case 'c': case 'C': case 'Shift':
                    e.preventDefault();
                    this.holdCurrentPiece();
                    break;
            }
        }

        handleKeyUp(e) {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                this.stopDAS();
            }
        }

        startDAS(direction) {
            this.stopDAS();
            this.dasDirection = direction;
            this.dasTimer = setTimeout(() => {
                this.dasActive = true;
                this.dasRepeat();
            }, CONFIG.DAS_DELAY);
        }

        dasRepeat() {
            if (!this.dasActive || !this.isRunning || this.isPaused) return;
            const dx = this.dasDirection === 'left' ? -1 : 1;
            this.movePiece(dx, 0);
            this.dasTimer = setTimeout(() => this.dasRepeat(), CONFIG.DAS_REPEAT);
        }

        stopDAS() {
            this.dasDirection = null;
            this.dasActive = false;
            if (this.dasTimer) {
                clearTimeout(this.dasTimer);
                this.dasTimer = null;
            }
        }

        // ─── Touch Input ────────────────────────
        handleTouchStart(e) {
            if (!this.isRunning || this.isPaused || this.gameOver) return;
            e.preventDefault();
            const touch = e.touches[0];
            this.touchStartX = touch.clientX;
            this.touchStartY = touch.clientY;
            this.touchStartTime = Date.now();
        }

        handleTouchMove(e) {
            e.preventDefault();
        }

        handleTouchEnd(e) {
            if (!this.isRunning || this.isPaused || this.gameOver) return;
            e.preventDefault();
            const touch = e.changedTouches[0];
            const dx = touch.clientX - this.touchStartX;
            const dy = touch.clientY - this.touchStartY;
            const dt = Date.now() - this.touchStartTime;
            const absDx = Math.abs(dx);
            const absDy = Math.abs(dy);

            // Tap (short, small movement) = rotate
            if (dt < 200 && absDx < 15 && absDy < 15) {
                this.rotatePiece(1);
                return;
            }

            // Swipe threshold
            const threshold = 30;
            if (absDx > absDy && absDx > threshold) {
                // Horizontal swipe
                this.movePiece(dx > 0 ? 1 : -1, 0);
            } else if (absDy > threshold) {
                if (dy > 0) {
                    // Swipe down
                    if (absDy > 80 || dt < 150) {
                        this.hardDrop();
                    } else {
                        this.softDrop();
                    }
                } else {
                    // Swipe up = rotate
                    this.rotatePiece(1);
                }
            }
        }

        // ─── Game Flow ──────────────────────────
        startGame() {
            this.sound.init();

            // Reset state
            this.grid = Array.from({ length: CONFIG.ROWS }, () => Array(CONFIG.COLS).fill(null));
            this.holdPiece = null;
            this.canHold = true;
            this.bag = new BagRandomizer();
            this.nextQueue = [];
            this.score = 0;
            this.level = 1;
            this.totalLines = 0;
            this.combo = -1;
            this.gameOver = false;
            this.isPaused = false;
            this.isRunning = true;

            // Fill next queue
            for (let i = 0; i < 4; i++) {
                this.nextQueue.push(this.bag.next());
            }

            // Switch screens
            this.showScreen('game');

            // Spawn first piece
            this.spawnPiece();
            this.updateUI();
            this.render();
            this.startGravity();
        }

        showScreen(name) {
            this.startScreen.classList.remove('active');
            this.gameScreen.classList.remove('active');
            this.gameoverScreen.classList.remove('active');

            switch (name) {
                case 'start': this.startScreen.classList.add('active'); break;
                case 'game': this.gameScreen.classList.add('active'); break;
                case 'gameover': this.gameoverScreen.classList.add('active'); break;
            }
        }

        togglePause() {
            if (this.gameOver) return;
            this.isPaused = !this.isPaused;
            this.pauseOverlay.classList.toggle('hidden', !this.isPaused);

            if (this.isPaused) {
                this.stopGravity();
            } else {
                this.startGravity();
            }
        }

        endGame() {
            this.gameOver = true;
            this.isRunning = false;
            this.stopGravity();
            this.stopDAS();
            this.sound.play('gameover');

            // Shake animation
            document.querySelector('.board-frame').classList.add('shake');
            setTimeout(() => {
                document.querySelector('.board-frame').classList.remove('shake');
            }, 500);

            // Show game over screen
            setTimeout(() => {
                document.getElementById('final-score').textContent = this.score.toLocaleString();
                document.getElementById('final-level').textContent = this.level;
                document.getElementById('final-lines').textContent = this.totalLines;
                this.showScreen('gameover');
            }, 800);
        }

        // ─── Gravity / Tick ─────────────────────
        getTickRate() {
            const tick = CONFIG.INITIAL_TICK - (this.level - 1) * CONFIG.TICK_DECREASE;
            return Math.max(tick, CONFIG.MIN_TICK);
        }

        startGravity() {
            this.stopGravity();
            this.tickTimer = setInterval(() => this.tick(), this.getTickRate());
        }

        stopGravity() {
            if (this.tickTimer) {
                clearInterval(this.tickTimer);
                this.tickTimer = null;
            }
        }

        tick() {
            if (!this.isRunning || this.isPaused || this.gameOver) return;
            if (!this.movePiece(0, 1)) {
                this.lockPiece();
            }
        }

        // ─── Piece Management ───────────────────
        spawnPiece() {
            const type = this.nextQueue.shift();
            this.nextQueue.push(this.bag.next());
            this.canHold = true;

            const shape = TETROMINOES[type].shapes[0];
            const x = Math.floor((CONFIG.COLS - shape[0].length) / 2);
            const y = 0;

            this.currentPiece = {
                type,
                rotation: 0,
                x,
                y,
                shape,
            };

            // Check if spawn position is valid
            if (!this.isValidPosition(this.currentPiece.shape, x, y)) {
                this.currentPiece.y = -1;
                if (!this.isValidPosition(this.currentPiece.shape, x, -1)) {
                    this.endGame();
                    return;
                }
            }

            this.lockMoves = 0;
            this.renderNextQueue();
            this.renderHold();
        }

        holdCurrentPiece() {
            if (!this.canHold) return;
            this.canHold = false;

            const currentType = this.currentPiece.type;
            if (this.holdPiece) {
                const holdType = this.holdPiece;
                this.holdPiece = currentType;

                const shape = TETROMINOES[holdType].shapes[0];
                this.currentPiece = {
                    type: holdType,
                    rotation: 0,
                    x: Math.floor((CONFIG.COLS - shape[0].length) / 2),
                    y: 0,
                    shape,
                };
            } else {
                this.holdPiece = currentType;
                this.spawnPiece();
            }

            this.sound.play('rotate');
            this.renderHold();
            this.render();
        }

        // ─── Movement & Collision ───────────────
        isValidPosition(shape, x, y) {
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (!shape[row][col]) continue;

                    const newX = x + col;
                    const newY = y + row;

                    // Out of bounds check
                    if (newX < 0 || newX >= CONFIG.COLS || newY >= CONFIG.ROWS) return false;

                    // Above the board is okay (for spawning)
                    if (newY < 0) continue;

                    // Collision with locked blocks
                    if (this.grid[newY][newX]) return false;
                }
            }
            return true;
        }

        movePiece(dx, dy) {
            if (!this.currentPiece) return false;

            const newX = this.currentPiece.x + dx;
            const newY = this.currentPiece.y + dy;

            if (this.isValidPosition(this.currentPiece.shape, newX, newY)) {
                this.currentPiece.x = newX;
                this.currentPiece.y = newY;

                if (dx !== 0) {
                    this.sound.play('move');
                    this.lockMoves++;
                }

                this.render();
                return true;
            }
            return false;
        }

        rotatePiece(direction) {
            if (!this.currentPiece) return;
            const piece = this.currentPiece;
            const type = piece.type;
            if (type === 'O') return; // O doesn't rotate

            const fromRot = piece.rotation;
            const toRot = (piece.rotation + direction + 4) % 4;
            const newShape = TETROMINOES[type].shapes[toRot];

            // Wall kick data
            const kickKey = `${fromRot}>${toRot}`;
            const kickTable = type === 'I' ? WALL_KICK_I : WALL_KICK_JLSTZ;
            const kicks = kickTable[kickKey] || [[0, 0]];

            for (const [kx, ky] of kicks) {
                if (this.isValidPosition(newShape, piece.x + kx, piece.y - ky)) {
                    piece.x += kx;
                    piece.y -= ky;
                    piece.rotation = toRot;
                    piece.shape = newShape;
                    this.sound.play('rotate');
                    this.lockMoves++;
                    this.render();
                    return;
                }
            }
        }

        softDrop() {
            if (this.movePiece(0, 1)) {
                this.score += 1;
                this.updateScoreDisplay();
            }
        }

        hardDrop() {
            if (!this.currentPiece) return;
            let dropDistance = 0;
            while (this.movePiece(0, 1)) {
                dropDistance++;
            }
            this.score += dropDistance * 2;
            this.updateScoreDisplay();
            this.sound.play('drop');
            this.lockPiece();
        }

        getGhostY() {
            if (!this.currentPiece) return 0;
            let ghostY = this.currentPiece.y;
            while (this.isValidPosition(this.currentPiece.shape, this.currentPiece.x, ghostY + 1)) {
                ghostY++;
            }
            return ghostY;
        }

        // ─── Lock & Clear ───────────────────────
        lockPiece() {
            if (!this.currentPiece) return;
            const piece = this.currentPiece;
            const def = TETROMINOES[piece.type];

            // Write piece to grid
            for (let row = 0; row < piece.shape.length; row++) {
                for (let col = 0; col < piece.shape[row].length; col++) {
                    if (!piece.shape[row][col]) continue;
                    const gx = piece.x + col;
                    const gy = piece.y + row;
                    if (gy < 0) {
                        this.endGame();
                        return;
                    }
                    this.grid[gy][gx] = { color: def.color, glow: def.glow };
                }
            }

            this.sound.play('lock');
            this.currentPiece = null;

            // Check for line clears
            const cleared = this.clearLines();

            if (cleared > 0) {
                this.combo++;
                const baseScore = SCORE_TABLE[cleared] || 0;
                const comboBonus = this.combo > 0 ? 50 * this.combo * this.level : 0;
                this.score += (baseScore * this.level) + comboBonus;
                this.totalLines += cleared;

                // Level up
                const newLevel = Math.floor(this.totalLines / CONFIG.LINES_PER_LEVEL) + 1;
                if (newLevel > this.level) {
                    this.level = newLevel;
                    this.startGravity(); // Update tick rate
                }

                // Sound & visual feedback
                if (cleared === 4) {
                    this.sound.play('tetris');
                } else {
                    this.sound.play('clear');
                }
                this.showComboPopup(cleared);
            } else {
                this.combo = -1;
            }

            this.updateUI();
            this.spawnPiece();
            this.render();
        }

        clearLines() {
            const fullRows = [];
            for (let row = 0; row < CONFIG.ROWS; row++) {
                if (this.grid[row].every(cell => cell !== null)) {
                    fullRows.push(row);
                }
            }

            if (fullRows.length === 0) return 0;

            // Flash effect
            this.showLineClearEffect(fullRows);

            // Remove full rows and add empty ones at top
            for (const row of fullRows) {
                this.grid.splice(row, 1);
                this.grid.unshift(Array(CONFIG.COLS).fill(null));
            }

            return fullRows.length;
        }

        showLineClearEffect(rows) {
            this.lineClearOverlay.innerHTML = '';
            for (const row of rows) {
                const flash = document.createElement('div');
                flash.className = 'line-clear-flash';
                flash.style.top = (row * CONFIG.CELL_SIZE) + 'px';
                flash.style.height = CONFIG.CELL_SIZE + 'px';
                this.lineClearOverlay.appendChild(flash);
            }
            setTimeout(() => {
                this.lineClearOverlay.innerHTML = '';
            }, 500);
        }

        showComboPopup(linesCleared) {
            const name = COMBO_NAMES[linesCleared] || linesCleared + ' LINES';
            const cls = COMBO_CLASSES[linesCleared] || 'single';

            this.comboPopup.textContent = name;
            this.comboPopup.className = `combo-popup ${cls}`;

            // Force reflow
            void this.comboPopup.offsetWidth;
            this.comboPopup.classList.add('show');

            setTimeout(() => {
                this.comboPopup.className = 'combo-popup hidden';
            }, 1000);
        }

        // ─── UI Updates ─────────────────────────
        updateUI() {
            this.updateScoreDisplay();
            this.levelDisplay.textContent = this.level;
            this.linesDisplay.textContent = this.totalLines;
        }

        updateScoreDisplay() {
            this.scoreDisplay.textContent = this.score.toLocaleString();
            // Pop animation
            this.scoreDisplay.classList.remove('pop');
            void this.scoreDisplay.offsetWidth;
            this.scoreDisplay.classList.add('pop');
        }

        // ─── Rendering ─────────────────────────
        render() {
            const ctx = this.gameCtx;
            const cs = CONFIG.CELL_SIZE;

            // Clear
            ctx.clearRect(0, 0, CONFIG.COLS * cs, CONFIG.ROWS * cs);

            // Draw grid background
            this.drawGrid(ctx);

            // Draw locked blocks
            for (let row = 0; row < CONFIG.ROWS; row++) {
                for (let col = 0; col < CONFIG.COLS; col++) {
                    const cell = this.grid[row][col];
                    if (cell) {
                        this.drawBlock(ctx, col, row, cell.color, cell.glow);
                    }
                }
            }

            // Draw ghost piece
            if (this.currentPiece) {
                const ghostY = this.getGhostY();
                if (ghostY !== this.currentPiece.y) {
                    this.drawPiece(ctx, this.currentPiece.shape, this.currentPiece.x, ghostY, 'rgba(255,255,255,0.08)', null, true);
                }
            }

            // Draw current piece
            if (this.currentPiece) {
                const def = TETROMINOES[this.currentPiece.type];
                this.drawPiece(ctx, this.currentPiece.shape, this.currentPiece.x, this.currentPiece.y, def.color, def.glow);
            }
        }

        drawGrid(ctx) {
            const cs = CONFIG.CELL_SIZE;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
            ctx.lineWidth = 0.5;

            for (let x = 1; x < CONFIG.COLS; x++) {
                ctx.beginPath();
                ctx.moveTo(x * cs, 0);
                ctx.lineTo(x * cs, CONFIG.ROWS * cs);
                ctx.stroke();
            }
            for (let y = 1; y < CONFIG.ROWS; y++) {
                ctx.beginPath();
                ctx.moveTo(0, y * cs);
                ctx.lineTo(CONFIG.COLS * cs, y * cs);
                ctx.stroke();
            }
        }

        drawBlock(ctx, x, y, color, glow, isGhost = false) {
            const cs = CONFIG.CELL_SIZE;
            const px = x * cs;
            const py = y * cs;
            const inset = 1;

            if (isGhost) {
                ctx.fillStyle = color;
                ctx.fillRect(px + inset, py + inset, cs - inset * 2, cs - inset * 2);
                return;
            }

            // Block body
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(px + inset, py + inset, cs - inset * 2, cs - inset * 2, 3);
            ctx.fill();

            // Inner highlight (top-left)
            const gradient = ctx.createLinearGradient(px, py, px + cs, py + cs);
            gradient.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
            gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
            gradient.addColorStop(1, 'rgba(0, 0, 0, 0.15)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.roundRect(px + inset, py + inset, cs - inset * 2, cs - inset * 2, 3);
            ctx.fill();

            // Glow effect
            if (glow) {
                ctx.shadowColor = glow;
                ctx.shadowBlur = 8;
                ctx.fillStyle = 'rgba(0,0,0,0)';
                ctx.fillRect(px + inset, py + inset, cs - inset * 2, cs - inset * 2);
                ctx.shadowBlur = 0;
            }
        }

        drawPiece(ctx, shape, x, y, color, glow, isGhost = false) {
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        const drawY = y + row;
                        if (drawY < 0) continue;
                        this.drawBlock(ctx, x + col, drawY, color, glow, isGhost);
                    }
                }
            }
        }

        renderNextQueue() {
            for (let i = 0; i < 3; i++) {
                const { canvas, ctx } = this.nextCanvases[i];
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                if (i < this.nextQueue.length) {
                    const type = this.nextQueue[i];
                    const def = TETROMINOES[type];
                    const shape = def.shapes[0];
                    this.drawPreviewPiece(ctx, shape, def.color, def.glow, canvas.width, canvas.height);
                }
            }
        }

        renderHold() {
            this.holdCtx.clearRect(0, 0, this.holdCanvas.width, this.holdCanvas.height);
            if (this.holdPiece) {
                const def = TETROMINOES[this.holdPiece];
                const shape = def.shapes[0];
                const color = this.canHold ? def.color : 'rgba(255,255,255,0.15)';
                const glow = this.canHold ? def.glow : null;
                this.drawPreviewPiece(this.holdCtx, shape, color, glow, this.holdCanvas.width, this.holdCanvas.height);
            }
        }

        drawPreviewPiece(ctx, shape, color, glow, canvasW, canvasH) {
            const blockSize = 18;
            const pieceW = shape[0].length * blockSize;
            const pieceH = shape.length * blockSize;
            const offsetX = (canvasW - pieceW) / 2;
            const offsetY = (canvasH - pieceH) / 2;

            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        const px = offsetX + col * blockSize;
                        const py = offsetY + row * blockSize;

                        ctx.fillStyle = color;
                        ctx.beginPath();
                        ctx.roundRect(px + 1, py + 1, blockSize - 2, blockSize - 2, 2);
                        ctx.fill();

                        // Highlight
                        const grad = ctx.createLinearGradient(px, py, px + blockSize, py + blockSize);
                        grad.addColorStop(0, 'rgba(255,255,255,0.2)');
                        grad.addColorStop(1, 'rgba(0,0,0,0.1)');
                        ctx.fillStyle = grad;
                        ctx.beginPath();
                        ctx.roundRect(px + 1, py + 1, blockSize - 2, blockSize - 2, 2);
                        ctx.fill();
                    }
                }
            }
        }
    }

    // ─── Initialize ─────────────────────────────
    const game = new TetrisGame();

})();
