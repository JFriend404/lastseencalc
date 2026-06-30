// ── State ──────────────────────────────────────────────────────────────────────
let taTracking   = false;
let taHours24    = null;
let taMinutes    = null;
let taLastCopied = '';
let taCurrentNote = '';

const MAX_TA_HISTORY = 5;
let taHistory = [];
try { taHistory = JSON.parse(localStorage.getItem('lsc_ta_history') || '[]'); } catch(e) {}

// ── Fill inputs with current time AND start tracking immediately ──────────────
function useCurrentTime() {
    const now = new Date();
    let hours12 = now.getHours() % 12;
    if (hours12 === 0) hours12 = 12;
    const minutes = now.getMinutes();
    const ampm = now.getHours() >= 12 ? 'PM' : 'AM';

    document.getElementById('ta-h').value    = hours12;
    document.getElementById('ta-m').value    = minutes;
    document.getElementById('ta-ampm').value = ampm;

    calcTimeAgo();
    showToast('Tracking from current time');
}

// ── Calculate ──────────────────────────────────────────────────────────────────
function calcTimeAgo() {
    const hVal = parseInt(document.getElementById('ta-h').value);
    const mVal = parseInt(document.getElementById('ta-m').value) || 0;
    const ampm = document.getElementById('ta-ampm').value;
    const note = document.getElementById('ta-note').value.trim();

    if (isNaN(hVal) || hVal < 1 || hVal > 12) {
        showToast('Enter a valid hour between 1 and 12.');
        return;
    }
    if (mVal < 0 || mVal > 59) {
        showToast('Enter valid minutes between 0 and 59.');
        return;
    }

    let hours24 = hVal % 12;
    if (ampm === 'PM') hours24 += 12;

    taHours24     = hours24;
    taMinutes     = mVal;
    taTracking    = true;
    taCurrentNote = note;

    // Show note in result box
    const noteEl = document.getElementById('ta-result-note');
    if (note) {
        noteEl.textContent    = note;
        noteEl.style.display  = 'block';
    } else {
        noteEl.style.display  = 'none';
    }

    document.getElementById('ta-result').style.display   = 'block';
    document.getElementById('ta-stop-btn').style.display = 'flex';
    document.getElementById('ta-copy-btn').style.display = 'inline-flex';

    updateTimeAgo();
}

// ── Update (called by tick() every second) ─────────────────────────────────────
function updateTimeAgo() {
    if (!taTracking || taHours24 === null) return;

    const now    = new Date();
    let target   = new Date(now);
    target.setHours(taHours24, taMinutes, 0, 0);
    if (target > now) target.setDate(target.getDate() - 1);

    const diffMs   = now - target;
    const diffSecs = Math.floor(diffMs / 1000);
    const d = Math.floor(diffSecs / 86400);
    const h = Math.floor((diffSecs % 86400) / 3600);
    const m = Math.floor((diffSecs % 3600) / 60);
    const s = diffSecs % 60;

    const parts = [];
    if (d > 0) parts.push(`${d} day${d > 1 ? 's' : ''}`);
    if (h > 0) parts.push(`${h} hour${h > 1 ? 's' : ''}`);
    if (m > 0) parts.push(`${m} minute${m > 1 ? 's' : ''}`);
    parts.push(`${s} second${s !== 1 ? 's' : ''}`);

    const timeLabel  = target.toLocaleTimeString(LOCALE, {
        hour: '2-digit', minute: '2-digit', hour12: true
    });
    const elapsedStr = parts.join(', ') + ' ago';

    document.getElementById('ta-result-time').textContent    = timeLabel;
    document.getElementById('ta-result-date').textContent    =
        target.getDate() !== now.getDate() ? formatDate(target) : 'Earlier today';
    document.getElementById('ta-result-elapsed').textContent = elapsedStr;

    taLastCopied = taCurrentNote
        ? `${taCurrentNote} — ${timeLabel} — ${elapsedStr}`
        : `${timeLabel} — ${elapsedStr}`;
}

// ── Copy ───────────────────────────────────────────────────────────────────────
function copyTimeAgoResult() {
    if (!taLastCopied) return;
    navigator.clipboard.writeText(taLastCopied)
        .then(() => showToast('Copied to clipboard'))
        .catch(() => showToast('Copy failed — try manually'));
}

// ── Stop ───────────────────────────────────────────────────────────────────────
function stopTimeAgo() {
    if (taTracking && taHours24 !== null) {
        saveTaHistory({
            note:      taCurrentNote,
            timeLabel: document.getElementById('ta-result-time').textContent,
            elapsed:   document.getElementById('ta-result-elapsed').textContent,
        });
    }

    taTracking    = false;
    taHours24     = null;
    taMinutes     = null;
    taLastCopied  = '';
    taCurrentNote = '';

    document.getElementById('ta-result').style.display      = 'none';
    document.getElementById('ta-stop-btn').style.display    = 'none';
    document.getElementById('ta-result-note').style.display = 'none';
    document.getElementById('ta-h').value    = '';
    document.getElementById('ta-m').value    = '';
    document.getElementById('ta-ampm').value = 'AM';
    document.getElementById('ta-note').value = '';
}

// ── History ────────────────────────────────────────────────────────────────────
function saveTaHistory(entry) {
    taHistory = taHistory.filter(h => h.timeLabel !== entry.timeLabel);
    taHistory.unshift(entry);
    if (taHistory.length > MAX_TA_HISTORY) taHistory = taHistory.slice(0, MAX_TA_HISTORY);
    try { localStorage.setItem('lsc_ta_history', JSON.stringify(taHistory)); } catch(e) {}
    renderTaHistory();
}

function clearTaHistory() {
    taHistory = [];
    localStorage.removeItem('lsc_ta_history');
    renderTaHistory();
    showToast('History cleared.');
}

function renderTaHistory() {
    const el = document.getElementById('ta-history');
    if (!taHistory.length) { el.innerHTML = ''; return; }
    el.innerHTML = `
        <div class="history-wrap">
            <div class="history-header">
                Recent tracked times
                <button class="history-clear-btn" id="ta-history-clear-btn">Clear</button>
            </div>
            ${taHistory.map((h, i) => `
                <div class="history-item ta-history-item" data-index="${i}">
                    ${h.note ? `<div class="history-note">${escapeHtml(h.note)}</div>` : ''}
                    <div class="history-row">
                        <span class="history-time">${escapeHtml(h.timeLabel)}</span>
                        <span class="history-meta">${escapeHtml(h.elapsed)}</span>
                    </div>
                </div>`).join('')}
        </div>`;

    document.getElementById('ta-history-clear-btn')
        .addEventListener('click', clearTaHistory);

    el.querySelectorAll('.ta-history-item').forEach(item => {
        item.addEventListener('click', () => {
            const entry = taHistory[parseInt(item.dataset.index)];
            if (!entry) return;
            const msg = entry.note
                ? `${entry.note} — ${entry.timeLabel} — ${entry.elapsed}`
                : `${entry.timeLabel} — ${entry.elapsed}`;
            showToast(msg);
        });
    });
}

// ── Init ───────────────────────────────────────────────────────────────────────
renderTaHistory();