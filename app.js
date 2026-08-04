// ── Tab titles ─────────────────────────────────────────────────────────────────
const TAB_TITLES = {
    backtrack: 'Backtracker — LastSeenCalc',
    timeago:   'Time Ago — LastSeenCalc',
    countdown: 'Countdowns — LastSeenCalc',
};

// ── Tab switching ──────────────────────────────────────────────────────────────
function switchTab(id) {
    const alreadyActive = document.getElementById('panel-' + id).classList.contains('active');
    document.querySelectorAll('.tab').forEach(t => {
        const active = t.id === 'tab-' + id;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    const panel = document.getElementById('panel-' + id);
    panel.classList.add('active');
    document.title = TAB_TITLES[id] || 'LastSeenCalc';
    if (!alreadyActive) {
        const firstInput = panel.querySelector('input, button, select');
        if (firstInput) firstInput.focus();
    }
}

// ── Tab keyboard navigation ────────────────────────────────────────────────────
const tabs = Array.from(document.querySelectorAll('.tab'));
tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => switchTab(tab.id.replace('tab-', '')));
    tab.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') {
            const next = tabs[(i + 1) % tabs.length];
            next.click(); next.focus();
        }
        if (e.key === 'ArrowLeft') {
            const prev = tabs[(i - 1 + tabs.length) % tabs.length];
            prev.click(); prev.focus();
        }
    });
});

// ── Button listeners ───────────────────────────────────────────────────────────
document.getElementById('bt-calculate-btn').addEventListener('click', calcBacktrack);
document.getElementById('ta-now-btn').addEventListener('click', useCurrentTime);
document.getElementById('ta-start-btn').addEventListener('click', calcTimeAgo);
document.getElementById('ta-stop-btn').addEventListener('click', stopTimeAgo);
document.getElementById('ta-copy-btn').addEventListener('click', copyTimeAgoResult);
document.getElementById('cd-add-btn').addEventListener('click', addEvent);
document.getElementById('export-btn').addEventListener('click', exportEvents);
document.getElementById('clear-elapsed-btn').addEventListener('click', clearElapsedEvents);
document.getElementById('import-input').addEventListener('change', e => {
    if (e.target.files[0]) importEvents(e.target.files[0]);
    e.target.value = '';
});

// ── Keyboard navigation ────────────────────────────────────────────────────────
DOM.btH.addEventListener('keydown', e => { if (e.key === 'Enter') DOM.btM.focus(); });
DOM.btM.addEventListener('keydown', e => { if (e.key === 'Enter') DOM.btS.focus(); });
DOM.btS.addEventListener('keydown', e => { if (e.key === 'Enter') calcBacktrack(); });

document.getElementById('ta-d').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('ta-h').focus();
});
document.getElementById('ta-h').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('ta-m').focus();
});
document.getElementById('ta-m').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('ta-ampm').focus();
});
document.getElementById('ta-ampm').addEventListener('keydown', e => {
    if (e.key === 'Enter') calcTimeAgo();
});

DOM.cdName.addEventListener('keydown', e => { if (e.key === 'Enter') DOM.cdDate.focus(); });
DOM.cdDate.addEventListener('keydown', e => { if (e.key === 'Enter') addEvent(); });

// ── Unsaved edit warning ───────────────────────────────────────────────────────
window.addEventListener('beforeunload', e => {
    if (hasUnsavedEdit) {
        e.preventDefault();
        e.returnValue = '';
    }
});

// ── Tick — single interval drives everything ───────────────────────────────────
function tick() {
    const now = new Date();
    DOM.btClock.textContent = formatTime(now);
    DOM.taClock.textContent = formatTime(now);
    updateBacktrackerDuration();
    updateTimeAgo();
    updateCountdowns();
}

// ── Init ───────────────────────────────────────────────────────────────────────
setDefaultDate();
renderEvents();
updateTabBadge();
setInterval(tick, 1000);
tick();