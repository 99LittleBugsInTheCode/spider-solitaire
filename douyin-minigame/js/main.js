// 蜘蛛纸牌 - 抖音小游戏主程序（Canvas 渲染 + 触摸交互）
const { SUITS, RANKS, createGame, isSelectable, canMove, doMove, deal, allFaceUp, autoComplete, findHint, snapshot, restore } = require('./logic.js');

const canvas = tt.createCanvas();
const ctx = canvas.getContext('2d');
const sys = tt.getSystemInfoSync();
const W = sys.windowWidth;
const H = sys.windowHeight;
const DPR = sys.pixelRatio || 1;
canvas.width = W * DPR;
canvas.height = H * DPR;
ctx.scale(DPR, DPR);

// 安全区
const safeTop = (sys.safeArea && sys.safeArea.top) || 0;
const safeBottom = (sys.safeArea && H - sys.safeArea.bottom) || 0;

// 布局常量
const COLS = 10;
const PER_ROW = 5;           // 手机两行布局
const ROWS = 2;
const PAD = 6;
const GAP = 3;
const CELL_W = Math.min(72, Math.floor((W - PAD * 2 - GAP * (PER_ROW - 1)) / PER_ROW));
const CARD_H = Math.round(CELL_W * 130 / 92);
const STEP_UP = Math.max(12, Math.round(CELL_W * 0.19));
const STEP_DOWN = 5;
const CARD_R = 6;

// 顶部信息 / 控制栏 / 底部按钮区
const HEADER_H = safeTop + 54;
const BOARD_TOP = HEADER_H + 8;
const ROW_GAP = 16;
const DOCK_H = 96 + safeBottom;
const BOARD_BOTTOM = H - DOCK_H - 8;

let state = null;
let undoStack = [];
let selected = null;      // { col, idx }
let drag = null;          // { col, idx, x, y, startX, startY, moved }
let level = 1;
let toast = null;         // { text, until }
let winShown = false;
let hints = [];           // 高亮提示 { col, idx, until }
let particles = [];       // 收牌动画粒子

// 按钮定义（每次布局时重算）
let buttons = [];
function layoutButtons() {
  const dockY = H - DOCK_H;
  const row1 = dockY + 8;
  const row2 = dockY + 50;
  const bw = Math.floor((W - 20 - 5 * 6) / 6);
  const labels = ['难度', '新游戏', '撤销', '提示', '自动', '发牌'];
  const ids = ['level', 'new', 'undo', 'hint', 'auto', 'deal'];
  buttons = [];
  for (let i = 0; i < 6; i++) {
    buttons.push({ id: ids[i], label: labels[i], x: 10 + i * (bw + 6), y: row1, w: bw, h: 34 });
  }
  // 第二行：音效、规则、以及难度提示
  buttons.push({ id: 'sound', label: '🔊', x: 10, y: row2, w: 40, h: 30 });
  buttons.push({ id: 'rules', label: '?', x: 58, y: row2, w: 40, h: 30 });
}

// 列坐标（两行）
function colPos(i) {
  const row = i < PER_ROW ? 0 : 1;
  const idxInRow = i % PER_ROW;
  const rowW = PER_ROW * CELL_W + (PER_ROW - 1) * GAP;
  const startX = (W - rowW) / 2;
  const x = startX + idxInRow * (CELL_W + GAP);
  const rowHeights = getRowHeights();
  const y = row === 0 ? BOARD_TOP : BOARD_TOP + rowHeights[0] + ROW_GAP;
  return { x, y, row };
}

function getRowHeights() {
  if (!state) return [CARD_H + STEP_UP, CARD_H + STEP_UP];
  const hs = [0, 0];
  for (let i = 0; i < COLS; i++) {
    const col = state.cols[i];
    let h = 0;
    for (const c of col) h += c.faceUp ? STEP_UP : STEP_DOWN;
    h += CARD_H;
    const row = i < PER_ROW ? 0 : 1;
    if (h > hs[row]) hs[row] = h;
  }
  return [Math.max(hs[0], CARD_H), Math.max(hs[1], CARD_H)];
}

// 卡牌矩形
function cardRect(ci, ci_index) {
  const col = state.cols[ci];
  let y = colPos(ci).y;
  for (let k = 0; k < ci_index; k++) y += col[k].faceUp ? STEP_UP : STEP_DOWN;
  return { x: colPos(ci).x, y, w: CELL_W, h: CARD_H };
}

// ---------- 绘制 ----------
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#14805c');
  g.addColorStop(0.5, '#0b6e4f');
  g.addColorStop(1, '#074731');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawHeader() {
  ctx.fillStyle = '#e8c96a';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('蜘蛛纸牌', W / 2, safeTop + 20);
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  const m = Math.floor(state.elapsed / 60), s = state.elapsed % 60;
  const t = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  ctx.fillText('得分 ' + state.score + '   步数 ' + state.moves + '   时间 ' + t + '   完成 ' + state.foundation + '/8', W / 2, safeTop + 40);
}

function drawCard(c, x, y, w, h, lifted) {
  ctx.save();
  if (lifted) {
    ctx.shadowColor = 'rgba(0,0,0,.5)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 8;
  }
  if (c.faceUp) {
    // 牌面
    roundRect(x, y, w, h, CARD_R);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#ccc';
    ctx.lineWidth = 1;
    ctx.stroke();
    const isRed = (c.suit === 1 || c.suit === 2);
    const color = isRed ? '#c62828' : '#161616';
    const rankRed = (c.rank === 0 || c.rank >= 10);
    ctx.fillStyle = rankRed ? '#c62828' : color;
    ctx.font = 'bold ' + Math.max(10, Math.round(w * 0.19)) + 'px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(RANKS[c.rank], x + 4, y + 14);
    ctx.font = Math.max(9, Math.round(w * 0.17)) + 'px sans-serif';
    ctx.fillText(SUITS[c.suit], x + 4, y + 26);
    // 中央大花色
    ctx.fillStyle = color;
    ctx.font = Math.round(w * 0.5) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(SUITS[c.suit], x + w / 2, y + h / 2 + w * 0.18);
  } else {
    // 牌背
    roundRect(x, y, w, h, CARD_R);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.save();
    roundRect(x + 2, y + 2, w - 4, h - 4, CARD_R - 2);
    ctx.clip();
    ctx.fillStyle = '#1b3f8a';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.strokeStyle = 'rgba(255,255,255,.15)';
    ctx.lineWidth = 2;
    for (let i = -h; i < w; i += 8) {
      ctx.beginPath();
      ctx.moveTo(x + i, y);
      ctx.lineTo(x + i + h, y + h);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    roundRect(x, y, w, h, CARD_R);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBoard() {
  if (!state) return;
  // 空列占位
  for (let i = 0; i < COLS; i++) {
    const p = colPos(i);
    if (state.cols[i].length === 0) {
      roundRect(p.x, p.y, CELL_W, CARD_H, CARD_R);
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // 牌（跳过正在拖拽的）
  for (let i = 0; i < COLS; i++) {
    const col = state.cols[i];
    for (let k = 0; k < col.length; k++) {
      if (drag && drag.moved && drag.col === i && k >= drag.idx) continue;
      const r = cardRect(i, k);
      const c = col[k];
      // 选中高亮
      if (selected && selected.col === i && k >= selected.idx) {
        ctx.strokeStyle = '#e8c96a';
        ctx.lineWidth = 2;
        roundRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, CARD_R);
        ctx.stroke();
      }
      // 提示高亮
      if (hints.some(h => h.col === i && h.idx === k)) {
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 2;
        roundRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, CARD_R);
        ctx.stroke();
      }
      drawCard(c, r.x, r.y, r.w, r.h, false);
    }
  }
  // 拖拽中的牌（跟随手指）
  if (drag && drag.moved) {
    const col = state.cols[drag.col];
    const dx = drag.x - drag.startX;
    const dy = drag.y - drag.startY;
    for (let k = drag.idx; k < col.length; k++) {
      const r = cardRect(drag.col, k);
      drawCard(col[k], r.x + dx, r.y + dy, r.w, r.h, true);
    }
  }
}

function drawDock() {
  const dockY = H - DOCK_H;
  ctx.fillStyle = 'rgba(5,52,38,.96)';
  ctx.fillRect(0, dockY, W, DOCK_H);
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath();
  ctx.moveTo(0, dockY); ctx.lineTo(W, dockY);
  ctx.stroke();
  for (const b of buttons) {
    roundRect(b.x, b.y, b.w, b.h, 6);
    let bg = 'rgba(255,255,255,.12)';
    if (b.id === 'new' || b.id === 'deal') bg = '#c9a23c';
    if (b.id === 'undo' && undoStack.length === 0) bg = 'rgba(255,255,255,.05)';
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.fillStyle = (b.id === 'new' || b.id === 'deal') ? '#3a2a00' : '#fff';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = b.id === 'deal' ? ('发牌(' + Math.ceil(state.stock.length / 10) + ')') : b.label;
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2);
    ctx.textBaseline = 'alphabetic';
  }
}

function drawToast() {
  if (!toast || Date.now() > toast.until) return;
  ctx.font = '14px sans-serif';
  const w = ctx.measureText(toast.text).width + 32;
  const x = (W - w) / 2;
  const y = H - DOCK_H - 46;
  roundRect(x, y, w, 32, 8);
  ctx.fillStyle = 'rgba(0,0,0,.8)';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(toast.text, W / 2, y + 16);
  ctx.textBaseline = 'alphabetic';
}

function drawWin() {
  if (!winShown) return;
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillRect(0, 0, W, H);
  roundRect(W * 0.1, H * 0.3, W * 0.8, 180, 14);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.fillStyle = '#0b6e4f';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('恭喜获胜！', W / 2, H * 0.3 + 44);
  ctx.fillStyle = '#333';
  ctx.font = '14px sans-serif';
  ctx.fillText('得分 ' + state.score + ' · 步数 ' + state.moves, W / 2, H * 0.3 + 84);
  ctx.fillStyle = '#0b6e4f';
  roundRect(W / 2 - 60, H * 0.3 + 116, 120, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.fillText('再来一局', W / 2, H * 0.3 + 142);
}

function render() {
  drawBackground();
  if (!state) return;
  drawHeader();
  drawBoard();
  drawDock();
  drawToast();
  drawWin();
}

// ---------- 交互 ----------
function showToast(text) { toast = { text, until: Date.now() + 1600 }; }

function pushUndo() {
  undoStack.push(snapshot(state));
  if (undoStack.length > 100) undoStack.shift();
}

function newGame() {
  state = createGame(level);
  undoStack = [];
  selected = null;
  drag = null;
  winShown = false;
  hints = [];
  showToast('新游戏已开始');
}

function doUndo() {
  if (!undoStack.length) { showToast('没有可撤销的操作'); return; }
  restore(state, undoStack.pop());
  selected = null;
  winShown = false;
}

function doDeal() {
  if (state.won) return;
  if (state.stock.length < 10) { showToast('没有可发的牌了'); return; }
  pushUndo();
  if (!deal(state)) { undoStack.pop(); showToast('发牌前每列都必须有牌'); return; }
  if (state.won) winShown = true;
  selected = null;
}

function doAuto() {
  if (!allFaceUp(state)) { showToast('还有背面朝下的牌'); return; }
  pushUndo();
  const won = autoComplete(state);
  if (won) winShown = true;
  else showToast('已自动收走可完成的牌组');
}

function doHint() {
  const h = findHint(state);
  if (!h) { showToast('没有可走的棋步，试试发牌'); return; }
  hints = [
    { col: h.from, idx: h.index, until: Date.now() + 2000 },
    { col: h.to, idx: state.cols[h.to].length - 1, until: Date.now() + 2000 }
  ];
}

function doMoveAction(from, idx, to) {
  if (!canMove(state, from, idx, to)) return false;
  pushUndo();
  const collected = doMove(state, from, idx, to);
  selected = null;
  if (state.won) winShown = true;
  else if (collected) showToast('收走一组！+100 分');
  return true;
}

// 找到触摸点所在的牌
function hitCard(x, y) {
  if (!state) return null;
  for (let i = 0; i < COLS; i++) {
    const col = state.cols[i];
    for (let k = col.length - 1; k >= 0; k--) {
      const r = cardRect(i, k);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return { col: i, idx: k };
      }
    }
  }
  return null;
}

// 找到触摸点所在的列（含空白区域）
function hitColumn(x, y) {
  if (!state) return -1;
  for (let i = 0; i < COLS; i++) {
    const p = colPos(i);
    const h = getRowHeights()[p.row];
    if (x >= p.x - GAP / 2 && x <= p.x + CELL_W + GAP / 2 && y >= p.y && y <= p.y + h) {
      return i;
    }
  }
  // 底部第二行的空白可能超出，再按行范围判断一次
  return -1;
}

function hitButton(x, y) {
  return buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}

function onButton(id) {
  if (id === 'level') {
    level = level === 1 ? 2 : level === 2 ? 4 : 1;
    showToast('难度切换为 ' + (level === 1 ? '1' : level === 2 ? '2' : '4') + ' 花色，点击新游戏生效');
  } else if (id === 'new') newGame();
  else if (id === 'undo') doUndo();
  else if (id === 'hint') doHint();
  else if (id === 'auto') doAuto();
  else if (id === 'deal') doDeal();
  else if (id === 'sound') showToast('音效暂未接入');
  else if (id === 'rules') showToast('目标：同花 K→A 收满 8 组');
}

tt.onTouchStart((e) => {
  const t = e.touches[0];
  const x = t.clientX, y = t.clientY;
  if (winShown) {
    // 再来一局按钮区域
    if (x > W / 2 - 60 && x < W / 2 + 60 && y > H * 0.3 + 116 && y < H * 0.3 + 156) newGame();
    return;
  }
  const b = hitButton(x, y);
  if (b) { onButton(b.id); return; }
  const hit = hitCard(x, y);
  if (hit) {
    const c = state.cols[hit.col][hit.idx];
    if (c.faceUp && isSelectable(state.cols[hit.col], hit.idx)) {
      drag = { col: hit.col, idx: hit.idx, x, y, startX: x, startY: y, moved: false };
    }
  }
});

tt.onTouchMove((e) => {
  if (!drag) return;
  const t = e.touches[0];
  drag.x = t.clientX;
  drag.y = t.clientY;
  if (Math.abs(drag.x - drag.startX) + Math.abs(drag.y - drag.startY) > 6) drag.moved = true;
});

tt.onTouchEnd(() => {
  if (!drag) return;
  const d = drag;
  drag = null;
  if (d.moved) {
    const to = hitColumn(d.x, d.y);
    if (to >= 0 && to !== d.col) {
      if (!doMoveAction(d.col, d.idx, to)) showToast('不能放到这里');
    }
  } else {
    // 点击选牌/放牌
    const c = state.cols[d.col][d.idx];
    if (!c.faceUp) { showToast('这张牌还未翻开'); return; }
    if (selected) {
      if (selected.col === d.col && selected.idx === d.idx) {
        selected = null;
      } else if (doMoveAction(selected.col, selected.idx, d.col)) {
        // moved
      } else {
        selected = { col: d.col, idx: d.idx };
      }
    } else {
      if (isSelectable(state.cols[d.col], d.idx)) selected = { col: d.col, idx: d.idx };
      else showToast('这组牌不能移动');
    }
  }
});

// 暴露调试/自动化接口，供抖音开发者工具状态探针使用
globalThis.__spiderDebug = {
  getState: function(){ return state ? { score: state.score, moves: state.moves, foundation: state.foundation,
    stock: state.stock.length, level: state.level, won: state.won,
    cols: state.cols.map(function(c){return {count:c.length, faceUp:c.filter(function(x){return x.faceUp;}).length};}) } : null; },
  newGame: function(l){ if(l){level=l;} newGame(); },
  deal: deal,
  layout: function(){ return {W:W,H:H,CELL_W:CELL_W,CARD_H:CARD_H,STEP_UP:STEP_UP,PAD:PAD,GAP:GAP,HEADER_H:HEADER_H,DOCK_H:DOCK_H}; }
};
console.log("[spider] game booted, layout W="+W+" H="+H+" card="+CELL_W);

// 定时器：更新计时 + 清理过期提示 + 渲染
layoutButtons();
newGame();
setInterval(() => {
  if (state && !state.won) state.elapsed = Math.floor((Date.now() - state.startTime) / 1000);
  hints = hints.filter(h => Date.now() < h.until);
  render();
}, 100);
render();
