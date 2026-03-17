const config = {
  type: Phaser.AUTO,
  width: 450,
  height: 600,
  backgroundColor: '#111',
  scene: { preload, create, update }
};

new Phaser.Game(config);

const gridSize = 30;
const cols = 10;
const rows = 20;
const boardWidth = cols * gridSize;

let board = [];
let current;
let cursors;
let lastMove = 0;
let score = 0;
let gameOver = false;
let nextShape, nextColor;
let sounds = {};
let isClearing = false;

// for mobile swipe controls
let touchStartX = 0;
let touchStartY = 0;
let touchEndX = 0;
let touchEndY = 0;

const SHAPES = [
  [[1,1,1,1]],
  [[1,1],[1,1]],
  [[0,1,0],[1,1,1]],
  [[1,0,0],[1,1,1]],
  [[0,0,1],[1,1,1]],
  [[1,1,0],[0,1,1]],
  [[0,1,1],[1,1,0]]
];

const COLORS = [
  0x00f0f0, 0xf0f000, 0xa000f0,
  0xf0a000, 0x0000f0, 0x00f000, 0xf00000
];

function preload() {
  this.load.audio('rotate', 'rotate.wav');
  this.load.audio('clear', 'clear.mp3');
  this.load.audio('gameover', 'gameover.wav');
}

function create() {
  cursors = this.input.keyboard.createCursorKeys();

  sounds.rotate = this.sound.add('rotate');
  sounds.clear = this.sound.add('clear');
  sounds.gameover = this.sound.add('gameover');

  this.input.on('pointerdown', (pointer) => {
    touchStartX = pointer.x;
    touchStartY = pointer.y;
    });

    this.input.on('pointerup', (pointer) => {
        touchEndX = pointer.x;
        touchEndY = pointer.y;

        handleSwipe();
    });

  for (let y = 0; y < rows; y++) {
    board[y] = Array(cols).fill(0);
  }

  spawn();
}

function handleSwipe() {
  const dx = touchEndX - touchStartX;
  const dy = touchEndY - touchStartY;

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  const threshold = 20;

  // TAP → ROTATE
  if (absX < threshold && absY < threshold) {
    rotate();
    return;
  }

  if (absX > absY) {
    // 👉 SWIPE HORIZONTAL
    if (dx > 0) {
      move(1);
    } else {
      move(-1);
    }
  } else {
    // 👇 SWIPE VERTICAL
    if (dy > 0) {

      // 🔥 HARD DROP (kalau swipe jauh)
      if (dy > 100) {
        while (!collide(current.x, current.y + 1, current.shape)) {
          current.y++;
        }

        // langsung lock piece
        merge();

        const cleared = clearLines();
        if (!cleared) {
          spawn();
        }

      } else {
        // soft drop biasa
        moveDown();
      }
    }
  }
}

function update(time) {
  if (gameOver || isClearing) return;

  if (time > lastMove) {
    moveDown();
    lastMove = time + 500;
  }

  if (Phaser.Input.Keyboard.JustDown(cursors.left)) move(-1);
  if (Phaser.Input.Keyboard.JustDown(cursors.right)) move(1);
  if (Phaser.Input.Keyboard.JustDown(cursors.up)) rotate();
  if (Phaser.Input.Keyboard.JustDown(cursors.down)) moveDown();

  draw.call(this);
}

function playSound(name) {
  if (sounds[name]) sounds[name].play();
}

function spawn() {
  if (!nextShape) generateNext();

  current = {
    x: 3,
    y: 0,
    shape: clone(nextShape),
    color: nextColor
  };

  generateNext();

  if (collide(current.x, current.y, current.shape)) {
    gameOver = true;
    playSound("gameover");
    alert("Game Over! Score: " + score);
  }
}

function generateNext() {
  const i = Phaser.Math.Between(0, SHAPES.length - 1);
  nextShape = SHAPES[i];
  nextColor = COLORS[i];
}

function clone(shape) {
  return shape.map(r => [...r]);
}

function move(dir) {
  if (!collide(current.x + dir, current.y, current.shape)) {
    current.x += dir;
  }
}

function moveDown() {
  if (!collide(current.x, current.y + 1, current.shape)) {
    current.y++;
  } else {
    merge();

    const cleared = clearLines();

    if (!cleared) {
        spawn();
    }
  }
}

function rotate() {
  const rotated = current.shape[0].map((_, i) =>
    current.shape.map(row => row[i]).reverse()
  );

  if (!collide(current.x, current.y, rotated)) {
    current.shape = rotated;
    playSound("rotate");
  }
}

function collide(x, y, shape) {
  for (let dy = 0; dy < shape.length; dy++) {
    for (let dx = 0; dx < shape[dy].length; dx++) {
      if (!shape[dy][dx]) continue;

      let nx = x + dx;
      let ny = y + dy;

      if (nx < 0 || nx >= cols || ny >= rows) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function merge() {
  current.shape.forEach((row, dy) => {
    row.forEach((val, dx) => {
      if (val) {
        board[current.y + dy][current.x + dx] = current.color;
      }
    });
  });
}

function clearLines() {
  let lines = [];

  for (let y = rows - 1; y >= 0; y--) {
    if (board[y].every(cell => cell)) {
      lines.push(y);
    }
  }

  if (!lines.length) return false;

  isClearing = true;
  playSound("clear");

  // kasih efek putih
  lines.forEach(y => {
    for (let x = 0; x < cols; x++) {
      board[y][x] = 0xffffff;
    }
  });

  setTimeout(() => {
    // remove lines pakai filter
    board = board.filter((row, index) => !lines.includes(index));

    // tambah row baru
    while (board.length < rows) {
        board.unshift(Array(cols).fill(0));
    }

    score += lines.length * 10;

    isClearing = false;

    spawn();
    }, 120);

  return true;
}

function draw() {
  this.children.removeAll();

  // background
  this.add.rectangle(0, 0, config.width, config.height, 0x0a0a0a).setOrigin(0);

  // board
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      drawCell.call(this, x, y, board[y][x]);
    }
  }

  // ghost
  const ghostY = getGhostY();
  drawShape.call(this, current.shape, current.x, ghostY, current.color, 0.2);

  // current
  drawShape.call(this, current.shape, current.x, current.y, current.color);

  // header UI
  this.add.rectangle(0, 0, boardWidth, 40, 0x111111).setOrigin(0);

  this.add.text(10, 10, "TETRIS", {
    font: "bold 16px Arial",
    fill: "#00ffcc"
  });

  this.add.text(200, 10, "Score: " + score, {
    fill: "#ffffff"
  });

  // ===== NEXT PANEL =====
  const previewX = boardWidth + 40;
  const previewY = 100;
  const previewSize = 20;

  // title
  this.add.text(previewX, 50, "NEXT", { fill: "#fff" });

  // box
  this.add.rectangle(previewX - 10, previewY - 10, 100, 100, 0x111111)
    .setOrigin(0)
    .setStrokeStyle(2, 0x333333);

  // center shape
  const shapeWidth = nextShape[0].length;
  const shapeHeight = nextShape.length;

  const offsetX = previewX + (80 - shapeWidth * previewSize) / 2;
  const offsetY = previewY + (80 - shapeHeight * previewSize) / 2;

  nextShape.forEach((row, y) => {
    row.forEach((val, x) => {
      if (val) {
        this.add.rectangle(
          offsetX + x * previewSize,
          offsetY + y * previewSize,
          previewSize - 2,
          previewSize - 2,
          nextColor
        ).setOrigin(0);
      }
    });
  });
}

function drawShape(shape, offsetX, offsetY, color, alpha = 1, size = gridSize) {
  shape.forEach((row, dy) => {
    row.forEach((val, dx) => {
      if (val) {
        drawCell.call(this, offsetX + dx, offsetY + dy, color, alpha, size);
      }
    });
  });
}

function drawCell(x, y, color, alpha = 1, size = gridSize) {
  if (!color) {
    this.add.rectangle(
      x * size,
      y * size,
      size - 2,
      size - 2,
      0x1a1a1a
    ).setOrigin(0);
    return;
  }

  this.add.rectangle(
    x * size,
    y * size,
    size - 2,
    size - 2,
    color,
    alpha
  ).setOrigin(0);
}

function getGhostY() {
  let y = current.y;
  while (!collide(current.x, y + 1, current.shape)) y++;
  return y;
}