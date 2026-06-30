// ── Locale constant ────────────────────────────────────────────────────────────
const LOCALE = 'en-US';

// ── Storage keys ───────────────────────────────────────────────────────────────
const STORAGE_KEYS = {
    events:    'lsc_events',
    btHistory: 'lsc_bt_history',
};

// ── DOM Cache ──────────────────────────────────────────────────────────────────
const DOM = {
    btClock:   document.getElementById('bt-clock'),
    btResult:  document.getElementById('bt-result'),
    btHistory: document.getElementById('bt-history'),
    btH:       document.getElementById('bt-h'),
    btM:       document.getElementById('bt-m'),
    btS:       document.getElementById('bt-s'),
    taClock:   document.getElementById('ta-clock'),
    taH:       document.getElementById('ta-h'),
    cdName:    document.getElementById('cd-name'),
    cdDate:    document.getElementById('cd-date'),
    cdList:    document.getElementById('cd-list'),
    toast:     document.getElementById('toast'),
};

// ── Formatting ─────────────────────────────────────────────────────────────────
function formatTime(d) {
    return d.toLocaleTimeString(LOCALE, {
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    });
}

function formatDate(d) {
    return d.toLocaleDateString(LOCALE, {
        weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'
    });
}

function formatCountdown(ms) {
    const d = Math.floor(ms / 86400000);
    const h = Math.floor((ms % 86400000) / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${d}d ${String(h).padStart(2,'0')}h ${String(m).padStart(2,'0')}m ${String(s).padStart(2,'0')}s`;
}

function getRelativeLabel(diff) {
    const totalMins = Math.floor(diff / 60000);
    if (totalMins < 1)  return 'In less than a minute';
    if (totalMins < 60) return `In ${totalMins} minute${totalMins > 1 ? 's' : ''}`;
    const hrs = Math.floor(totalMins / 60);
    if (hrs < 24)       return `In ${hrs} hour${hrs > 1 ? 's' : ''}`;
    const days = Math.floor(hrs / 24);
    if (days === 1)     return 'Tomorrow';
    if (days < 7)       return `In ${days} days`;
    return null;
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function clampInput(el, min, max) {
    let val = parseInt(el.value);
    if (isNaN(val)) val = 0;
    val = Math.min(Math.max(val, min), max);
    if (el.value !== '' || val !== 0) el.value = val;
    return val;
}

function setDefaultDate() {
    const now = new Date();
    const local = new Date(now - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
    DOM.cdDate.value = local;
}

// ── Toast ──────────────────────────────────────────────────────────────────────
let toastTimer = null;
let undoCallback = null;

function showToast(msg, withUndo = false, onUndo = null) {
    undoCallback = withUndo ? onUndo : null;
    DOM.toast.innerHTML = withUndo
        ? `${escapeHtml(msg)} <button class="toast-undo" id="undo-btn">Undo</button>`
        : escapeHtml(msg);
    if (withUndo) {
        document.getElementById('undo-btn').addEventListener('click', triggerUndo);
    }
    DOM.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        DOM.toast.classList.remove('show');
        undoCallback = null;
    }, withUndo ? 4000 : 2200);
}

function triggerUndo() {
    if (typeof undoCallback === 'function') { undoCallback(); undoCallback = null; }
    DOM.toast.classList.remove('show');
}