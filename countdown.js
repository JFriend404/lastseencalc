// ── State ──────────────────────────────────────────────────────────────────────
const MAX_EVENTS = 50;
let events = [];
let hasUnsavedEdit = false;
try { events = JSON.parse(localStorage.getItem(STORAGE_KEYS.events) || '[]'); } catch(e) {}

// ── Persistence ────────────────────────────────────────────────────────────────
function saveEvents() {
    try { localStorage.setItem(STORAGE_KEYS.events, JSON.stringify(events)); } catch(e) {}
}

function saveAndRender() {
    saveEvents();
    renderEvents();
    updateTabBadge();
}

// ── Tab badge ──────────────────────────────────────────────────────────────────
function updateTabBadge() {
    const upcoming = events.filter(e => e.ts > Date.now()).length;
    const tab = document.getElementById('tab-countdown');
    const existing = tab.querySelector('.tab-badge');
    if (existing) existing.remove();
    if (upcoming > 0) {
        const badge = document.createElement('span');
        badge.className = 'tab-badge';
        badge.textContent = upcoming;
        tab.appendChild(badge);
    }
}

// ── Sorting ────────────────────────────────────────────────────────────────────
function getSortedEvents() {
    const now = Date.now();
    return [...events].sort((a, b) => {
        const aElapsed = a.ts < now;
        const bElapsed = b.ts < now;
        if (aElapsed !== bElapsed) return aElapsed ? 1 : -1;
        return a.ts - b.ts;
    });
}

// ── Add ────────────────────────────────────────────────────────────────────────
function addEvent() {
    const name    = DOM.cdName.value.trim();
    const dateVal = DOM.cdDate.value;
    if (!name)    { showToast('Please enter an event name.'); return; }
    if (!dateVal) { showToast('Please pick a date and time.'); return; }
    const ts = new Date(dateVal).getTime();
    if (isNaN(ts)) { showToast('Invalid date.'); return; }
    if (events.length >= MAX_EVENTS) {
        showToast(`Maximum of ${MAX_EVENTS} events reached.`);
        return;
    }
    const now = Date.now();
    events.push({ id: now, name, ts, createdAt: now });
    events.sort((a, b) => a.ts - b.ts);
    DOM.cdName.value = '';
    setDefaultDate();
    saveAndRender();
    showToast('Event added!');
}

// ── Delete ─────────────────────────────────────────────────────────────────────
function deleteEvent(id) {
    const removed = events.find(e => e.id === id);
    if (!removed) return;
    events = events.filter(e => e.id !== id);
    saveAndRender();
    showToast(`"${removed.name}" deleted`, true, () => {
        events.push(removed);
        events.sort((a, b) => a.ts - b.ts);
        saveAndRender();
    });
}

// ── Clear elapsed ──────────────────────────────────────────────────────────────
function clearElapsedEvents() {
    const now = Date.now();
    const count = events.filter(e => e.ts < now).length;
    if (!count) { showToast('No elapsed events to clear.'); return; }
    events = events.filter(e => e.ts >= now);
    saveAndRender();
    showToast(`Cleared ${count} elapsed event${count > 1 ? 's' : ''}.`);
}

// ── Edit ───────────────────────────────────────────────────────────────────────
function editEvent(id) {
    const ev = events.find(e => e.id === id);
    if (!ev) return;
    hasUnsavedEdit = true;
    const card = document.getElementById('card-' + id);
    const localDate = new Date(ev.ts - new Date().getTimezoneOffset() * 60000)
        .toISOString().slice(0, 16);
    card.innerHTML = `
        <div style="flex:1;">
            <input class="edit-input" type="text" id="edit-name-${id}"
                   value="${escapeHtml(ev.name)}" maxlength="48"
                   placeholder="Event name" aria-label="Edit event name">
            <input class="edit-input" type="datetime-local" id="edit-date-${id}"
                   value="${localDate}" aria-label="Edit event date">
            <div class="edit-actions">
                <button class="btn" id="save-edit-${id}">
                    <i class="ti ti-check" aria-hidden="true"></i> Save
                </button>
                <button class="btn btn-secondary" id="cancel-edit-${id}">
                    Cancel
                </button>
            </div>
        </div>`;
    document.getElementById('save-edit-'   + id).addEventListener('click', () => saveEdit(id));
    document.getElementById('cancel-edit-' + id).addEventListener('click', () => {
        hasUnsavedEdit = false;
        renderEvents();
    });
    document.getElementById('edit-name-' + id).focus();
}

function saveEdit(id) {
    const nameEl  = document.getElementById('edit-name-' + id);
    const dateEl  = document.getElementById('edit-date-' + id);
    const name    = nameEl.value.trim();
    const dateVal = dateEl.value;
    if (!name)    { showToast('Name is required.');  nameEl.focus(); return; }
    if (!dateVal) { showToast('Date is required.');  dateEl.focus(); return; }
    const ts = new Date(dateVal).getTime();
    if (isNaN(ts)) { showToast('Invalid date.'); return; }
    const ev = events.find(e => e.id === id);
    if (!ev) return;
    ev.name = name;
    ev.ts   = ts;
    events.sort((a, b) => a.ts - b.ts);
    hasUnsavedEdit = false;
    saveAndRender();
    showToast('Event updated.');
}

// ── Export / Import ────────────────────────────────────────────────────────────
function exportEvents() {
    const blob = new Blob([JSON.stringify(events, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'lastseencalc-events.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Events exported.');
}

function importEvents(file) {
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const imported = JSON.parse(e.target.result);
            if (!Array.isArray(imported)) throw new Error('Not an array');
            const valid = imported.filter(ev =>
                ev.id && ev.name && ev.ts && typeof ev.ts === 'number'
            );
            if (!valid.length) { showToast('No valid events found in file.'); return; }
            const merged = [...events, ...valid];
            const seen   = new Set();
            events = merged
                .filter(ev => { if (seen.has(ev.id)) return false; seen.add(ev.id); return true; })
                .sort((a, b) => a.ts - b.ts)
                .slice(0, MAX_EVENTS);
            saveAndRender();
            showToast(`Imported ${valid.length} event(s).`);
        } catch {
            showToast('Invalid file — import failed.');
        }
    };
    reader.readAsText(file);
}

// ── Render ─────────────────────────────────────────────────────────────────────
function renderEvents() {
    hasUnsavedEdit = false;
    const sorted = getSortedEvents();
    if (!sorted.length) {
        DOM.cdList.innerHTML = `
            <div class="empty-state">
                <i class="ti ti-calendar-off"
                   style="font-size:28px; display:block; margin-bottom:8px; opacity:0.4"
                   aria-hidden="true"></i>
                No events yet. Add one above.
            </div>`;
        return;
    }
    DOM.cdList.innerHTML = sorted.map(ev => {
        const target = new Date(ev.ts);
        return `
        <div class="event-card" id="card-${ev.id}">
            <div style="flex:1; min-width:0;">
                <div class="event-name">${escapeHtml(ev.name)}</div>
                <div class="event-target-date">
                    ${formatDate(target)} at ${target.toLocaleTimeString(LOCALE, {
                        hour: '2-digit', minute: '2-digit', hour12: true
                    })}
                </div>
                <div class="event-countdown" id="cd-${ev.id}">–</div>
                <div class="event-elapsed-label" id="el-${ev.id}" style="display:none">
                    Event has passed
                </div>
                <div class="event-progress-track" id="prog-track-${ev.id}">
                    <div class="event-progress-bar" id="prog-${ev.id}" style="width:0%"></div>
                </div>
            </div>
            <div class="card-actions">
                <button class="btn-icon btn-edit" id="edit-btn-${ev.id}"
                        aria-label="Edit ${escapeHtml(ev.name)}">
                    <i class="ti ti-pencil" aria-hidden="true"></i>
                </button>
                <button class="btn-icon btn-delete" id="del-btn-${ev.id}"
                        aria-label="Delete ${escapeHtml(ev.name)}">
                    <i class="ti ti-x" aria-hidden="true"></i>
                </button>
            </div>
        </div>`;
    }).join('');

    sorted.forEach(ev => {
        document.getElementById('edit-btn-' + ev.id)
            .addEventListener('click', () => editEvent(ev.id));
        document.getElementById('del-btn-'  + ev.id)
            .addEventListener('click', () => deleteEvent(ev.id));
    });
}

// ── Live countdowns ────────────────────────────────────────────────────────────
function updateCountdowns() {
    const now = Date.now();
    events.forEach(ev => {
        const cdEl  = document.getElementById('cd-'         + ev.id);
        const elEl  = document.getElementById('el-'         + ev.id);
        const card  = document.getElementById('card-'       + ev.id);
        const prog  = document.getElementById('prog-'       + ev.id);
        const track = document.getElementById('prog-track-' + ev.id);
        if (!cdEl) return;

        const diff = ev.ts - now;
        if (diff <= 0) {
            cdEl.style.display  = 'none';
            elEl.style.display  = 'block';
            if (track) track.style.display = 'none';
            card.classList.add('elapsed');
        } else {
            const label = getRelativeLabel(diff);
            cdEl.innerHTML = label
                ? `${formatCountdown(diff)} <span class="event-relative">(${label})</span>`
                : formatCountdown(diff);
            cdEl.style.display = 'block';
            elEl.style.display = 'none';
            card.classList.remove('elapsed');
            if (prog && ev.createdAt && ev.ts > ev.createdAt) {
                const total   = ev.ts - ev.createdAt;
                const elapsed = now  - ev.createdAt;
                prog.style.width = Math.min(100, Math.max(0,
                    (elapsed / total) * 100)).toFixed(2) + '%';
            } else if (prog) {
                prog.style.width = '0%';
            }
        }
    });
}