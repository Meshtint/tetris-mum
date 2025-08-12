
// Vanilla JS Chinese Tetris for iPad (touch-friendly)
// Inspired by our React version; no build required.

(() => {
  const COLS = 10;
  const ROWS = 20;
  const CELL = 28; // canvas logical cell size; canvas is scaled via CSS
  const INIT_SPEED_MS = 800;
  const SPEED_STEP = 60;
  const CLEAR_TO_LEVEL = 10;
  const PERIODIC_MSG_MS = 120000; // every 2 minutes

  const encouragements = [
    "妈妈，你真棒！",
    "太厉害了，继续加油！",
    "妈妈，你的手速像年轻人一样！",
    "哇，太精彩了！",
    "保持专注，妈妈！",
    "干得好，妈妈！",
    "棒极了，继续保持！",
    "慢慢来，不着急～",
    "休息一下眼睛也可以哦",
    "妈妈，节奏很好！"
  ];

  const SHAPES = [
    { color: "#00BCD4", shape: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] }, // I
    { color: "#3F51B5", shape: [[1,0,0],[1,1,1],[0,0,0]] },               // J
    { color: "#FF9800", shape: [[0,0,1],[1,1,1],[0,0,0]] },               // L
    { color: "#FFC107", shape: [[1,1],[1,1]] },                           // O
    { color: "#4CAF50", shape: [[0,1,1],[1,1,0],[0,0,0]] },               // S
    { color: "#9C27B0", shape: [[0,1,0],[1,1,1],[0,0,0]] },               // T
    { color: "#F44336", shape: [[1,1,0],[0,1,1],[0,0,0]] },               // Z
  ];

  // DOM
  const canvas = document.getElementById('board');
  const nextCanvas = document.getElementById('next');
  const ctx = canvas.getContext('2d');
  const nctx = nextCanvas.getContext('2d');
  const elScore = document.getElementById('score');
  const elLines = document.getElementById('lines');
  const elLevel = document.getElementById('level');
  const elMsg = document.getElementById('msg');
  const btnLeft = document.getElementById('left');
  const btnRight = document.getElementById('right');
  const btnRotate = document.getElementById('rotate');
  const btnDown = document.getElementById('down');
  const btnPause = document.getElementById('pause');
  const btnReset = document.getElementById('reset');

  // State
  let board, current, next, pos, score, lines, level, paused, gameOver;
  let loopId = null;
  let periodicId = null;
  let lastLevel = 1;

  function reset() {
    board = createEmptyBoard(COLS, ROWS);
    current = randomPiece();
    next = randomPiece();
    pos = { x: 3, y: 0 };
    score = 0; lines = 0; level = 1; lastLevel = 1;
    paused = false; gameOver = false;
    setMsg("");
    updateStats();
    draw();
    startLoop();
    startPeriodic();
  }

  function startLoop() {
    stopLoop();
    if (paused || gameOver) return;
    const speed = Math.max(120, INIT_SPEED_MS - (level - 1) * SPEED_STEP);
    loopId = setInterval(tick, speed);
  }
  function stopLoop() { if (loopId) { clearInterval(loopId); loopId = null; } }

  function startPeriodic() {
    stopPeriodic();
    periodicId = setInterval(() => {
      if (!paused && !gameOver) showEncouragement();
    }, PERIODIC_MSG_MS);
  }
  function stopPeriodic() { if (periodicId) { clearInterval(periodicId); periodicId = null; } }

  function setMsg(text) {
    elMsg.textContent = text || "";
  }
  function showEncouragement(text) {
    const msg = text || encouragements[Math.floor(Math.random() * encouragements.length)];
    setMsg(msg);
    clearTimeout(showEncouragement._t);
    showEncouragement._t = setTimeout(() => setMsg(""), 2000);
  }

  function updateStats() {
    elScore.textContent = String(score);
    elLines.textContent = String(lines);
    elLevel.textContent = String(level);
  }

  function tick() {
    const nextPos = { x: pos.x, y: pos.y + 1 };
    if (canPlace(board, current.shape, nextPos)) { pos = nextPos; draw(); return; }

    // lock
    board = merge(board, current, pos);
    const res = clearLines(board);
    board = res.newBoard;
    if (res.cleared > 0) {
      score += scoreFor(res.cleared, level);
      const total = lines + res.cleared;
      const newLvl = Math.floor(total / CLEAR_TO_LEVEL) + 1;
      lines = total; level = newLvl;
      if (newLvl !== lastLevel) {
        showEncouragement("妈妈，升级啦！速度稍微快一点～");
        lastLevel = newLvl;
        // restart loop with new speed
        startLoop();
      }
      if (res.cleared >= 2 || Math.random() < 0.3) showEncouragement();
      updateStats();
    }

    // spawn
    const spawnPos = { x: 3, y: 0 };
    if (!canPlace(board, next.shape, spawnPos)) {
      gameOver = true;
      stopLoop(); stopPeriodic();
      showEncouragement("妈妈，已经很棒了！再来一局？");
      draw();
      return;
    }
    current = next; next = randomPiece(); pos = spawnPos;
    draw();
  }

  function hardDrop() {
    if (gameOver || paused) return;
    let y = pos.y;
    while (canPlace(board, current.shape, { x: pos.x, y: y + 1 })) y++;
    const finalPos = { x: pos.x, y };
    board = merge(board, current, finalPos);
    const res = clearLines(board);
    board = res.newBoard;
    if (res.cleared > 0) {
      score += scoreFor(res.cleared, level);
      const total = lines + res.cleared;
      const newLvl = Math.floor(total / CLEAR_TO_LEVEL) + 1;
      lines = total; level = newLvl;
      if (newLvl !== lastLevel) {
        showEncouragement("妈妈，升级啦！速度稍微快一点～");
        lastLevel = newLvl;
        startLoop();
      }
      if (res.cleared >= 2 || Math.random() < 0.3) showEncouragement();
      updateStats();
    }
    const spawnPos = { x: 3, y: 0 };
    if (!canPlace(board, next.shape, spawnPos)) {
      gameOver = true; stopLoop(); stopPeriodic();
      showEncouragement("妈妈，已经很棒了！再来一局？");
      draw(); return;
    }
    current = next; next = randomPiece(); pos = spawnPos;
    draw();
  }

  // Controls
  btnLeft.addEventListener('click', () => { if (!paused && !gameOver && tryMove(-1, 0, current.shape)) { pos.x -= 1; draw(); } });
  btnRight.addEventListener('click', () => { if (!paused && !gameOver && tryMove( 1, 0, current.shape)) { pos.x += 1; draw(); } });
  btnRotate.addEventListener('click', () => rotate());
  btnDown.addEventListener('click', () => { if (!paused && !gameOver) { if (tryMove(0,1,current.shape)) { pos.y += 1; draw(); } else { tick(); } } });
  btnPause.addEventListener('click', () => { paused = !paused; btnPause.textContent = paused ? "继续" : "暂停"; startLoop(); });
  btnReset.addEventListener('click', reset);

  // keyboard
  window.addEventListener('keydown', (e) => {
    if (gameOver) return;
    if (e.key === 'p' || e.key === 'P') { paused = !paused; btnPause.textContent = paused ? "继续" : "暂停"; startLoop(); return; }
    if (paused) return;
    if (['ArrowLeft','ArrowRight','ArrowDown','ArrowUp',' '].includes(e.key)) e.preventDefault();
    if (e.key === 'ArrowLeft') { if (tryMove(-1,0,current.shape)) { pos.x -= 1; draw(); } }
    if (e.key === 'ArrowRight') { if (tryMove(1,0,current.shape)) { pos.x += 1; draw(); } }
    if (e.key === 'ArrowDown') { if (tryMove(0,1,current.shape)) { pos.y += 1; draw(); } else { tick(); } }
    if (e.key === 'ArrowUp') rotate();
    if (e.key === ' ') hardDrop();
  }, { passive: false });

  // Core helpers
  function randomPiece() {
    const base = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    return { color: base.color, shape: base.shape.map(r => [...r]) };
  }
  function createEmptyBoard(cols, rows) {
    return Array.from({ length: rows }, () => Array(cols).fill(null));
  }
  function canPlace(board, shape, pos) {
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (!shape[y][x]) continue;
        const bx = pos.x + x;
        const by = pos.y + y;
        if (bx < 0 || bx >= board[0].length || by >= board.length) return false;
        if (by >= 0 && board[by][bx]) return false;
      }
    }
    return true;
  }
  function tryMove(dx, dy, shape) {
    return canPlace(board, shape, { x: pos.x + dx, y: pos.y + dy });
  }
  function merge(board, piece, pos) {
    const newBoard = board.map(r => [...r]);
    const shape = piece.shape, color = piece.color;
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (!shape[y][x]) continue;
        const bx = pos.x + x;
        const by = pos.y + y;
        if (by >= 0) newBoard[by][bx] = color;
      }
    }
    return newBoard;
  }
  function clearLines(board) {
    let cleared = 0;
    const newBoard = [];
    for (let y = 0; y < board.length; y++) {
      if (board[y].every(c => !!c)) cleared++; else newBoard.push([...board[y]]);
    }
    while (newBoard.length < board.length) newBoard.unshift(Array(board[0].length).fill(null));
    return { newBoard, cleared };
  }
  function scoreFor(cleared, level) {
    const base = [0, 100, 300, 500, 800][cleared] || 0;
    return base * level;
  }
  function rotateMatrix(m) {
    const N = m.length;
    const res = Array.from({ length: N }, () => Array(N).fill(0));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) res[x][N-1-y] = m[y][x];
    return res;
  }

  function rotate() {
    if (paused || gameOver) return;
    const rotated = rotateMatrix(current.shape);
    if (tryMove(0,0,rotated)) { current.shape = rotated; draw(); return; }
    if (tryMove(-1,0,rotated)) { pos.x -= 1; current.shape = rotated; draw(); return; }
    if (tryMove(1,0,rotated)) { pos.x += 1; current.shape = rotated; draw(); return; }
  }

  // Drawing
  function draw() {
    drawBoard(ctx, canvas.width, canvas.height, board, current, pos, CELL);
    drawNext(nctx, next, CELL);
  }

  function drawBoard(ctx, w, h, board, current, pos, CELL) {
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle = "#f8fafc"; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle = "#e2e8f0";
    for (let x = 0; x <= board[0].length; x++) {
      ctx.beginPath(); ctx.moveTo(x*CELL, 0); ctx.lineTo(x*CELL, h); ctx.stroke();
    }
    for (let y = 0; y <= board.length; y++) {
      ctx.beginPath(); ctx.moveTo(0, y*CELL); ctx.lineTo(w, y*CELL); ctx.stroke();
    }
    for (let y = 0; y < board.length; y++) {
      for (let x = 0; x < board[y].length; x++) {
        if (board[y][x]) drawCell(ctx, x, y, board[y][x], CELL);
      }
    }
    for (let y = 0; y < current.shape.length; y++) {
      for (let x = 0; x < current.shape[y].length; x++) {
        if (!current.shape[y][x]) continue;
        const cx = pos.x + x, cy = pos.y + y;
        if (cy >= 0) drawCell(ctx, cx, cy, current.color, CELL);
      }
    }
  }

  function drawCell(ctx, gx, gy, color, CELL) {
    const x = gx * CELL, y = gy * CELL;
    ctx.fillStyle = typeof color === 'string' ? color : "#94a3b8";
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    ctx.strokeStyle = "rgba(0,0,0,0.08)";
    ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(x + 2, y + 2, CELL - 4, (CELL - 4) / 3);
  }

  function drawNext(ctx, piece, CELL) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle = "#f8fafc"; ctx.fillRect(0,0,w,h);
    const shape = piece.shape;
    const size = shape.length;
    const offsetX = Math.floor((6 - size) / 2);
    const offsetY = Math.floor((6 - size) / 2);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (shape[y][x]) drawCell(ctx, x + offsetX, y + offsetY, piece.color, CELL);
      }
    }
  }

  // Init
  reset();
})();
