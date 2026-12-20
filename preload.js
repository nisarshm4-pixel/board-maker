const { ipcRenderer } = require('electron');
window.__electronPrint = true;   // page uses this to wait for real print result

// ---------- SHELF label safety check ----------
// Bulk print: always ask when SHELF is selected.
// Single print: ask when SHELF is selected and quantity is MORE than this number.
const SHELF_QTY_LIMIT = 3;
let bypassNext = false;

// Set when a Print-button click has already passed the SHELF check, so the
// window.print() call that follows is not checked a second time.
let printApproved = false;
let approvedTimer = null;
function markApproved() {
  printApproved = true;
  clearTimeout(approvedTimer);
  approvedTimer = setTimeout(function () { printApproved = false; }, 2000);
}

function activeProfile() {
  const b = document.querySelector('#profileToggle button.active');
  return b ? b.getAttribute('data-profile') : 'normal';
}

function focusCode() {
  const c = document.getElementById('fCode');
  if (c) c.focus();
}

// Remember which element had focus BEFORE the print button was clicked,
// so Cancel can put everything back exactly as it was.
let lastFocus = null;
document.addEventListener('focusin', function (e) {
  const t = e.target;
  if (!t || !t.closest) return;
  if (t.closest('#bulkPrintBtn, #printBtn, #shelfAsk')) return;
  lastFocus = t;
}, true);

// Only text fields get focus back. If the last focus was a button (for example
// the label-type toggle), scanner keys would land on it, so use the code field.
const TEXT_FIELD = 'input:not([type=button]):not([type=submit]):not([type=checkbox])' +
                   ':not([type=radio]):not([type=file]), textarea';
function restoreState() {
  const el = lastFocus;
  if (el && el.isConnected && el.matches && el.matches(TEXT_FIELD)) {
    el.focus();
  } else {
    focusCode();
  }
}

// ---------- Real (silent) printing ----------
function realPrint() {
  const btn = document.querySelector('#profileToggle button.active');
  const profile = btn ? btn.getAttribute('data-profile') : 'normal';
  const cs = getComputedStyle(document.documentElement);
  const w = parseFloat(cs.getPropertyValue('--label-w')) || 2;
  const h = parseFloat(cs.getPropertyValue('--label-h')) || 1;

  ipcRenderer.invoke('silent-print', { profile, w, h })
    .then(function (result) {
      // Treat an explicit failure result from the main process as an error
      if (result === false ||
          (result && (result.success === false || result.ok === false))) {
        throw new Error((result && (result.error || result.reason)) || 'Printer did not accept the job');
      }
      window.dispatchEvent(new Event('afterprint'));
    })
    .catch(function (err) {
      // Do NOT fire afterprint: the page must not think the labels were printed
      window.dispatchEvent(new Event('printfailed'));
      window.alert('PRINT FAILED - labels were not printed.\n\n' +
                   ((err && err.message) ? err.message : 'Check the printer and try again.'));
      restoreState();
    });
}

// Replace the browser print. Prints that did not come from a checked click
// (Enter key, scanner, shortcut) get the SHELF check here.
window.print = function () {
  const approved = printApproved;
  printApproved = false;

  if (approved || activeProfile() !== 'shelf') { realPrint(); return; }

  const code = ((document.getElementById('fCode') || {}).value || '').trim();
  const n = Number(((document.getElementById('qty') || {}).value || '').trim());
  let msg;
  if (code) {                                   // looks like a single print
    if (!(n > SHELF_QTY_LIMIT)) { realPrint(); return; }
    msg = 'You are printing ' + n + ' SHELF labels (more than ' + SHELF_QTY_LIMIT + ').\n\n' +
          'Cancel, or continue with SHELF?';
  } else {                                      // no code: looks like a bulk print
    msg = 'You are about to print the list as SHELF labels. ' +
          'Bulk printing is normally done with BARCODE labels.\n\n' +
          'Cancel, or continue with SHELF?';
  }
  askShelf(msg, realPrint);
};

// Give keyboard focus back after alert/confirm boxes
const _alert = window.alert.bind(window);
window.alert = function (m) {
  _alert(m);
  ipcRenderer.send('refocus');
};
const _confirm = window.confirm.bind(window);
window.confirm = function (m) {
  const r = _confirm(m);
  ipcRenderer.send('refocus');
  return r;
};

let closeCurrent = null;

function askShelf(message, onContinue) {
  if (closeCurrent) closeCurrent();          // never keep two boxes open

  const ov = document.createElement('div');
  ov.id = 'shelfAsk';
  ov.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;' +
    'background:rgba(0,0,0,.55);z-index:2147483647;display:flex;' +
    'align-items:center;justify-content:center;';

  const box = document.createElement('div');
  box.style.cssText = 'background:#fff;color:#111;max-width:420px;width:88%;' +
    'padding:22px;border-radius:12px;font:16px/1.4 Arial,sans-serif;' +
    'box-shadow:0 10px 40px rgba(0,0,0,.4);';

  const title = document.createElement('div');
  title.textContent = 'SHELF label is selected';
  title.style.cssText = 'font-size:20px;font-weight:700;margin-bottom:10px;';

  const msg = document.createElement('div');
  msg.textContent = message;
  msg.style.cssText = 'margin-bottom:18px;white-space:pre-line;';

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:10px;';

  function mk(text, bg) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.style.cssText = 'flex:1;padding:14px 8px;font-size:16px;font-weight:700;' +
      'border:0;border-radius:8px;color:#fff;cursor:pointer;background:' + bg + ';';
    return b;
  }

  function onKey(e) {
    if (!ov.isConnected) {                    // box already gone: stop listening
      document.removeEventListener('keydown', onKey, true);
      return;
    }
    e.stopImmediatePropagation();             // keep scanner keys away from the page
    if (e.key === 'Escape') { e.preventDefault(); cancel(); return; }
    if (e.key === 'Tab') {                    // stay inside the box
      e.preventDefault();
      (document.activeElement === cancelBtn ? goBtn : cancelBtn).focus();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') return;   // let the focused button act
    e.preventDefault();                       // ignore every other key
  }
  function close() {
    document.removeEventListener('keydown', onKey, true);
    ov.remove();
    closeCurrent = null;
  }
  // Cancel: nothing was printed or changed, so just close the box
  // and return focus to where it was before Print was clicked.
  function cancel() {
    close();
    restoreState();
  }
  closeCurrent = close;

  const cancelBtn = mk('Cancel', '#444');
  const goBtn = mk('Continue with SHELF', '#d9822b');
  cancelBtn.addEventListener('click', cancel);
  goBtn.addEventListener('click', function () { close(); restoreState(); onContinue(); });

  row.appendChild(cancelBtn);
  row.appendChild(goBtn);
  box.appendChild(title);
  box.appendChild(msg);
  box.appendChild(row);
  ov.appendChild(box);
  document.body.appendChild(ov);
  document.addEventListener('keydown', onKey, true);
  cancelBtn.focus();                         // safe default
}

document.addEventListener('click', function (e) {
  try {
    const t = e.target;
    if (!t || !t.closest) return;
    const bulk = t.closest('#bulkPrintBtn');
    const single = t.closest('#printBtn');
    const btn = bulk || single;
    if (!btn) return;
    if (bypassNext) { markApproved(); return; }          // user already chose "Continue"
    if (activeProfile() !== 'shelf') { markApproved(); return; }

    let msg;
    if (bulk) {
      msg = 'You are about to print the list as SHELF labels. ' +
            'Bulk printing is normally done with BARCODE labels.\n\n' +
            'Cancel, or continue with SHELF?';
    } else {
      const code = ((document.getElementById('fCode') || {}).value || '').trim();
      const n = Number(((document.getElementById('qty') || {}).value || '').trim());
      if (!code) return;                     // the page shows its own message
      if (!(n > SHELF_QTY_LIMIT)) { markApproved(); return; }   // up to the limit: print normally
      msg = 'You are printing ' + n + ' SHELF labels (more than ' + SHELF_QTY_LIMIT + ').\n\n' +
            'Cancel, or continue with SHELF?';
    }

    e.preventDefault();
    e.stopImmediatePropagation();
    askShelf(msg, function () {
      bypassNext = true;
      try { btn.click(); } finally { bypassNext = false; }
    });
  } catch (err) { /* never block printing because of this check */ }
}, true);
