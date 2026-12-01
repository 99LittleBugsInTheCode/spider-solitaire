/**
 * 蜘蛛纸牌 · 抖音小游戏
 *
 * Copyright (c) 2026 HayesLee (李海旭)
 * Released under the MIT License. See LICENSE in the repository root.
 *
 * Third-party notice:
 *   Game logic derived from Hobbytowo/spider-solitaire-game
 *   Copyright (c) 2018 Weronika Kedziora — MIT License
 *   https://github.com/Hobbytowo/spider-solitaire-game
 */
(function(){
try {
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function makeDeck(level) {
  const suits = level === 1 ? [0] : level === 2 ? [0,1] : [0,1,2,3];
  const copies = 8 / suits.length;
  const deck = [];
  let id = 0;
  for (const s of suits) {
    for (let c = 0; c < copies; c++) {
      for (let r = 0; r < 13; r++) {
        deck.push({ id: id++, rank: r, suit: s, faceUp: false, col: -1 });
      }
    }
  }
  return shuffle(deck);
}

function createGame(level) {
  const deck = makeDeck(level);
  const cols = [];
  for (let i = 0; i < 10; i++) cols.push([]);
  let idx = 0;
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 6; k++) { const c = deck[idx++]; c.col = i; cols[i].push(c); }
  }
  for (let i = 4; i < 10; i++) {
    for (let k = 0; k < 5; k++) { const c = deck[idx++]; c.col = i; cols[i].push(c); }
  }
  for (let i = 0; i < 10; i++) cols[i][cols[i].length - 1].faceUp = true;
  const stock = deck.slice(idx);
  stock.forEach(c => c.col = -1);
  return {
    level, cols, stock,
    score: 500, moves: 0, foundation: 0,
    won: false, startTime: Date.now(), elapsed: 0
  };
}

// 一组牌是否可作为整体移动
function isSelectable(col, idx) {
  if (idx < 0 || idx >= col.length) return false;
  if (!col[idx].faceUp) return false;
  for (let k = idx; k < col.length; k++) {
    if (!col[k].faceUp) return false;
    if (k > idx && col[k - 1].rank !== col[k].rank + 1) return false;
  }
  return true;
}

// 能否把 from 列的第 idx 张开始的牌组移动到 to 列（不修改状态）
function canMove(state, from, idx, to) {
  if (from === to) return false;
  if (!isSelectable(state.cols[from], idx)) return false;
  const moving = state.cols[from].slice(idx);
  const target = state.cols[to];
  if (target.length === 0) return true;
  return target[target.length - 1].rank === moving[0].rank + 1;
}

// 执行移动，返回是否触发了收牌
function doMove(state, from, idx, to) {
  const moving = state.cols[from].slice(idx);
  state.cols[from].splice(idx);
  moving.forEach(c => c.col = to);
  state.cols[to].push(...moving);
  if (state.cols[from].length > 0 && !state.cols[from][state.cols[from].length - 1].faceUp) {
    state.cols[from][state.cols[from].length - 1].faceUp = true;
  }
  state.moves++;
  state.score = Math.max(0, state.score - 1);
  const collected = checkComplete(state, to);
  return collected;
}

// 检测并完成同花 K->A 收牌，返回收走的组数
function checkComplete(state, ci) {
  const col = state.cols[ci];
  if (col.length < 13) return 0;
  const start = col.length - 13;
  for (let i = 0; i < 13; i++) {
    const c = col[start + i];
    if (!c.faceUp || c.rank !== 12 - i || c.suit !== col[start].suit) return 0;
  }
  col.splice(start, 13);
  if (col.length > 0 && !col[col.length - 1].faceUp) col[col.length - 1].faceUp = true;
  state.foundation++;
  state.score += 100;
  if (state.foundation >= 8) state.won = true;
  return 1;
}

function deal(state) {
  if (state.stock.length < 10) return false;
  if (state.cols.some(c => c.length === 0)) return false;
  for (let i = 0; i < 10; i++) {
    const c = state.stock.pop();
    c.col = i; c.faceUp = true;
    state.cols[i].push(c);
  }
  state.moves++;
  state.score = Math.max(0, state.score - 1);
  for (let i = 0; i < 10; i++) checkComplete(state, i);
  return true;
}

function allFaceUp(state) {
  return state.cols.every(col => col.every(c => c.faceUp));
}

function autoComplete(state) {
  if (!allFaceUp(state)) return false;
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (let i = 0; i < 10; i++) {
      if (checkComplete(state, i)) progressed = true;
    }
  }
  return state.foundation >= 8;
}

function findHint(state) {
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < state.cols[i].length; j++) {
      if (!isSelectable(state.cols[i], j)) continue;
      for (let t = 0; t < 10; t++) {
        if (t === i) continue;
        if (canMove(state, i, j, t)) return { from: i, index: j, to: t };
      }
    }
  }
  return null;
}

function snapshot(state) {
  return {
    cols: state.cols.map(col => col.map(c => Object.assign({}, c))),
    stock: state.stock.map(c => Object.assign({}, c)),
    score: state.score, moves: state.moves, foundation: state.foundation
  };
}

function restore(state, snap) {
  state.cols = snap.cols;
  state.stock = snap.stock;
  state.score = snap.score;
  state.moves = snap.moves;
  state.foundation = snap.foundation;
  state.won = false;
}



// 蜘蛛纸牌 - 抖音小游戏主程序（性能优化版）
// 优化点：事件驱动渲染 + 离屏牌面缓存 + 发牌/收牌动画 + 难度选择面板 + 布局重排

const canvas = tt.createCanvas();
const ctx = canvas.getContext('2d');
const sys = tt.getSystemInfoSync();
const W = sys.windowWidth;
const H = sys.windowHeight;
const DPR = Math.min((sys.pixelRatio || 1), 2);   // 限制 DPR，降低绘制开销
canvas.width = W * DPR;
canvas.height = H * DPR;
ctx.scale(DPR, DPR);

const safeTop = (sys.safeArea && sys.safeArea.top) || 0;
const safeBottom = (sys.safeArea && H - sys.safeArea.bottom) || 0;

// ---------- 布局（重排：顶部更紧凑，牌区更大，底部更清晰） ----------
const COLS = 10;
const PER_ROW = 5;
const PAD = 6;
const GAP = 4;
const CELL_W = Math.min(74, Math.floor((W - PAD * 2 - GAP * (PER_ROW - 1)) / PER_ROW));
const CARD_H = Math.round(CELL_W * 130 / 92);
const STEP_UP = Math.max(13, Math.round(CELL_W * 0.20));
const STEP_DOWN = 5;
const CARD_R = 6;
const HEADER_H = safeTop + 46;         // 顶部信息栏压缩
const BOARD_TOP = HEADER_H + 6;
const ROW_GAP = 12;
const DOCK_H = 92 + safeBottom;
const BOARD_BOTTOM = H - DOCK_H - 6;

let state = null;
let undoStack = [];
let selected = null;
let drag = null;
let level = 1;
let toast = null;
let winShown = false;
let hints = [];
// ---------- 音效系统 ----------
let soundOn = true;
const audioPool = {};
function playSound(name) {
  if (!soundOn) return;
  try {
    if (!audioPool[name]) {
      const a = tt.createInnerAudioContext();
      a.src = 'audio/' + name + '.wav';
      a.volume = 0.5;
      audioPool[name] = a;
    }
    const a = audioPool[name];
    if (a.play) { a.stop(); a.play(); }
  } catch (e) {}
}
// ---------- 侧边栏复访能力（抖音审核强制要求，必须调用 tt.navigateToScene） ----------
// 侧边栏来源场景值：用户从侧边栏进入小游戏时，launchOptions.scene 为下列值之一
var SIDEBAR_SCENES = {
  '021036': '抖音-首页侧边栏(最近使用)',
  '101036': '抖音极速版-首页侧边栏',
  '181036': '番茄小说-首页侧边栏',
  '261036': '红果短剧-首页侧边栏'
};

// 判断本次是否从侧边栏进入
function isFromSidebar() {
  try {
    var opt = (typeof tt.getLaunchOptionsSync === 'function') ? tt.getLaunchOptionsSync() : null;
    var scene = opt && opt.scene != null ? String(opt.scene) : '';
    if (SIDEBAR_SCENES[scene]) {
      console.log('[spider] 从侧边栏进入, scene=' + scene + ' (' + SIDEBAR_SCENES[scene] + ')');
      return true;
    }
    console.log('[spider] 非侧边栏进入, scene=' + scene);
    return false;
  } catch (e) {
    return false;
  }
}

// 引导用户跳转/添加到侧边栏（审核要求必须使用 tt.navigateToScene）
function navigateToSidebar() {
  try {
    if (typeof tt.navigateToScene === 'function') {
      tt.navigateToScene({
        scene: 'sidebar',
        success: function () {
          console.log('[spider] navigateToScene success');
          showToast('已打开侧边栏');
        },
        fail: function (err) {
          console.log('[spider] navigateToScene fail: ' + JSON.stringify(err));
          showToast('可在抖音侧边栏「最近使用」找到本游戏');
          fallbackSidebarGuide();
        }
      });
    } else {
      console.log('[spider] tt.navigateToScene 不可用');
      fallbackSidebarGuide();
    }
  } catch (e) {
    console.log('[spider] navigateToScene error: ' + e);
    fallbackSidebarGuide();
  }
}

// 兜底引导文案
function fallbackSidebarGuide() {
  showToast('长按右上角「···」可添加到侧边栏');
}
let showLevelPanel = false;
let showRulesPanel = false;
let infoTab = 0;   // 0=规则 1=开源 2=声明
let dealing = null;       // 发牌动画 { cards:[{col,card,start}], t0 }
let collecting = [];      // 收牌动画粒子
let needRender = true;    // 渲染脏标记
let rafPending = false;

function requestRender() {
  needRender = true;
  if (!rafPending) {
    rafPending = true;
    var schedule = (typeof tt.requestAnimationFrame === "function") ? tt.requestAnimationFrame.bind(tt) : function(cb){ setTimeout(cb, 16); };
    schedule(function(){ rafPending = false; if (needRender) { needRender = false; render(); } });
  }
}

// ---------- 离屏牌面缓存（关键性能优化） ----------
const faceCache = {};   // key: rank + '_' + suit + '_' + CELL_W
const backCanvas = { canvas: null };

function makeFaceCanvas(c) {
  const key = c.rank + '_' + c.suit + '_' + CELL_W;
  if (faceCache[key]) return faceCache[key];
  const cv = tt.createCanvas();
  cv.width = CELL_W * DPR;
  cv.height = CARD_H * DPR;
  const g = cv.getContext('2d');
  g.scale(DPR, DPR);
  roundRectPath(g, 0, 0, CELL_W, CARD_H, CARD_R);
  g.fillStyle = '#fff'; g.fill();
  g.strokeStyle = '#ccc'; g.lineWidth = 1; g.stroke();
  const isRed = (c.suit === 1 || c.suit === 2);
  const color = isRed ? '#c62828' : '#161616';
  const rankRed = (c.rank === 0 || c.rank >= 10);
  g.fillStyle = rankRed ? '#c62828' : color;
  g.font = 'bold ' + Math.max(11, Math.round(CELL_W * 0.20)) + 'px sans-serif';
  g.textAlign = 'left';
  g.fillText(RANKS[c.rank], 4, 15);
  g.font = Math.max(10, Math.round(CELL_W * 0.18)) + 'px sans-serif';
  g.fillText(SUITS[c.suit], 4, 28);
  g.fillStyle = color;
  g.font = Math.round(CELL_W * 0.5) + 'px sans-serif';
  g.textAlign = 'center';
  g.fillText(SUITS[c.suit], CELL_W / 2, CARD_H / 2 + CELL_W * 0.18);
  faceCache[key] = cv;
  return cv;
}

function getBackCanvas() {
  if (backCanvas.canvas) return backCanvas.canvas;
  const cv = tt.createCanvas();
  cv.width = CELL_W * DPR;
  cv.height = CARD_H * DPR;
  const g = cv.getContext('2d');
  g.scale(DPR, DPR);
  roundRectPath(g, 0, 0, CELL_W, CARD_H, CARD_R);
  g.fillStyle = '#fff'; g.fill();
  g.save();
  roundRectPath(g, 2, 2, CELL_W - 4, CARD_H - 4, CARD_R - 2);
  g.clip();
  g.fillStyle = '#1b3f8a';
  g.fillRect(2, 2, CELL_W - 4, CARD_H - 4);
  g.strokeStyle = 'rgba(255,255,255,.15)';
  g.lineWidth = 2;
  for (let i = -CARD_H; i < CELL_W; i += 8) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + CARD_H, CARD_H); g.stroke();
  }
  g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 2;
  roundRectPath(g, 0, 0, CELL_W, CARD_H, CARD_R); g.stroke();
  backCanvas.canvas = cv;
  return cv;
}

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// ---------- 按钮布局（重排：主操作一行，辅助一行） ----------
let buttons = [];
function layoutButtons() {
  const dockY = H - DOCK_H;
  const row1 = dockY + 10;
  const row2 = dockY + 52;
  // 主操作：新游戏 / 撤销 / 提示 / 收牌 / 发牌
  const mainIds = ['new', 'undo', 'hint', 'auto', 'deal'];
  const mainLabels = ['🆕 新局', '↩️ 撤销', '💡 提示', '✅ 收牌', '📤 发牌'];
  const n = mainIds.length;
  const bw = Math.floor((W - 20 - (n - 1) * 6) / n);
  buttons = [];
  for (let i = 0; i < n; i++) {
    buttons.push({ id: mainIds[i], label: mainLabels[i], x: 10 + i * (bw + 6), y: row1, w: bw, h: 36, main: true });
  }
  // 辅助：难度（下拉面板触发）/ 音效 / 规则
  buttons.push({ id: 'level', label: '⚙️ ' + (level === 1 ? '1' : level === 2 ? '2' : '4') + ' 花色 ▾', x: 10, y: row2, w: 120, h: 30 });
  buttons.push({ id: 'sound', label: '🔊', x: 136, y: row2, w: 44, h: 30 });
  buttons.push({ id: 'rules', label: 'ℹ️', x: 186, y: row2, w: 44, h: 30 });
}

// ---------- 列坐标 ----------
function getRowHeights() {
  if (!state) return [CARD_H + STEP_UP, CARD_H + STEP_UP];
  const hs = [CARD_H, CARD_H];
  for (let i = 0; i < COLS; i++) {
    const col = state.cols[i];
    let h = 0;
    for (const c of col) h += c.faceUp ? STEP_UP : STEP_DOWN;
    h += CARD_H;
    const row = i < PER_ROW ? 0 : 1;
    if (h > hs[row]) hs[row] = h;
  }
  return hs;
}
function colPos(i) {
  const row = i < PER_ROW ? 0 : 1;
  const idxInRow = i % PER_ROW;
  const rowW = PER_ROW * CELL_W + (PER_ROW - 1) * GAP;
  const startX = (W - rowW) / 2;
  const x = startX + idxInRow * (CELL_W + GAP);
  const hs = getRowHeights();
  const y = row === 0 ? BOARD_TOP : BOARD_TOP + hs[0] + ROW_GAP;
  return { x, y, row };
}
function cardRect(ci, ciIdx) {
  const col = state.cols[ci];
  let y = colPos(ci).y;
  for (let k = 0; k < ciIdx; k++) y += col[k].faceUp ? STEP_UP : STEP_DOWN;
  return { x: colPos(ci).x, y, w: CELL_W, h: CARD_H };
}

// ---------- 绘制 ----------
function drawBackground() {
  // 背景只需一次，用纯色填充代替每帧渐变
  ctx.fillStyle = '#0b6e4f';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#14805c');
  g.addColorStop(1, '#074731');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawHeader() {
  ctx.fillStyle = '#e8c96a';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🕷️ 蜘蛛纸牌 🕷️', W / 2, safeTop + 17);
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  const m = Math.floor(state.elapsed / 60), sec = state.elapsed % 60;
  const t = (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  ctx.fillText('得分 ' + state.score + '  ·  步数 ' + state.moves + '  ·  ' + t + '  ·  完成 ' + state.foundation + '/8', W / 2, safeTop + 37);
}

function drawCard(c, x, y, lifted) {
  ctx.save();
  if (lifted) { ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8; }
  const cv = c.faceUp ? makeFaceCanvas(c) : getBackCanvas();
  ctx.drawImage(cv, x, y, CELL_W, CARD_H);
  ctx.restore();
}

function drawBoard() {
  if (!state) return;
  // 空列占位
  for (let i = 0; i < COLS; i++) {
    const p = colPos(i);
    if (state.cols[i].length === 0) {
      roundRectPath(ctx, p.x, p.y, CELL_W, CARD_H, CARD_R);
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // 牌（跳过拖拽中的）
  for (let i = 0; i < COLS; i++) {
    const col = state.cols[i];
    for (let k = 0; k < col.length; k++) {
      if (drag && drag.moved && drag.col === i && k >= drag.idx) continue;
      if (dealing && dealing.cards.some(d => d.col === i && d.card === col[k])) continue;
      const r = cardRect(i, k);
      if (selected && selected.col === i && k >= selected.idx) {
        roundRectPath(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, CARD_R);
        ctx.strokeStyle = '#e8c96a'; ctx.lineWidth = 2; ctx.stroke();
      }
      if (hints.some(h => h.col === i && h.idx === k)) {
        roundRectPath(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, CARD_R);
        ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2; ctx.stroke();
      }
      drawCard(col[k], r.x, r.y, false);
    }
  }
  // 拖拽中的牌
  if (drag && drag.moved) {
    const col = state.cols[drag.col];
    const dx = drag.x - drag.startX, dy = drag.y - drag.startY;
    for (let k = drag.idx; k < col.length; k++) {
      const r = cardRect(drag.col, k);
      drawCard(col[k], r.x + dx, r.y + dy, true);
    }
  }
  // 发牌动画
  if (dealing) {
    const p = Math.min(1, (Date.now() - dealing.t0) / 480);
    const ease = 1 - Math.pow(1 - p, 3);
    for (const d of dealing.cards) {
      const r0 = d.start;
      const r1 = cardRect(d.col, state.cols[d.col].indexOf(d.card));
      const x = r0.x + (r1.x - r0.x) * ease;
      const y = r0.y + (r1.y - r0.y) * ease;
      ctx.save();
      ctx.globalAlpha = 0.4 + 0.6 * p;
      drawCard(d.card, x, y, false);
      ctx.restore();
    }
    if (p >= 1) dealing = null;
  }
}

function drawDock() {
  const dockY = H - DOCK_H;
  ctx.fillStyle = 'rgba(5,52,38,.97)';
  ctx.fillRect(0, dockY, W, DOCK_H);
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath(); ctx.moveTo(0, dockY); ctx.lineTo(W, dockY); ctx.stroke();
  for (const b of buttons) {
    const dim = (b.id === 'undo' && undoStack.length === 0) || (b.id === 'auto' && !allFaceUp(state));
    // 阴影
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
    roundRectPath(ctx, b.x, b.y, b.w, b.h, 8);
    let bg;
    if (b.id === 'new' || b.id === 'deal') {
      const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      g.addColorStop(0, '#f0d98a'); g.addColorStop(1, '#c9a23c');
      bg = g;
    } else if (dim) bg = 'rgba(255,255,255,.06)';
    else {
      const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      g.addColorStop(0, 'rgba(255,255,255,.20)'); g.addColorStop(1, 'rgba(255,255,255,.08)');
      bg = g;
    }
    ctx.fillStyle = bg; ctx.fill();
    ctx.restore();
    // 边框
    roundRectPath(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.strokeStyle = (b.id === 'new' || b.id === 'deal') ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.18)';
    ctx.lineWidth = 1; ctx.stroke();
    // 顶部高光
    ctx.beginPath();
    ctx.moveTo(b.x + 8, b.y + 1.5); ctx.lineTo(b.x + b.w - 8, b.y + 1.5);
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.stroke();
    // 文字
    ctx.fillStyle = dim ? 'rgba(255,255,255,.35)' : ((b.id === 'new' || b.id === 'deal') ? '#3a2a00' : '#fff');
    ctx.font = (b.main ? '12px' : '12px') + ' sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = b.id === 'deal' ? ('📤 ' + Math.ceil(state.stock.length / 10) + '组') : b.label;
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    ctx.textBaseline = 'alphabetic';
  }
}

function drawToast() {
  if (!toast || Date.now() > toast.until) return;
  ctx.font = '14px sans-serif';
  const w = ctx.measureText(toast.text).width + 32;
  const x = (W - w) / 2;
  const y = H - DOCK_H - 44;
  roundRectPath(ctx, x, y, w, 32, 8);
  ctx.fillStyle = 'rgba(0,0,0,.82)'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(toast.text, W / 2, y + 16);
  ctx.textBaseline = 'alphabetic';
}

function drawPanels() {
  // 难度选择面板
  if (showLevelPanel) {
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, W, H);
    const pw = 240, ph = 210, px = (W - pw) / 2, py = (H - ph) / 2;
    roundRectPath(ctx, px, py, pw, ph, 14);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.fillStyle = '#0b6e4f'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('选择难度', W / 2, py + 34);
    const opts = [
      { v: 1, t: '初级 · 1 花色', y: py + 58 },
      { v: 2, t: '中级 · 2 花色', y: py + 106 },
      { v: 4, t: '高级 · 4 花色', y: py + 154 }
    ];
    for (const o of opts) {
      roundRectPath(ctx, px + 16, o.y, pw - 32, 40, 8);
      ctx.fillStyle = level === o.v ? '#0b6e4f' : '#eef4f1'; ctx.fill();
      ctx.fillStyle = level === o.v ? '#fff' : '#333';
      ctx.font = '15px sans-serif'; ctx.fillText(o.t, W / 2, o.y + 26);
    }
  }
  // 规则面板
  if (showRulesPanel) {
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, H);
    const pw = W - 32, ph = 440, px = 16, py = Math.max(safeTop + 10, (H - ph) / 2 - 8);
    roundRectPath(ctx, px, py, pw, ph, 16);
    ctx.fillStyle = '#fff'; ctx.fill();
    // 标题
    ctx.fillStyle = '#0b6e4f'; ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('ℹ️ 关于游戏', W / 2, py + 34);
    // 标签栏
    const tabs = ['规则', '开源', '声明'];
    const tabW = (pw - 32) / 3;
    for (let i = 0; i < 3; i++) {
      const tx = px + 16 + i * tabW;
      roundRectPath(ctx, tx, py + 50, tabW - 4, 34, 8);
      ctx.fillStyle = infoTab === i ? '#0b6e4f' : '#eef4f1';
      ctx.fill();
      ctx.fillStyle = infoTab === i ? '#fff' : '#555';
      ctx.font = (infoTab === i ? 'bold ' : '') + '14px sans-serif';
      ctx.fillText(tabs[i], tx + (tabW - 4) / 2, py + 72);
    }
    // 内容区
    ctx.textAlign = 'left';
    const bodyY = py + 98;
    ctx.fillStyle = '#333';
    if (infoTab === 0) {
      const lines = [
        '【目标】',
        '同花色 K→A 共13张收为一组，',
        '收满 8 组即获胜。',
        '',
        '【玩法】',
        '· 点牌选中，再点目标牌或空列移动',
        '· 也可直接拖拽牌',
        '· 只能移动翻开的、连续递减的牌',
        '· 可移到大1点的牌上或空列',
        '· 牌移空后自动翻开下面的牌',
        '· 「发牌」从牌堆发新牌（需每列有牌）',
        '· 「收牌」在全部翻开后自动完成',
        '',
        '【计分】初始500，每步-1，每组+100'
      ];
      ctx.font = '12.5px sans-serif';
      lines.forEach((l, i) => ctx.fillText(l, px + 20, bodyY + i * 17));
    } else if (infoTab === 1) {
      ctx.font = '12px sans-serif';
      const lines = [
        '【开源地址】',
        'GitHub:',
        'github.com/99LittleBugsInTheCode/',
        'spider-solitaire',
        '',
        'Gitee:',
        'gitee.com/fourelevne/',
        'spider-solitaire',
        '',
        '【源码引用】',
        '基于 Hobbytowo/spider-solitaire-game',
        '(MIT © Weronika Kędziora)',
        '游戏逻辑修改增强而来。',
        '',
        '【原项目】',
        'github.com/Hobbytowo/',
        'spider-solitaire-game'
      ];
      lines.forEach((l, i) => ctx.fillText(l, px + 20, bodyY + i * 17));
    } else {
      ctx.font = '12px sans-serif';
      const lines = [
        '【免责声明】',
        '1. 本游戏为免费开源项目，',
        '   仅供学习娱乐使用。',
        '',
        '2. 游戏逻辑引用自开源项目',
        '   Hobbytowo/spider-solitaire-game，',
        '   遵循 MIT 许可证。',
        '',
        '3. 本项目与原项目作者无商业',
        '   关联，转载请保留署名。',
        '',
        '4. 游戏内音效为程序生成的',
        '   简单音调，不含第三方素材。',
        '',
        '5. 使用本游戏产生的任何后果',
        '   由使用者自行承担。'
      ];
      lines.forEach((l, i) => ctx.fillText(l, px + 20, bodyY + i * 17));
    }
    // 添加到侧边栏按钮（审核要求）
    roundRectPath(ctx, px + 20, py + ph - 52, pw - 40, 34, 8);
    ctx.fillStyle = '#e8c96a'; ctx.fill();
    ctx.fillStyle = '#3a2a00'; ctx.textAlign = 'center'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText('⭐ 添加到侧边栏，下次秒开', W / 2, py + ph - 31);
    // 右上角关闭按钮（不遮挡正文）
    roundRectPath(ctx, px + pw - 38, py + 10, 28, 28, 8);
    ctx.fillStyle = 'rgba(11,110,79,.12)'; ctx.fill();
    ctx.fillStyle = '#0b6e4f'; ctx.textAlign = 'center'; ctx.font = 'bold 18px sans-serif';
    ctx.fillText('×', px + pw - 24, py + 29);
  }
}

function drawWin() {
  if (!winShown) return;
  ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 0, W, H);
  roundRectPath(ctx, W * 0.1, H * 0.3, W * 0.8, 180, 14);
  ctx.fillStyle = '#fff'; ctx.fill();
  ctx.fillStyle = '#0b6e4f'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('恭喜获胜！', W / 2, H * 0.3 + 44);
  ctx.fillStyle = '#333'; ctx.font = '14px sans-serif';
  ctx.fillText('得分 ' + state.score + ' · 步数 ' + state.moves, W / 2, H * 0.3 + 84);
  roundRectPath(ctx, W / 2 - 60, H * 0.3 + 116, 120, 40, 8);
  ctx.fillStyle = '#0b6e4f'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif';
  ctx.fillText('再来一局', W / 2, H * 0.3 + 142);
  // 添加到侧边栏按钮（审核要求）
  roundRectPath(ctx, W / 2 - 80, H * 0.3 + 196, 160, 32, 8);
  ctx.fillStyle = '#e8c96a'; ctx.fill();
  ctx.fillStyle = '#3a2a00'; ctx.font = '13px sans-serif';
  ctx.fillText('⭐ 添加到侧边栏', W / 2, H * 0.3 + 217);
}

function render() {
  drawBackground();
  if (!state) return;
  drawHeader();
  drawBoard();
  drawDock();
  drawToast();
  drawPanels();
  drawWin();
}

// ---------- 交互逻辑 ----------
function showToast(text) { toast = { text, until: Date.now() + 1600 }; }
function pushUndo() { undoStack.push(snapshot(state)); if (undoStack.length > 100) undoStack.shift(); }

function newGame() {
  state = createGame(level);
  undoStack = []; selected = null; drag = null; winShown = false;
  hints = []; dealing = null; collecting = [];
  showToast('新游戏 · ' + (level === 1 ? '1' : level === 2 ? '2' : '4') + ' 花色');
  console.log('[spider] newGame level=' + level + ' stock=' + state.stock.length);
  playSound('tap');
  requestRender();
}
function doUndo() {
  playSound('tap');
  if (!undoStack.length) { showToast('没有可撤销的操作'); return; }
  restore(state, undoStack.pop()); selected = null; winShown = false; requestRender();
}
function doDeal() {
  if (state.won || dealing) return;
  playSound('deal');
  if (state.stock.length < 10) { showToast('没有可发的牌了'); return; }
  if (state.cols.some(c => c.length === 0)) { showToast('发牌前每列都必须有牌'); return; }
  pushUndo();
  const stockRect = { x: W - 50, y: H - DOCK_H - 40 };
  const cards = [];
  for (let i = 0; i < 10; i++) {
    const c = state.stock.pop();
    c.col = i; c.faceUp = true;
    state.cols[i].push(c);
    cards.push({ card: c, col: i, start: { x: stockRect.x, y: stockRect.y } });
  }
  state.moves++;
  state.score = Math.max(0, state.score - 1);
  dealing = { cards, t0: Date.now() };
  // 动画结束后再判定收牌/胜利
  setTimeout(() => {
    playSound('flip');
    for (let i = 0; i < 10; i++) checkComplete(state, i);
    if (state.won) winShown = true;
    requestRender();
  }, 520);
  selected = null;
  requestRender();
}
function doAuto() {
  if (!allFaceUp(state)) { showToast('还有背面朝下的牌，无法自动收牌'); return; }
  pushUndo();
  const won = autoComplete(state);
  if (won) winShown = true;
  else showToast('已自动收走可完成的牌组');
  requestRender();
}
function doHint() {
  playSound('tap');
  const h = findHint(state);
  if (!h) { showToast('没有可走的棋步，试试发牌'); return; }
  hints = [
    { col: h.from, idx: h.index, until: Date.now() + 2000 },
    { col: h.to, idx: state.cols[h.to].length - 1, until: Date.now() + 2000 }
  ];
  requestRender();
  setTimeout(requestRender, 2100);
}
function doMoveAction(from, idx, to) {
  if (!canMove(state, from, idx, to)) return false;
  pushUndo();
  playSound('move');
  const collected = doMove(state, from, idx, to);
  selected = null;
  if (state.won) { winShown = true; playSound('win'); }
  else if (collected) { playSound('collect'); showToast('收走一组！+100 分'); }
  requestRender();
  return true;
}

function hitCard(x, y) {
  if (!state) return null;
  for (let i = 0; i < COLS; i++) {
    const col = state.cols[i];
    for (let k = col.length - 1; k >= 0; k--) {
      const r = cardRect(i, k);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { col: i, idx: k };
    }
  }
  return null;
}
function hitColumn(x, y) {
  if (!state) return -1;
  for (let i = 0; i < COLS; i++) {
    const p = colPos(i);
    const h = getRowHeights()[p.row];
    if (x >= p.x - GAP / 2 && x <= p.x + CELL_W + GAP / 2 && y >= p.y && y <= p.y + h) return i;
  }
  return -1;
}
function hitButton(x, y) {
  return buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}
function hitLevelOption(x, y) {
  const pw = 240, ph = 210, px = (W - pw) / 2, py = (H - ph) / 2;
  const opts = [{v:1,y:py+58},{v:2,y:py+106},{v:4,y:py+154}];
  for (const o of opts) if (x >= px+16 && x <= px+pw-16 && y >= o.y && y <= o.y+40) return o.v;
  return null;
}

function onButton(id) {
  console.log("[spider] button:" + id + " score:" + (state?state.score:"-") + " stock:" + (state?state.stock.length:"-"));
  if (id === 'level') { showLevelPanel = true; requestRender(); }
  else if (id === 'new') newGame();
  else if (id === 'undo') doUndo();
  else if (id === 'hint') doHint();
  else if (id === 'auto') doAuto();
  else if (id === 'deal') doDeal();
  else if (id === 'sound') { soundOn = !soundOn; buttons.forEach(b => { if (b.id === 'sound') b.label = soundOn ? '🔊' : '🔇'; }); showToast(soundOn ? '音效已开启' : '音效已关闭'); if (soundOn) playSound('tap'); requestRender(); }
  else if (id === 'rules') { showRulesPanel = true; requestRender(); }
}

tt.onTouchStart((e) => {
  const t = e.touches[0];
  const x = t.clientX, y = t.clientY;

  // 面板优先处理
  if (showLevelPanel) {
    const lv = hitLevelOption(x, y);
    if (lv) { level = lv; showLevelPanel = false; newGame(); return; }
    // 点面板外关闭
    const pw = 240, ph = 210, px = (W - pw) / 2, py = (H - ph) / 2;
    if (x < px || x > px + pw || y < py || y > py + ph) showLevelPanel = false;
    requestRender(); return;
  }
  if (showRulesPanel) {
    const pw = W - 32, ph = 440, px = 16, py = Math.max(safeTop + 10, (H - ph) / 2 - 8);
    // 标签栏
    const tabW = (pw - 32) / 3;
    for (let i = 0; i < 3; i++) {
      const tx = px + 16 + i * tabW;
      if (x >= tx && x <= tx + tabW - 4 && y >= py + 50 && y <= py + 84) {
        infoTab = i; requestRender(); return;
      }
    }
    // 添加到侧边栏按钮
    if (x >= px+20 && x <= px+pw-20 && y >= py+ph-52 && y <= py+ph-18) {
      navigateToSidebar(); requestRender(); return;
    }
    // 关闭按钮 / 面板外
    if ((x >= px+pw-38 && x <= px+pw-10 && y >= py+10 && y <= py+38) ||
        x < px || x > px+pw || y < py || y > py+ph) {
      showRulesPanel = false; requestRender();
    }
    return;
  }
  if (winShown) {
    if (x > W / 2 - 60 && x < W / 2 + 60 && y > H * 0.3 + 116 && y < H * 0.3 + 156) newGame();
    if (x > W / 2 - 80 && x < W / 2 + 80 && y > H * 0.3 + 196 && y < H * 0.3 + 228) navigateToSidebar();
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
  if (!drag.moved && Math.abs(drag.x - drag.startX) + Math.abs(drag.y - drag.startY) > 6) drag.moved = true;
  requestRender();   // 仅在拖拽时请求渲染（按需，不每帧全量）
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
    requestRender();
  } else {
    const c = state.cols[d.col][d.idx];
    if (!c.faceUp) { showToast('这张牌还未翻开'); requestRender(); return; }
    if (selected) {
      if (selected.col === d.col && selected.idx === d.idx) selected = null;
      else if (!doMoveAction(selected.col, selected.idx, d.col)) selected = { col: d.col, idx: d.idx };
    } else if (isSelectable(state.cols[d.col], d.idx)) selected = { col: d.col, idx: d.idx };
    else showToast('这组牌不能移动');
    requestRender();
  }
});

// 调试接口
globalThis.__spiderDebug = {
  getState: function(){ return state ? { score: state.score, moves: state.moves, foundation: state.foundation,
    stock: state.stock.length, level: state.level, won: state.won,
    cols: state.cols.map(function(c){return {count:c.length, faceUp:c.filter(function(x){return x.faceUp;}).length};}) } : null; },
  newGame: function(l){ if(l){level=l;} newGame(); },
  deal: doDeal,
  navigateToSidebar: navigateToSidebar,
  isFromSidebar: isFromSidebar,
  layout: function(){ return {W:W,H:H,CELL_W:CELL_W,CARD_H:CARD_H,STEP_UP:STEP_UP,DOCK_H:DOCK_H}; }
};
console.log('[spider] game booted W=' + W + ' H=' + H + ' card=' + CELL_W);

layoutButtons();
newGame();
// 启动时记录来源场景，并预留侧边栏复访入口
var fromSidebar = isFromSidebar();
if (fromSidebar) {
  setTimeout(function () { showToast('欢迎从侧边栏回来 👋'); }, 800);
  // 老用户来源标记，可用于发放复访奖励
  try { tt.setStorageSync('last_from_sidebar', Date.now()); } catch (e) {}
}
// 监听小游戏切回前台（如从侧边栏返回），刷新来源场景
try {
  if (typeof tt.onShow === 'function') {
    tt.onShow(function (res) {
      var scene = res && res.scene != null ? String(res.scene) : '';
      if (SIDEBAR_SCENES[scene]) {
        console.log('[spider] onShow 从侧边栏返回, scene=' + scene);
        showToast('欢迎回来 👋');
      }
    });
  }
} catch (e) {}

// 轻量定时器：只更新计时（每秒），发牌动画由 rAF 驱动
setInterval(() => {
  if (state && !state.won && !dealing) {
    state.elapsed = Math.floor((Date.now() - state.startTime) / 1000);
    requestRender();
  }
}, 1000);
// 动画期间持续请求渲染
setInterval(() => { if (dealing || collecting.length) requestRender(); }, 16);
render();

} catch (e) {
  console.error('[spider] boot error: ' + (e && e.stack ? e.stack : e));
}
})();
