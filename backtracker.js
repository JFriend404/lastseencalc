// ── State ──────────────────────────────────────────────────────────────────────
let lastResult     = '';
let btCalcTime     = null; // when Calculate was pressed
const MAX_HISTORY  = 5;
let btHistory      = [];
try { btHistory = JSON.parse(localStorage.getItem(STORAGE_KEYS.btHistory) || '[]'); } catch(e) {}

// ── Format how long since Calculate was pressed ────────────────────────────────
function formatSinceCalc(ms) {
    const totalSecs = Math.floor(ms / 1000);
    const d = Math.floor(totalSecs / 86400);
    const h = Math.floor((totalSecs % 86400) / 3600);
    const m = Math.floor((totalSecs % 3600) / 60);
    const s = totalSecs % 60;

    if (totalSecs < 10) return 'Just now';
    const parts = [];
    if (d > 0) parts.push(`${d} day${d > 1 ? 's' : ''}`);
    if (h > 0) parts.push(`${h} hour${h > 1 ? 's' : ''}`);
    if (m > 0) parts.push(`${m} minute${m > 1 ? 's' : ''}`);
    if (parts.length === 0) parts.push(`${s} second${s !== 1 ? 's' : ''}`);
    return parts.join(' ') + ' ago';
}

// ── Live update (called by tick() every second) ────────────────────────────────
function updateBacktrackerDuration() {
    if (!btCalcTime) return;
    const el = document.getElementById('bt-last-calc');
    if (!el) return;
    el.textContent = 'Last calculated: ' + formatSinceCalc(Date.now() - btCalcTime);
}

// ── Calculate ──────────────────────────────────────────────────────────────────
function calcBacktrack() {
    const h    = clampInput(DOM.btH, 0, 9999);
    const m    = clampInput(DOM.btM, 0, 59);
    const s    = clampInput(DOM.btS, 0, 59);
    const note = document.getElementById('bt-note').value.trim();
    const totalMs = (h * 3600 + m * 60 + s) * 1000;

    if (totalMs === 0) {
        DOM.btResult.innerHTML = '<span class="placeholder">Enter a non-zero duration to calculate.</span>';
        btCalcTime = null;
        return;
    }

    const now      = new Date();
    const target   = new Date(now - totalMs);
    const daysDiff = Math.floor((now - target) / 86400000);

    const timeStr  = formatTime(target);
    const dateStr  = formatDate(target);

    const calcAtStr = now.toLocaleTimeString(LOCALE, {
        hour: '2-digit', minute: '2-digit', hour12: true
    });

    const dateLine = daysDiff === 0
        ? `${dateStr} — calculated at ${calcAtStr}`
        : daysDiff === 1
            ? `Yesterday (${dateStr}) — calculated at ${calcAtStr}`
            : `${dateStr} — calculated at ${calcAtStr}`;

    // Record when Calculate was pressed
    btCalcTime = Date.now();

    lastResult = note
        ? `${note} — ${timeStr} — ${dateLine}`
        : `${timeStr} — ${dateLine}`;

    DOM.btResult.innerHTML = `
        ${note ? `<div class="result-note">${escapeHtml(note)}</div>` : ''}
        <div class="result-label">That time was:</div>
        <span class="result-time">${timeStr}</span>
        <span class="result-sub">${escapeHtml(dateLine)}</span>
        <div class="bt-last-calc" id="bt-last-calc">Last calculated: Just now</div>
        <br>
        <button class="btn-copy" id="copy-btn">
            <i class="ti ti-copy" aria-hidden="true"></i> Copy result
        </button>
        <button class="btn-reset" id="reset-btn">
            <i class="ti ti-refresh" aria-hidden="true"></i> Reset
        </button>
    `;
    document.getElementById('copy-btn').addEventListener('click', copyResult);
    document.getElementById('reset-btn').addEventListener('click', resetBacktracker);
    saveHistory({ note, timeStr, dateStr, dateLine, calcAtStr });
}

function copyResult() {
    navigator.clipboard.writeText(lastResult)
        .then(() => showToast('Copied to clipboard'))
        .catch(() => showToast('Copy failed — try manually'));
}

function resetBacktracker() {
    btCalcTime = null;
    DOM.btH.value = '';
    DOM.btM.value = '';
    DOM.btS.value = '';
    document.getElementById('bt-note').value = '';
    DOM.btResult.innerHTML = '<span class="placeholder">Enter a duration above and press Calculate.</span>';
    DOM.btH.focus();
}

// ── History ────────────────────────────────────────────────────────────────────
function saveHistory(entry) {
    btHistory = btHistory.filter(h =>
        h.timeStr !== entry.timeStr || h.dateStr !== entry.dateStr
    );
    btHistory.unshift(entry);
    if (btHistory.length > MAX_HISTORY) btHistory = btHistory.slice(0, MAX_HISTORY);
    try { localStorage.setItem(STORAGE_KEYS.btHistory, JSON.stringify(btHistory)); } catch(e) {}
    renderHistory();
}

function clearHistory() {
    btHistory = [];
    localStorage.removeItem(STORAGE_KEYS.btHistory);
    renderHistory();
    showToast('History cleared.');
}

function renderHistory() {
    if (!btHistory.length) { DOM.btHistory.innerHTML = ''; return; }
    DOM.btHistory.innerHTML = `
        <div class="history-wrap">
            <div class="history-header">
                Recent calculations
                <button class="history-clear-btn" id="history-clear-btn">Clear</button>
            </div>
            ${btHistory.map((h, i) => `
                <div class="history-item" data-index="${i}">
                    ${h.note ? `<div class="history-note">${escapeHtml(h.note)}</div>` : ''}
                    <div class="history-row">
                        <span class="history-time">${escapeHtml(h.timeStr)}</span>
                        <span class="history-meta">${escapeHtml(h.calcAtStr || '')}</span>
                    </div>
                    <div class="history-dateline">${escapeHtml(h.dateLine || h.dateStr)}</div>
                </div>`).join('')}
        </div>`;

    document.getElementById('history-clear-btn')
        .addEventListener('click', clearHistory);

    DOM.btHistory.querySelectorAll('.history-item').forEach(item => {
        item.addEventListener('click', () => {
            const entry = btHistory[parseInt(item.dataset.index)];
            if (!entry) return;
            lastResult = entry.note
                ? `${entry.note} — ${entry.timeStr} — ${entry.dateLine || entry.dateStr}`
                : `${entry.timeStr} — ${entry.dateLine || entry.dateStr}`;
            DOM.btResult.innerHTML = `
                ${entry.note ? `<div class="result-note">${escapeHtml(entry.note)}</div>` : ''}
                <div class="result-label">That time was:</div>
                <span class="result-time">${escapeHtml(entry.timeStr)}</span>
                <span class="result-sub">${escapeHtml(entry.dateLine || entry.dateStr)}</span>
                <br>
                <button class="btn-copy" id="copy-btn">
                    <i class="ti ti-copy" aria-hidden="true"></i> Copy result
                </button>
                <button class="btn-reset" id="reset-btn">
                    <i class="ti ti-refresh" aria-hidden="true"></i> Reset
                </button>`;
            document.getElementById('copy-btn').addEventListener('click', copyResult);
            document.getElementById('reset-btn').addEventListener('click', resetBacktracker);
        });
    });
}

// ── Init ───────────────────────────────────────────────────────────────────────
renderHistory();