// 蜘蛛纸牌核心逻辑（与 HTML 版一致）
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

module.exports = { SUITS, RANKS, shuffle, makeDeck, createGame, isSelectable, canMove, doMove, checkComplete, deal, allFaceUp, autoComplete, findHint, snapshot, restore };
