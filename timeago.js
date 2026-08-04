// ── State ──────────────────────────────────────────────────────────────────────
let taTracking    = false;
let taTargetTime  = null; // exact Date object the user is tracking from
let taLastCopied  = '';
let taCurrentNote = '';

const MAX_TA_HISTORY = 5;
let taHistory = [];
try { taHistory = JSON.parse(localStorage.getItem('lsc_ta_history') || '[]'); } catch(e) {}

// ── Fill inputs with current time AND start tracking ───────────────────────────
function useCurrentTime() {
    const now = new Date();
    let hours12 = now.getHours() % 12;
    if (hours12 === 0) hours12 = 12;
    const minutes = now.getMinutes();
    const ampm = now.getHours() >= 12 ? 'PM' : 'AM';

    document.getElementById('ta-d').value    = 0;
    document.getElementById('ta-h').value    = hours12;
    document.getElementById('ta-m').value    = minutes;
    document.getElementById('ta-ampm').value = ampm;

    calcTimeAgo();
}

// ── Build target Date from inputs ──────────────────────────────────────────────
function buildTargetDate(days, hours12, minutes, ampm) {
    let hours24 = hours12 % 12;
    if (ampm === 'PM') hours24 += 12;

    const target = new Date();
    target.setHours(hours24, minutes, 0, 0);

    // Subtract the days offset
    target.setDate(target.getDate() - days);

    // If after subtracting days the time is still in the future, go back one more day
    if (target > new Date()) target.setDate(target.getDate() - 1);

    return target;
}

// ── Calculate ──────────────────────────────────────────────────────────────────
function calcTimeAgo() {
    const dVal = parseInt(document.getElementById('ta-d').value) || 0;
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
    if (dVal < 0) {
        showToast('Days cannot be negative.');
        return;
    }

    taTargetTime  = buildTargetDate(dVal, hVal, mVal, ampm);
    taTracking    = true;
    taCurrentNote = note;

    const noteEl = document.getElementById('ta-result-note');
    if (note) {
        noteEl.textContent   = note;
        noteEl.style.display = 'block';
    } else {
        noteEl.style.display = 'none';
    }

    document.getElementById('ta-result').style.display   = 'block';
    document.getElementById('ta-stop-btn').style.display = 'flex';
    document.getElementById('ta-copy-btn').style.display = 'inline-flex';

    updateTimeAgo();
}

// ── Update (called by tick() every second) ─────────────────────────────────────
function updateTimeAgo() {
    if (!taTracking || !taTargetTime) return;

    const now      = new Date();
    const diffMs   = now - taTargetTime;
    const diffSecs = Math.floor(diffMs / 1000);

    if (diffSecs < 0) {
        document.getElementById('ta-result-elapsed').textContent = 'Time is in the future';
        return;
    }

    const d = Math.floor(diffSecs / 86400);
    const h = Math.floor((diffSecs % 86400) / 3600);
    const m = Math.floor((diffSecs % 3600) / 60);
    const s = diffSecs % 60;

    const parts = [];
    if (d > 0) parts.push(`${d} day${d > 1 ? 's' : ''}`);
    if (h > 0) parts.push(`${h} hour${h > 1 ? 's' : ''}`);
    if (m > 0) parts.push(`${m} minute${m > 1 ? 's' : ''}`);
    parts.push(`${s} second${s !== 1 ? 's' : ''}`);

    const timeLabel  = taTargetTime.toLocaleTimeString(LOCALE, {
        hour: '2-digit', minute: '2-digit', hour12: true
    });
    const dateLabel  = formatDate(taTargetTime);
    const elapsedStr = parts.join(', ') + ' ago';

    document.getElementById('ta-result-time').textContent    = timeLabel;
    document.getElementById('ta-result-date').textContent    = dateLabel;
    document.getElementById('ta-result-elapsed').textContent = elapsedStr;

    taLastCopied = taCurrentNote
        ? `${taCurrentNote} — ${timeLabel} ${dateLabel} — ${elapsedStr}`
        : `${timeLabel} ${dateLabel} — ${elapsedStr}`;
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
    if (taTracking && taTargetTime) {
        saveTaHistory({
            note:      taCurrentNote,
            timeLabel: document.getElementById('ta-result-time').textContent,
            dateLabel: document.getElementById('ta-result-date').textContent,
            elapsed:   document.getElementById('ta-result-elapsed').textContent,
        });
    }

    taTracking    = false;
    taTargetTime  = null;
    taLastCopied  = '';
    taCurrentNote = '';

    document.getElementById('ta-result').style.display      = 'none';
    document.getElementById('ta-stop-btn').style.display    = 'none';
    document.getElementById('ta-result-note').style.display = 'none';
    document.getElementById('ta-d').value    = 0;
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
                    ${h.dateLabel ? `<div class="history-dateline">${escapeHtml(h.dateLabel)}</div>` : ''}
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