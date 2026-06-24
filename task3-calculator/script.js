/**
 * FlowCalc — CodSoft Task 3
 * Clean, modular JavaScript calculator
 * Features: basic arithmetic, %, +/−, DEL, history, keyboard support
 */

'use strict';

/* ──────────────────────────────────────────
   STATE
────────────────────────────────────────── */
const state = {
  current:      '',     // the number/expression being built
  operator:     '',     // pending operator
  previousVal:  '',     // value before operator
  expression:   '',     // full expression string for display
  justEvaled:   false,  // true right after = was pressed
  hasDecimal:   false,  // prevent double decimal in current number
  history:      [],     // array of { expr, result }
};

/* ──────────────────────────────────────────
   DOM REFS
────────────────────────────────────────── */
const dispHist     = document.getElementById('dispHist');
const dispExpr     = document.getElementById('dispExpr');
const dispResult   = document.getElementById('dispResult');
const btnAC        = document.getElementById('btnAC');
const histPanel    = document.getElementById('histPanel');
const histToggle   = document.getElementById('histToggle');
const histList     = document.getElementById('histList');
const histClearBtn = document.getElementById('histClearBtn');

/* ──────────────────────────────────────────
   DISPLAY UPDATER
────────────────────────────────────────── */
function updateDisplay(resultText, exprText, histText) {
  // main result
  if (resultText !== undefined) {
    dispResult.textContent = resultText;
    dispResult.classList.remove('error', 'anim');
    void dispResult.offsetWidth; // force reflow for animation restart
    dispResult.classList.add('anim');
  }
  // expression line
  if (exprText !== undefined) dispExpr.textContent = exprText;
  // history/previous line
  if (histText  !== undefined) dispHist.textContent = histText;
}

function setError(msg) {
  dispResult.textContent = msg || 'Error';
  dispResult.classList.add('error');
  dispExpr.textContent   = '';
}

/* ──────────────────────────────────────────
   AC / DEL toggle
────────────────────────────────────────── */
function syncACLabel() {
  if (state.current !== '' || state.expression !== '') {
    btnAC.textContent = 'DEL';
    btnAC.classList.add('del-mode');
  } else {
    btnAC.textContent = 'AC';
    btnAC.classList.remove('del-mode');
  }
}

/* ──────────────────────────────────────────
   OPERATOR HIGHLIGHT
────────────────────────────────────────── */
function highlightOp(opSymbol) {
  document.querySelectorAll('.btn-op').forEach(b => b.classList.remove('active-op'));
  if (opSymbol) {
    document.querySelectorAll('.btn-op').forEach(b => {
      if (b.dataset.val === opSymbol) b.classList.add('active-op');
    });
  }
}

/* ──────────────────────────────────────────
   SAFE EVAL — map display symbols → JS operators
────────────────────────────────────────── */
function safeEval(expr) {
  // replace display symbols with JS operators
  const clean = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s/g, '');

  // block dangerous chars
  if (/[^0-9+\-*/.%()e]/.test(clean)) return null;

  try {
    // Use Function constructor as eval alternative — still needs sanitization above
    // eslint-disable-next-line no-new-func
    const result = Function('"use strict"; return (' + clean + ')')();
    if (!isFinite(result)) return null;
    // Round floating point noise (e.g. 0.1+0.2 = 0.30000000000000004)
    return parseFloat(result.toPrecision(12));
  } catch {
    return null;
  }
}

/* ──────────────────────────────────────────
   FORMAT NUMBER
────────────────────────────────────────── */
function fmt(num) {
  if (num === null || num === undefined) return 'Error';
  const str = String(num);
  // If very large/small, use exponential
  if (Math.abs(num) >= 1e15 || (num !== 0 && Math.abs(num) < 1e-9)) {
    return num.toExponential(6);
  }
  // Add thousand separators to integer part only
  const parts = str.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

/* ──────────────────────────────────────────
   HISTORY
────────────────────────────────────────── */
function addToHistory(expr, result) {
  state.history.unshift({ expr, result: fmt(result) });
  if (state.history.length > 20) state.history.pop();
  renderHistory();
}

function renderHistory() {
  if (state.history.length === 0) {
    histList.innerHTML = '<p class="hist-empty">No calculations yet</p>';
    return;
  }
  histList.innerHTML = state.history.map((h, i) => `
    <div class="hist-entry" data-i="${i}">
      <div class="he-expr">${h.expr}</div>
      <div class="he-result">= ${h.result}</div>
    </div>
  `).join('');
  // click to restore
  histList.querySelectorAll('.hist-entry').forEach(el => {
    el.addEventListener('click', () => {
      const item = state.history[+el.dataset.i];
      state.current    = item.result.replace(/,/g, '');
      state.expression = '';
      state.operator   = '';
      state.previousVal = '';
      state.justEvaled  = true;
      state.hasDecimal  = item.result.includes('.');
      updateDisplay(item.result, '', item.expr);
      syncACLabel();
    });
  });
}

histClearBtn.addEventListener('click', () => {
  state.history = [];
  renderHistory();
});

histToggle.addEventListener('click', () => {
  histPanel.classList.toggle('open');
  histToggle.classList.toggle('open');
});

/* ──────────────────────────────────────────
   CORE ACTIONS
────────────────────────────────────────── */

function doNumber(digit) {
  if (state.justEvaled) {
    // Start fresh after a result
    state.current    = digit;
    state.expression = '';
    state.justEvaled = false;
    state.hasDecimal  = false;
    highlightOp('');
  } else {
    // Limit input length
    if (state.current.replace(/[,.-]/g, '').length >= 15) return;
    state.current += digit;
  }
  updateDisplay(state.current, state.expression, dispHist.textContent);
  syncACLabel();
}

function doDecimal() {
  if (state.hasDecimal) return;
  if (state.justEvaled) { state.current = '0'; state.justEvaled = false; }
  if (state.current === '' || state.current === '-') state.current += '0';
  state.current  += '.';
  state.hasDecimal = true;
  updateDisplay(state.current, state.expression, dispHist.textContent);
  syncACLabel();
}

function doOperator(op) {
  highlightOp(op);

  if (state.current === '' && state.previousVal !== '') {
    // Just replace the operator
    state.operator   = op;
    state.expression = state.previousVal + ' ' + op;
    updateDisplay(dispResult.textContent, state.expression, dispHist.textContent);
    return;
  }

  if (state.current === '' && state.expression === '') return;

  // If we have a pending op, chain it
  if (state.operator && state.current !== '') {
    const full = state.expression + ' ' + state.current;
    const res  = safeEval(full);
    if (res === null) { setError('Error'); return; }
    state.previousVal = fmt(res).replace(/,/g, '');
    state.expression  = fmt(res) + ' ' + op;
    state.current     = '';
    updateDisplay(fmt(res), state.expression, '');
  } else {
    const val = state.current !== '' ? state.current : state.previousVal;
    state.previousVal = val;
    state.expression  = val + ' ' + op;
    state.current     = '';
    updateDisplay(val, state.expression, '');
  }

  state.operator   = op;
  state.justEvaled = false;
  state.hasDecimal = false;
  syncACLabel();
}

function doEquals() {
  if (state.current === '' && state.operator === '') return;

  let fullExpr;
  if (state.operator && state.current !== '') {
    fullExpr = state.expression + ' ' + state.current;
  } else if (state.current !== '') {
    fullExpr = state.current;
  } else {
    return;
  }

  const result = safeEval(fullExpr);

  if (result === null) {
    setError('Error');
    state.current    = '';
    state.expression = '';
    state.operator   = '';
    syncACLabel();
    return;
  }

  const resultStr = fmt(result);

  // Save to history
  addToHistory(fullExpr, result);

  // Update display
  updateDisplay(resultStr, '', fullExpr + ' =');

  // Reset state, keep result as current
  state.previousVal = String(result);
  state.current     = String(result);
  state.expression  = '';
  state.operator    = '';
  state.justEvaled  = true;
  state.hasDecimal  = resultStr.includes('.');
  highlightOp('');
  syncACLabel();
}

function doPercent() {
  if (state.current === '') return;
  const val = parseFloat(state.current);
  if (isNaN(val)) return;
  const pct = val / 100;
  state.current    = String(pct);
  state.hasDecimal = true;
  updateDisplay(fmt(pct), state.expression, dispHist.textContent);
  syncACLabel();
}

function doSign() {
  if (state.current === '' || state.current === '0') return;
  state.current = state.current.startsWith('-')
    ? state.current.slice(1)
    : '-' + state.current;
  updateDisplay(state.current, state.expression, dispHist.textContent);
}

function doClear() {
  if (btnAC.textContent === 'DEL') {
    // DEL mode — remove last character
    if (state.current.length > 0) {
      const removed = state.current[state.current.length - 1];
      if (removed === '.') state.hasDecimal = false;
      state.current = state.current.slice(0, -1);
      updateDisplay(state.current || '0', state.expression, dispHist.textContent);
    }
  } else {
    // AC mode — full reset
    state.current     = '';
    state.operator    = '';
    state.previousVal = '';
    state.expression  = '';
    state.justEvaled  = false;
    state.hasDecimal  = false;
    updateDisplay('0', '', '0');
    highlightOp('');
  }
  syncACLabel();
}

/* ──────────────────────────────────────────
   BUTTON CLICK HANDLER
────────────────────────────────────────── */
document.querySelectorAll('.btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.action;
    const val    = btn.dataset.val;

    switch (action) {
      case 'num':      doNumber(val);   break;
      case 'op':       doOperator(val); break;
      case 'equals':   doEquals();      break;
      case 'decimal':  doDecimal();     break;
      case 'percent':  doPercent();     break;
      case 'sign':     doSign();        break;
      case 'clear':    doClear();       break;
    }
  });
});

/* ──────────────────────────────────────────
   KEYBOARD SUPPORT
────────────────────────────────────────── */
document.addEventListener('keydown', e => {
  // ignore if typing in an input
  if (e.target.tagName === 'INPUT') return;

  const key = e.key;

  if (key >= '0' && key <= '9') { doNumber(key); flashKey(`[data-val="${key}"]`); }
  else if (key === '+')          { doOperator('+'); }
  else if (key === '-')          { doOperator('−'); }
  else if (key === '*')          { doOperator('×'); }
  else if (key === '/')          { e.preventDefault(); doOperator('÷'); }
  else if (key === '%')          { doPercent(); }
  else if (key === '.' || key === ',') { doDecimal(); }
  else if (key === 'Enter' || key === '=') { e.preventDefault(); doEquals(); }
  else if (key === 'Backspace')  { forceDEL(); }
  else if (key === 'Escape')     { forceAC(); }
  else if (key === 'Delete')     { forceAC(); }
});

function forceDEL() {
  if (state.current.length > 0) {
    const removed = state.current[state.current.length - 1];
    if (removed === '.') state.hasDecimal = false;
    state.current = state.current.slice(0, -1);
    updateDisplay(state.current || '0', state.expression, dispHist.textContent);
    syncACLabel();
  }
}

function forceAC() {
  state.current     = '';
  state.operator    = '';
  state.previousVal = '';
  state.expression  = '';
  state.justEvaled  = false;
  state.hasDecimal  = false;
  updateDisplay('0', '', '0');
  highlightOp('');
  syncACLabel();
}

function flashKey(selector) {
  const el = document.querySelector(selector);
  if (!el) return;
  el.classList.add('flashing');
  setTimeout(() => el.classList.remove('flashing'), 140);
}

/* ──────────────────────────────────────────
   INIT
────────────────────────────────────────── */
updateDisplay('0', '', '0');
syncACLabel();
renderHistory();
