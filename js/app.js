'use strict';

(() => {
  const MIN = 60 * 1000;
  const HOUR = 60 * MIN;
  const PRESETS = [16, 18, 20];
  const TARGET_MIN = 1;
  const TARGET_MAX = 72;

  // ---------- state ----------

  const state = {
    fasts: [],              // { id, start, end, targetHours }
    cheats: new Set(),      // 'YYYY-MM-DD'
    settings: { defaultTargetHours: 16 },
    nextTarget: 16,         // target for the next fast started from the Timer
    tab: 'timer',
    month: null,            // first day of the month shown in History (ms)
    period: 'week',         // Stats period
  };

  const running = () => state.fasts.find((f) => f.end == null) || null;
  const completed = () => state.fasts.filter((f) => f.end != null);
  const reachedTarget = (f) => f.end - f.start >= f.targetHours * HOUR;

  // ---------- dates and formatting ----------

  const pad = (n) => String(n).padStart(2, '0');

  function dateKey(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function keyToMs(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d).getTime();
  }
  function startOfDay(ms) {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }
  function addDays(ms, n) {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes()).getTime();
  }
  function startOfWeek(ms) { // weeks start on Monday
    const d = new Date(startOfDay(ms));
    return addDays(d.getTime(), -((d.getDay() + 6) % 7));
  }
  function startOfMonth(ms) {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  }
  function addMonths(ms, n) {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime();
  }
  // <input type="datetime-local"> works in local time without seconds.
  function toLocalInput(ms) {
    const d = new Date(ms);
    return `${dateKey(ms)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function fromLocalInput(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v || '');
    if (!m) return NaN;
    return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime();
  }

  const LOCALE = t('locale');
  const fmt = {
    time: new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
    dayShort: new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' }),
    dayLong: new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    month: new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' }),
    weekday: new Intl.DateTimeFormat(LOCALE, { weekday: 'narrow' }),
  };

  function fmtWhen(ms) {
    const today = startOfDay(Date.now());
    const day = startOfDay(ms);
    let label;
    if (day === today) label = t('today');
    else if (day === addDays(today, -1)) label = t('yesterday');
    else label = fmt.dayShort.format(ms);
    return `${label}, ${fmt.time.format(ms)}`;
  }
  function fmtDur(ms) {
    const total = Math.max(0, Math.floor(ms / MIN));
    return t('durHM', { h: Math.floor(total / 60), m: pad(total % 60) });
  }
  function fmtTarget(h) {
    return t('hoursShort', { h: Number.isInteger(h) ? h : String(+h.toFixed(1)) });
  }
  function fmtClock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}`;
  }

  // ---------- DOM helpers ----------

  const $ = (sel, root = document) => root.querySelector(sel);

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      el.append(c.nodeType ? c : String(c));
    }
    return el;
  }

  const ICONS = {
    timer: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/></svg>',
    history: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    stats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V12M12 20V5M19 20v-9"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    chevL: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    chevR: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
  };
  const icon = (name) => h('span', { class: 'icon', html: ICONS[name] });

  // ---------- data changes ----------

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  async function saveFast(f) {
    await DB.put('fasts', f);
    const i = state.fasts.findIndex((x) => x.id === f.id);
    if (i >= 0) state.fasts[i] = f; else state.fasts.push(f);
  }
  async function removeFast(id) {
    await DB.del('fasts', id);
    state.fasts = state.fasts.filter((f) => f.id !== id);
  }
  async function setCheat(key, on) {
    if (on) { await DB.put('cheats', { date: key }); state.cheats.add(key); }
    else { await DB.del('cheats', key); state.cheats.delete(key); }
  }
  async function setSetting(key, value) {
    await DB.put('settings', { key, value });
    state.settings[key] = value;
  }

  // Returns an error message, or null if the fast can be saved.
  function validateFast(c, excludeId) {
    const latest = Date.now() + MIN; // small allowance for clock rounding
    if (!Number.isFinite(c.start)) return t('errStartMissing');
    if (c.end != null && !Number.isFinite(c.end)) return t('errEndMissing');
    if (!(c.targetHours >= TARGET_MIN && c.targetHours <= TARGET_MAX)) return t('errTarget');
    if (c.start > latest || (c.end != null && c.end > latest)) return t('errFuture');
    if (c.end != null && c.end <= c.start) return t('errEndBeforeStart');
    for (const f of state.fasts) {
      if (f.id === excludeId) continue;
      if (c.end == null && f.end == null) return t('errOneRunning');
      const fEnd = f.end == null ? Infinity : f.end;
      const cEnd = c.end == null ? Infinity : c.end;
      if (c.start < fEnd && f.start < cEnd) {
        const when = f.end == null ? t('theRunningFast') : `${fmtWhen(f.start)} → ${fmt.time.format(f.end)}`;
        return t('errOverlap', { when });
      }
    }
    return null;
  }

  // ---------- sheets (bottom panels and dialogs) ----------

  const sheets = [];

  function openSheet(content, { onDismiss } = {}) {
    const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' });
    const overlay = h('div', { class: 'overlay' }, panel);
    const entry = {
      overlay,
      dismiss: () => { closeTop(); if (onDismiss) onDismiss(); },
      setContent: (nodes) => { panel.replaceChildren(...[].concat(nodes).filter(Boolean)); },
    };
    entry.setContent(content);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) entry.dismiss(); });
    document.body.append(overlay);
    sheets.push(entry);
    requestAnimationFrame(() => overlay.classList.add('open'));
    return entry;
  }
  function closeTop() {
    const s = sheets.pop();
    if (s) s.overlay.remove();
  }
  function closeAll() { while (sheets.length) closeTop(); }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheets.length) sheets[sheets.length - 1].dismiss();
  });

  // A dialog with buttons. Resolves with the chosen button's value, or null if dismissed.
  function ask({ title, message, buttons }) {
    return new Promise((resolve) => {
      let done = false;
      const choose = (v) => { if (done) return; done = true; closeTop(); resolve(v); };
      openSheet([
        h('h2', {}, title),
        message && h('p', { class: 'sheet-msg' }, message),
        h('div', { class: 'actions' },
          buttons.map((b) => h('button', { class: `btn ${b.style || 'primary'}`, onclick: () => choose(b.value) }, b.label))),
      ], { onDismiss: () => { if (!done) { done = true; resolve(null); } } });
    });
  }
  const alertMsg = (message, title) => ask({ title: title || '', message, buttons: [{ label: t('ok'), value: true }] });

  // ---------- fast editor ----------

  // mode: 'ended' (just finished), 'edit', 'new', 'start' (running fast's start time)
  function openFastEditor(fast, mode, onSaved) {
    const isRunning = fast.end == null;
    const nowInput = toLocalInput(Date.now());
    const startIn = h('input', { type: 'datetime-local', value: toLocalInput(fast.start), max: nowInput, id: 'fe-start' });
    const endIn = isRunning ? null : h('input', { type: 'datetime-local', value: toLocalInput(fast.end), max: nowInput, id: 'fe-end' });
    const targetIn = h('input', { type: 'number', inputmode: 'decimal', min: TARGET_MIN, max: TARGET_MAX, step: '0.5', value: fast.targetHours, id: 'fe-target' });
    const durEl = h('p', { class: 'sheet-dur' });
    const errEl = h('p', { class: 'error', role: 'alert' });

    // Keep the original timestamp (with its seconds) unless the field was changed.
    function candidate() {
      const start = startIn.value === toLocalInput(fast.start) ? fast.start : fromLocalInput(startIn.value);
      let end = null;
      if (endIn) end = endIn.value === toLocalInput(fast.end) ? fast.end : fromLocalInput(endIn.value);
      return { ...fast, start, end, targetHours: Number(targetIn.value) };
    }
    function update() {
      const c = candidate();
      durEl.textContent = endIn && c.end > c.start ? t('durationIs', { dur: fmtDur(c.end - c.start) }) : '';
      errEl.textContent = '';
    }
    [startIn, endIn, targetIn].forEach((el) => el && el.addEventListener('input', update));

    async function save() {
      const c = candidate();
      const err = validateFast(c, fast.id);
      if (err) { errEl.textContent = err; return; }
      await saveFast(c);
      closeTop();
      render();
      if (onSaved) onSaved();
    }

    const titles = { ended: t('fastComplete'), edit: t('editFast'), new: t('addFast'), start: t('editStart') };
    const buttons = [h('button', { class: 'btn primary', onclick: save }, mode === 'ended' ? t('done') : t('save'))];
    if (mode !== 'ended') buttons.push(h('button', { class: 'btn plain', onclick: closeTop }, t('cancel')));

    openSheet([
      h('h2', {}, titles[mode]),
      mode === 'ended' && h('p', { class: 'sheet-msg' }, t('fastCompleteHint')),
      h('label', { class: 'field', for: 'fe-start' }, h('span', {}, t('startLabel')), startIn),
      endIn && h('label', { class: 'field', for: 'fe-end' }, h('span', {}, t('endLabel')), endIn),
      h('label', { class: 'field', for: 'fe-target' }, h('span', {}, t('targetHoursLabel')), targetIn),
      durEl,
      errEl,
      h('div', { class: 'actions' }, buttons),
    ], mode === 'ended' ? { onDismiss: save } : {});
    update();
  }

  // ---------- timer actions ----------

  async function startFast() {
    const f = { id: newId(), start: Date.now(), end: null, targetHours: state.nextTarget };
    const err = validateFast(f);
    if (err) return alertMsg(err);
    await saveFast(f);
    render();
  }

  async function endFast() {
    const run = running();
    if (!run) return;
    const ended = { ...run, end: Date.now() };
    if (ended.end - ended.start < HOUR) {
      const choice = await ask({
        title: t('shortTitle'),
        message: t('shortMsg', { dur: fmtDur(ended.end - ended.start) }),
        buttons: [
          { label: t('save'), value: 'save' },
          { label: t('discard'), value: 'discard', style: 'danger' },
          { label: t('keepFasting'), value: 'keep', style: 'plain' },
        ],
      });
      if (choice === 'discard') { await removeFast(run.id); render(); }
      else if (choice === 'save') { await saveFast(ended); render(); }
      return;
    }
    await saveFast(ended);
    render();
    openFastEditor(ended, 'ended');
  }

  async function chooseTarget(hours) {
    const run = running();
    if (run) await saveFast({ ...run, targetHours: hours });
    else state.nextTarget = hours;
    render();
  }

  async function askCustomTarget() {
    const run = running();
    const current = run ? run.targetHours : state.nextTarget;
    const input = h('input', { type: 'number', inputmode: 'decimal', min: TARGET_MIN, max: TARGET_MAX, step: '0.5', value: current, id: 'custom-target' });
    const errEl = h('p', { class: 'error', role: 'alert' });
    const apply = () => {
      const v = Number(input.value);
      if (!(v >= TARGET_MIN && v <= TARGET_MAX)) { errEl.textContent = t('errTarget'); return; }
      closeTop();
      chooseTarget(v);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') apply(); });
    openSheet([
      h('h2', {}, t('customTitle')),
      h('label', { class: 'field', for: 'custom-target' }, h('span', {}, t('customHint')), input),
      errEl,
      h('div', { class: 'actions' },
        h('button', { class: 'btn primary', onclick: apply }, t('save')),
        h('button', { class: 'btn plain', onclick: closeTop }, t('cancel'))),
    ]);
    input.focus();
  }

  // ---------- Timer screen ----------

  const RING_R = 54;
  const RING_C = 2 * Math.PI * RING_R;
  let live = null; // nodes refreshed every second while fasting

  function renderTimer(view) {
    const run = running();
    const target = run ? run.targetHours : state.nextTarget;
    const todayKey = dateKey(Date.now());
    const isCheat = state.cheats.has(todayKey);

    const ring = h('div', {
      class: 'ring',
      html: `<svg viewBox="0 0 120 120" aria-hidden="true">
        <circle class="ring-track" cx="60" cy="60" r="${RING_R}"/>
        <circle class="ring-arc" cx="60" cy="60" r="${RING_R}" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C}"/>
      </svg>`,
    });
    const center = h('div', { class: 'ring-center' });
    ring.append(center);

    const below = h('div', { class: 'timer-below' });
    live = null;

    if (run) {
      const clock = h('div', { class: 'clock', 'aria-live': 'off' });
      const status = h('div', { class: 'status' });
      const goal = h('div', { class: 'goal' });
      center.append(clock, h('div', { class: 'clock-label' }, t('elapsed')));
      below.append(
        h('button', { class: 'link-btn', onclick: () => openFastEditor(run, 'start') },
          t('startedAt', { when: fmtWhen(run.start) }), icon('pencil')),
        status,
        goal,
      );
      live = { run, clock, status, goal, arc: $('.ring-arc', ring), ring };
    } else {
      center.append(
        h('div', { class: 'clock idle' }, fmtTarget(target)),
        h('div', { class: 'clock-label' }, t('readyToStart')),
      );
      const last = completed().sort((a, b) => b.end - a.end)[0];
      below.append(h('div', { class: 'status muted' },
        last ? t('lastFast', { dur: fmtDur(last.end - last.start), when: fmtWhen(last.end) }) : t('noFastsYet')));
    }

    const isPreset = PRESETS.includes(target);
    const chips = h('div', { class: 'chips', role: 'group', 'aria-label': t('target') },
      PRESETS.map((p) => h('button', {
        class: `chip${p === target ? ' on' : ''}`,
        'aria-pressed': String(p === target),
        onclick: () => chooseTarget(p),
      }, fmtTarget(p))),
      h('button', {
        class: `chip${isPreset ? '' : ' on'}`,
        'aria-pressed': String(!isPreset),
        onclick: askCustomTarget,
      }, isPreset ? t('custom') : fmtTarget(target)),
    );

    view.append(
      h('header', { class: 'top' },
        h('h1', {}, t('tabTimer')),
        h('button', { class: 'icon-btn', 'aria-label': t('settings'), onclick: openSettings }, icon('gear'))),
      h('section', { class: 'timer' },
        ring,
        below,
        h('div', { class: 'target-row' }, h('span', { class: 'label' }, t('target')), chips),
        h('button', { class: `big-btn${run ? ' end' : ''}`, onclick: run ? endFast : startFast },
          run ? t('endFast') : t('startFast')),
        h('button', {
          class: `cheat-btn${isCheat ? ' on' : ''}`,
          onclick: async () => { await setCheat(todayKey, !isCheat); render(); },
        }, isCheat ? t('cheatTodayOn') : t('markCheatToday')),
      ),
    );
    tick();
  }

  function tick() {
    if (!live) return;
    const now = Date.now();
    const elapsed = now - live.run.start;
    const targetMs = live.run.targetHours * HOUR;
    const p = Math.min(1, elapsed / targetMs);
    live.clock.textContent = fmtClock(elapsed);
    live.arc.setAttribute('stroke-dashoffset', String(RING_C * (1 - p)));
    live.ring.classList.toggle('done', elapsed >= targetMs);
    const goalTime = fmt.time.format(live.run.start + targetMs);
    if (elapsed < targetMs) {
      live.status.textContent = t('timeLeft', { dur: fmtDur(targetMs - elapsed) });
      live.goal.textContent = `${t('targetLine', { h: fmtTarget(live.run.targetHours) })} · ${t('targetAt', { time: goalTime })}`;
    } else {
      live.status.textContent = t('pastTarget', { dur: fmtDur(elapsed - targetMs) });
      live.goal.textContent = `${t('targetLine', { h: fmtTarget(live.run.targetHours) })} · ${t('targetReachedAt', { time: goalTime })}`;
    }
  }

  // ---------- History screen ----------

  function fastsByDay() {
    const map = new Map();
    for (const f of completed()) {
      const k = dateKey(f.end);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(f);
    }
    for (const list of map.values()) list.sort((a, b) => a.start - b.start);
    return map;
  }

  function renderHistory(view) {
    const monthMs = state.month;
    const d = new Date(monthMs);
    const year = d.getFullYear();
    const month = d.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const lead = (d.getDay() + 6) % 7;
    const todayKey = dateKey(Date.now());
    const todayMs = startOfDay(Date.now());
    const byDay = fastsByDay();
    const isCurrentMonth = monthMs === startOfMonth(Date.now());

    const go = (n) => { state.month = addMonths(state.month, n); render(); };

    const weekdays = [];
    const monday = new Date(2024, 0, 1).getTime(); // a Monday
    for (let i = 0; i < 7; i++) weekdays.push(h('div', { class: 'wd' }, fmt.weekday.format(addDays(monday, i))));

    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(h('div', { class: 'day blank' }));
    for (let day = 1; day <= daysInMonth; day++) {
      const ms = new Date(year, month, day).getTime();
      const key = dateKey(ms);
      const fs = byDay.get(key) || [];
      const status = fs.length ? (fs.some(reachedTarget) ? 'reached' : 'short') : '';
      const cheat = state.cheats.has(key);
      const labels = [fmt.dayLong.format(ms)];
      if (status) labels.push(t(status));
      if (cheat) labels.push(t('cheatDay'));
      const cls = ['day', status, cheat && 'cheat', key === todayKey && 'today'].filter(Boolean).join(' ');
      cells.push(h('button', {
        class: cls,
        disabled: ms > todayMs,
        'aria-label': labels.join(', '),
        onclick: () => openDay(key),
      }, h('span', { class: 'num' }, day), h('span', { class: 'dot' })));
    }

    const grid = h('div', { class: 'cal-grid' }, cells);
    let touchX = null;
    let touchY = null;
    grid.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
    grid.addEventListener('touchend', (e) => {
      if (touchX == null) return;
      const dx = e.changedTouches[0].clientX - touchX;
      const dy = e.changedTouches[0].clientY - touchY;
      touchX = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0 && !isCurrentMonth) go(1);
        if (dx > 0) go(-1);
      }
    });

    view.append(
      h('header', { class: 'top' }, h('h1', {}, t('tabHistory'))),
      h('section', { class: 'card calendar' },
        h('div', { class: 'cal-head' },
          h('button', { class: 'icon-btn', 'aria-label': t('prevMonth'), onclick: () => go(-1) }, icon('chevL')),
          h('div', { class: 'cal-title' }, fmt.month.format(monthMs)),
          h('button', { class: 'icon-btn', 'aria-label': t('nextMonth'), disabled: isCurrentMonth, onclick: () => go(1) }, icon('chevR'))),
        h('div', { class: 'cal-grid wds' }, weekdays),
        grid),
      h('ul', { class: 'legend' },
        h('li', {}, h('span', { class: 'sw reached' }), t('reached')),
        h('li', {}, h('span', { class: 'sw short' }), t('short')),
        h('li', {}, h('span', { class: 'sw cheat' }), t('cheatDay'))),
    );
  }

  function openDay(key) {
    let sheet = null;
    const refresh = () => { if (sheet) sheet.setContent(build()); };

    function fastTimeLabel(ms) {
      return dateKey(ms) === key ? fmt.time.format(ms) : `${fmt.dayShort.format(ms)}, ${fmt.time.format(ms)}`;
    }

    function build() {
      const fs = fastsByDay().get(key) || [];
      const cheat = state.cheats.has(key);
      const items = fs.map((f) => {
        const ok = reachedTarget(f);
        return h('li', { class: 'fast-item' },
          h('div', { class: 'fast-main' },
            h('div', { class: 'fast-times' }, `${fastTimeLabel(f.start)} → ${fastTimeLabel(f.end)}`),
            h('div', { class: 'fast-meta' },
              h('strong', {}, fmtDur(f.end - f.start)),
              ' · ', t('targetShort', { h: fmtTarget(f.targetHours) }),
              ' ', h('span', { class: `badge ${ok ? 'reached' : 'short'}` }, ok ? t('reached') : t('short')))),
          h('div', { class: 'fast-actions' },
            h('button', { class: 'btn small', onclick: () => openFastEditor(f, 'edit', refresh) }, t('edit')),
            h('button', {
              class: 'btn small danger',
              onclick: async () => {
                const yes = await ask({
                  title: t('deleteFastTitle'),
                  message: t('deleteFastMsg', { start: fastTimeLabel(f.start), end: fastTimeLabel(f.end), dur: fmtDur(f.end - f.start) }),
                  buttons: [{ label: t('delete'), value: true, style: 'danger' }, { label: t('cancel'), value: false, style: 'plain' }],
                });
                if (yes) { await removeFast(f.id); render(); refresh(); }
              },
            }, t('delete'))));
      });

      return [
        h('h2', {}, fmt.dayLong.format(keyToMs(key))),
        cheat && h('p', { class: 'badge cheat inline' }, t('cheatDay')),
        items.length ? h('ul', { class: 'fast-list' }, items) : h('p', { class: 'sheet-msg' }, t('noFastsDay')),
        h('div', { class: 'actions' },
          h('button', { class: 'btn primary', onclick: () => addFastOn(key, refresh) }, t('addFast')),
          h('button', {
            class: 'btn secondary',
            onclick: async () => { await setCheat(key, !cheat); render(); refresh(); },
          }, cheat ? t('unmarkCheat') : t('markCheat')),
          h('button', { class: 'btn plain', onclick: closeTop }, t('close'))),
      ];
    }

    sheet = openSheet(build());
  }

  function addFastOn(key, onSaved) {
    // Suggest a fast ending at noon that day (or now, if that is earlier).
    const now = Math.floor(Date.now() / MIN) * MIN;
    const end = Math.min(keyToMs(key) + 12 * HOUR, now);
    const target = state.settings.defaultTargetHours;
    const fast = { id: newId(), start: end - target * HOUR, end, targetHours: target };
    openFastEditor(fast, 'new', onSaved);
  }

  // ---------- Stats screen ----------

  function periodRange(p) {
    const now = Date.now();
    if (p === 'week') { const s = startOfWeek(now); return [s, addDays(s, 7)]; }
    if (p === 'month') { const s = startOfMonth(now); return [s, addMonths(s, 1)]; }
    return [-Infinity, Infinity];
  }

  function computeStats(p) {
    const [from, to] = periodRange(p);
    const fs = completed().filter((f) => f.end >= from && f.end < to);
    const durations = fs.map((f) => f.end - f.start);
    const total = durations.reduce((a, b) => a + b, 0);
    const reached = fs.filter(reachedTarget).length;
    const cheats = [...state.cheats].filter((k) => { const ms = keyToMs(k); return ms >= from && ms < to; }).length;
    return {
      totalHours: total / HOUR,
      count: fs.length,
      days: new Set(fs.map((f) => dateKey(f.end))).size,
      avg: fs.length ? total / fs.length : 0,
      longest: durations.length ? Math.max(...durations) : 0,
      reached,
      pct: fs.length ? Math.round((reached / fs.length) * 100) : 0,
      cheats,
    };
  }

  function renderStats(view) {
    const s = computeStats(state.period);
    const periods = [['week', t('periodWeek')], ['month', t('periodMonth')], ['all', t('periodAll')]];
    const row = (label, value) => h('div', { class: 'stat-row' }, h('dt', {}, label), h('dd', {}, value));
    const hours = Number.isInteger(s.totalHours) ? s.totalHours : s.totalHours.toFixed(1);

    view.append(
      h('header', { class: 'top' }, h('h1', {}, t('tabStats'))),
      h('div', { class: 'segmented', role: 'group' },
        periods.map(([k, label]) => h('button', {
          class: state.period === k ? 'on' : '',
          'aria-pressed': String(state.period === k),
          onclick: () => { state.period = k; render(); },
        }, label))),
      h('section', { class: 'card hero' },
        h('div', { class: 'hero-num' }, t('hoursLong', { h: hours })),
        h('div', { class: 'hero-label' }, t('totalHours'))),
      h('dl', { class: 'card stat-list' },
        row(t('completedFasts'), s.count),
        row(t('daysWithFast'), s.days),
        row(t('avgLength'), s.count ? fmtDur(s.avg) : '–'),
        row(t('longest'), s.count ? fmtDur(s.longest) : '–'),
        row(t('reachedTarget'), s.count ? t('reachedValue', { n: s.reached, total: s.count, pct: s.pct }) : '–'),
        row(t('cheatDays'), s.cheats)),
      running() && h('p', { class: 'note' }, t('runningNote')),
    );
  }

  // ---------- CSV export and import ----------

  const CSV_COLUMNS = ['type', 'start', 'end', 'duration_hours', 'target_hours', 'date'];

  function toCSV() {
    const rows = [CSV_COLUMNS];
    const iso = (ms) => new Date(ms).toISOString();
    [...state.fasts].sort((a, b) => a.start - b.start).forEach((f) => {
      const done = f.end != null;
      rows.push(['fast', iso(f.start), done ? iso(f.end) : '', done ? ((f.end - f.start) / HOUR).toFixed(2) : '',
        String(f.targetHours), done ? dateKey(f.end) : '']);
    });
    [...state.cheats].sort().forEach((d) => rows.push(['cheat', '', '', '', '', d]));
    return rows.map((r) => r.join(',')).join('\r\n') + '\r\n';
  }

  function splitCSVLine(line) {
    const out = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map((s) => s.trim());
  }

  function parseCSV(text) {
    const lines = text.replace(/^﻿/, '').split(/\r?\n/);
    const firstIdx = lines.findIndex((l) => l.trim());
    if (firstIdx < 0) throw new Error(t('importEmpty'));
    const header = splitCSVLine(lines[firstIdx]).map((s) => s.toLowerCase());
    const col = {};
    for (const name of ['type', 'start', 'end', 'target_hours', 'date']) {
      col[name] = header.indexOf(name);
      if (col[name] < 0) throw new Error(t('importNoHeader', { col: name }));
    }

    const fasts = [];
    const cheats = new Set();
    for (let i = firstIdx + 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const line = i + 1;
      const c = splitCSVLine(lines[i]);
      const type = (c[col.type] || '').toLowerCase();
      if (type === 'fast') {
        const start = Date.parse(c[col.start]);
        const endText = c[col.end] || '';
        const end = endText ? Date.parse(endText) : null;
        if (!Number.isFinite(start) || (endText && !Number.isFinite(end))) throw new Error(t('importBadRow', { line }));
        if (end != null && end <= start) throw new Error(t('importEndBeforeStart', { line }));
        let targetHours = Number(c[col.target_hours]);
        if (!(targetHours >= TARGET_MIN && targetHours <= TARGET_MAX)) targetHours = state.settings.defaultTargetHours;
        fasts.push({ id: newId(), start, end, targetHours, line });
      } else if (type === 'cheat') {
        const date = c[col.date] || '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(t('importBadRow', { line }));
        cheats.add(date);
      } else {
        throw new Error(t('importBadRow', { line }));
      }
    }

    fasts.sort((a, b) => a.start - b.start);
    const runningCount = fasts.filter((f) => f.end == null).length;
    if (runningCount > 1) throw new Error(t('importRunning'));
    for (let i = 1; i < fasts.length; i++) {
      const prev = fasts[i - 1];
      if (prev.end == null || prev.end > fasts[i].start) throw new Error(t('importOverlap', { line: fasts[i].line }));
    }
    fasts.forEach((f) => { delete f.line; });
    return { fasts, cheats: [...cheats] };
  }

  async function exportData() {
    const name = `fasting-${dateKey(Date.now())}.csv`;
    const file = new File([toCSV()], name, { type: 'text/csv' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return; // user closed the share sheet
      }
    }
    const url = URL.createObjectURL(file);
    const a = h('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function importFile(file) {
    let data;
    try {
      data = parseCSV(await file.text());
    } catch (e) {
      return alertMsg(e.message, t('importFailed'));
    }
    const yes = await ask({
      title: t('importTitle'),
      message: t('importMsg', { fasts: data.fasts.length, cheats: data.cheats.length }),
      buttons: [{ label: t('replace'), value: true, style: 'danger' }, { label: t('cancel'), value: false, style: 'plain' }],
    });
    if (!yes) return;
    await DB.replaceAll(data.fasts, data.cheats);
    state.fasts = data.fasts;
    state.cheats = new Set(data.cheats);
    closeAll();
    render();
    alertMsg(t('imported', { fasts: data.fasts.length, cheats: data.cheats.length }));
  }

  async function deleteAll() {
    const first = await ask({
      title: t('deleteAllTitle'),
      message: t('deleteAllMsg'),
      buttons: [{ label: t('delete'), value: true, style: 'danger' }, { label: t('cancel'), value: false, style: 'plain' }],
    });
    if (!first) return;
    const second = await ask({
      title: t('deleteAllAgainTitle'),
      message: t('deleteAllAgainMsg'),
      buttons: [{ label: t('deleteEverything'), value: true, style: 'danger' }, { label: t('cancel'), value: false, style: 'plain' }],
    });
    if (!second) return;
    await DB.clearAll();
    state.fasts = [];
    state.cheats = new Set();
    state.settings = { defaultTargetHours: 16 };
    state.nextTarget = 16;
    closeAll();
    render();
    alertMsg(t('deleted'));
  }

  // ---------- Settings ----------

  function openSettings() {
    const targetIn = h('input', {
      type: 'number', inputmode: 'decimal', min: TARGET_MIN, max: TARGET_MAX, step: '0.5',
      value: state.settings.defaultTargetHours, id: 'set-target',
    });
    const errEl = h('p', { class: 'error', role: 'alert' });
    targetIn.addEventListener('change', async () => {
      const v = Number(targetIn.value);
      if (!(v >= TARGET_MIN && v <= TARGET_MAX)) { errEl.textContent = t('errTarget'); return; }
      errEl.textContent = '';
      await setSetting('defaultTargetHours', v);
      if (!running()) state.nextTarget = v;
      render();
    });

    const fileIn = h('input', { type: 'file', accept: '.csv,text/csv,text/plain', class: 'hidden' });
    fileIn.addEventListener('change', () => {
      const file = fileIn.files && fileIn.files[0];
      fileIn.value = '';
      if (file) importFile(file);
    });

    openSheet([
      h('h2', {}, t('settings')),
      h('label', { class: 'field', for: 'set-target' }, h('span', {}, t('defaultTarget')), targetIn),
      errEl,
      h('h3', {}, t('data')),
      h('p', { class: 'sheet-msg' }, t('dataNote', { fasts: completed().length, cheats: state.cheats.size })),
      h('div', { class: 'actions' },
        h('button', { class: 'btn secondary', onclick: exportData }, t('exportCsv')),
        h('button', { class: 'btn secondary', onclick: () => fileIn.click() }, t('importCsv')),
        fileIn,
        h('button', { class: 'btn danger', onclick: deleteAll }, t('deleteAll'))),
      h('p', { class: 'note' }, t('homeScreenTip')),
      h('div', { class: 'actions' }, h('button', { class: 'btn plain', onclick: closeTop }, t('close'))),
    ]);
  }

  // ---------- shell ----------

  const TABS = [['timer', 'tabTimer', renderTimer], ['history', 'tabHistory', renderHistory], ['stats', 'tabStats', renderStats]];

  function render() {
    const view = $('#view');
    view.replaceChildren();
    // Screens append with view.append(); skip the null/false of optional parts.
    const append = view.append.bind(view);
    view.append = (...nodes) => append(...nodes.filter((n) => n != null && n !== false));
    const [, , fn] = TABS.find(([k]) => k === state.tab);
    fn(view);
    document.querySelectorAll('.tabbar button').forEach((b) => {
      const on = b.dataset.tab === state.tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', on ? 'page' : 'false');
    });
  }

  function buildTabbar() {
    const bar = $('#tabbar');
    bar.replaceChildren(...TABS.map(([k, label]) => h('button', {
      'data-tab': k,
      onclick: () => {
        if (k === 'history' && state.tab !== 'history') state.month = startOfMonth(Date.now());
        state.tab = k;
        render();
        window.scrollTo(0, 0);
      },
    }, icon(k), h('span', {}, t(label)))));
  }

  async function init() {
    document.title = t('appName');
    const [fasts, cheats, settings] = await Promise.all([DB.getAll('fasts'), DB.getAll('cheats'), DB.getAll('settings')]);
    state.fasts = fasts || [];
    state.cheats = new Set((cheats || []).map((c) => c.date));
    for (const s of settings || []) state.settings[s.key] = s.value;
    state.nextTarget = state.settings.defaultTargetHours;
    state.month = startOfMonth(Date.now());

    buildTabbar();
    render();

    setInterval(tick, 1000);
    // Coming back to the app (or a new day starting) refreshes everything.
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !sheets.length) render(); });

    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // Exposed only for automated tests.
  window.__fasting = { state, parseCSV, toCSV, validateFast, computeStats };

  init().catch((e) => {
    $('#view').textContent = `Could not open storage: ${e && e.message}`;
  });
})();
