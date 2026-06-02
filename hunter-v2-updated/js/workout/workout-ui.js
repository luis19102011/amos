/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/workout/workout-ui.js
 *  Renderização e feedback visual do treino.
 *
 *  Contém: WK_UI
 *  Tudo que toca no DOM durante o treino fica aqui.
 * ═══════════════════════════════════════════════
 */

'use strict';

const WK_UI = {
  showView(viewName) {
    const views = { select:'wkViewSelect', active:'wkViewActive', rest:'wkViewRest', summary:'wkViewSummary' };
    Object.values(views).forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('wk-view--hidden');
    });
    const target = document.getElementById(views[viewName]);
    if (target) target.classList.remove('wk-view--hidden');

    const topbar    = document.getElementById('mainTopbar');
    const bottomNav = document.getElementById('bottomNav');
    const isFullscreen = (viewName === 'active' || viewName === 'rest' || viewName === 'summary');
    if (topbar)    topbar.classList.toggle('topbar--hidden', isFullscreen);
    if (bottomNav) bottomNav.classList.toggle('bottom-nav--hidden', isFullscreen);
    const workoutScreen = document.getElementById('screen-workout');
    if (workoutScreen) workoutScreen.classList.toggle('screen--fullscreen', isFullscreen);
  },

  renderExercises() {
    const container = document.getElementById('wktExercises');
    if (!container) return;
    container.innerHTML = WK_State.exercises.map((ex, exIdx) => WK_UI.buildExerciseCard(ex, exIdx)).join('');
    const bar = document.getElementById('wktProgressBar');
    if (bar) bar.style.width = `${WK_State.getProgress() * 100}%`;
    WK_UI._bindCardEvents(container);
  },

  buildExerciseCard(ex, exIdx) {
    const pr      = WK_Data.getPR(ex.exerciseData.id);
    const prBadge = pr ? `<span class="wkt-ex-card__pr">PR ${pr.weight}kg × ${pr.reps}</span>` : '';
    const setsRows = ex.sets.map((s, sIdx) => {
      const isDone  = s.done;
      const isReady = !isDone && WK_UI._isReady(s);
      const checkSVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16"><polyline points="20 6 9 17 4 12"/></svg>`;
      return `
      <div class="wkt-set-row ${isDone ? 'wkt-set-row--done' : ''}" data-ex="${exIdx}" data-set="${sIdx}">
        <span class="wkt-set-num">${sIdx + 1}</span>
        <input class="wkt-input" type="number" inputmode="decimal" placeholder="kg"
               value="${s.weight}" data-field="weight" data-ex="${exIdx}" data-set="${sIdx}" ${isDone ? 'disabled' : ''} />
        <input class="wkt-input" type="number" inputmode="numeric" placeholder="reps"
               value="${s.reps}" data-field="reps" data-ex="${exIdx}" data-set="${sIdx}" ${isDone ? 'disabled' : ''} />
        <button class="wkt-done-btn ${isDone ? 'wkt-done-btn--done' : isReady ? 'wkt-done-btn--ready' : ''}"
                data-action="done-set" data-ex="${exIdx}" data-set="${sIdx}" ${isDone ? 'disabled' : ''}>
          ${checkSVG}
        </button>
      </div>`;
    }).join('');

    return `
      <div class="wkt-ex-card" id="wkt-card-${exIdx}">
        <div class="wkt-ex-card__head">
          <div class="wkt-ex-card__icon">${ex.exerciseData.icon || '💪'}</div>
          <div class="wkt-ex-card__info">
            <span class="wkt-ex-card__name">${ex.exerciseData.name}</span>
            <span class="wkt-ex-card__meta">${ex.exerciseData.category}${ex.exerciseData.muscles?.[0] ? ' · ' + ex.exerciseData.muscles[0] : ''}</span>
          </div>
          ${prBadge}
          <button class="wkt-ex-card__delete" data-action="del-ex" data-ex="${exIdx}" aria-label="Remover">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
              <path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
            </svg>
          </button>
        </div>
        <div class="wkt-sets-head"><span>#</span><span>Peso</span><span>Reps</span><span></span></div>
        ${setsRows}
        <button class="wkt-add-set" data-action="add-set" data-ex="${exIdx}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Adicionar Série
        </button>
      </div>`;
  },
  _isReady(s) { return s.weight !== '' && s.reps !== ''; },

  _bindCardEvents(container) {
    container.querySelectorAll('.wkt-input').forEach(inp => {
      // input event for instant feedback, change for autosave
      inp.addEventListener('input', (e) => {
        const el = e.target;
        WK_UI._refreshDoneBtn(parseInt(el.dataset.ex), parseInt(el.dataset.set));
      });
      inp.addEventListener('change', (e) => {
        const el = e.target;
        WK_State.updateSet(parseInt(el.dataset.ex), parseInt(el.dataset.set), el.dataset.field, el.value);
        WK_UI._refreshDoneBtn(parseInt(el.dataset.ex), parseInt(el.dataset.set));
      });
    });
  },

  _refreshDoneBtn(exIdx, setIdx) {
    const s   = WK_State.exercises[exIdx]?.sets[setIdx];
    const btn = document.querySelector(`[data-action="done-set"][data-ex="${exIdx}"][data-set="${setIdx}"]`);
    if (!btn || !s || s.done) return;
    // Read live values from DOM for instant response
    const wInp = document.querySelector(`.wkt-input[data-field="weight"][data-ex="${exIdx}"][data-set="${setIdx}"]`);
    const rInp = document.querySelector(`.wkt-input[data-field="reps"][data-ex="${exIdx}"][data-set="${setIdx}"]`);
    const liveReady = (wInp?.value || s.weight) !== '' && (rInp?.value || s.reps) !== '';
    btn.classList.toggle('wkt-done-btn--ready', liveReady);
  },

  flashSetDone(exIdx, setIdx) {
    const row = document.querySelector(`.wkt-set-row[data-ex="${exIdx}"][data-set="${setIdx}"]`);
    if (!row) return;
    row.classList.add('wkt-set-row--done', 'wkt-set-row--flash');
    setTimeout(() => row.classList.remove('wkt-set-row--flash'), 500);
    const btn = row.querySelector('.wkt-done-btn');
    if (btn) {
      btn.classList.remove('wkt-done-btn--ready');
      btn.classList.add('wkt-done-btn--done');
      btn.disabled = true;
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16"><polyline points="20 6 9 17 4 12"/></svg>`;
    }
    const numEl = row.querySelector('.wkt-set-num');
    if (numEl) numEl.style.color = 'var(--success)';
    row.querySelectorAll('.wkt-input').forEach(i => i.disabled = true);
  },

  showXP(amount) {
    const el = document.getElementById('xpPopup');
    if (!el) return;
    el.textContent = `+${amount} XP`;
    el.classList.remove('xp-popup--hide');
    el.classList.add('xp-popup--show');
    clearTimeout(el._t);
    el._t = setTimeout(() => {
      el.classList.remove('xp-popup--show');
      el.classList.add('xp-popup--hide');
      setTimeout(() => el.classList.remove('xp-popup--hide'), 200);
    }, 1000);
  },

  toast(message, type = '') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type ? 'toast--'+type : ''}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  },

  renderHistoryList() {
    const list    = document.getElementById('wkHistoryList');
    const section = document.getElementById('wkHistorySection');
    if (!list) return;
    const history = WK_Data.getHistory();
    if (history.length === 0) { if(section) section.style.display = 'none'; return; }
    if(section) section.style.display = '';
    list.innerHTML = [...history].reverse().slice(0, 10).map(w => {
      const date = new Date(w.date).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
      return `
      <div class="wk-history-item">
        <span class="wk-history-item__name">${w.name}</span>
        <div class="wk-history-item__meta">
          <span>${date}</span>
          <span>${WK_Timer.formatDuration(w.duration)}</span>
          <span>${w.totalSeries} séries</span>
          ${w.volume ? `<span>${w.volume}kg</span>` : ''}
        </div>
      </div>`;
    }).join('');
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  15. WK_PICKER — Modal de seleção de exercício       ║
   ╚══════════════════════════════════════════════════════╝ */
const WK_Picker = {
  _exercises: [], _filtered: [], _activeFilter: 'todos',

  async open() {
    this._exercises = await WK_Data.getExercises();
    this._filtered  = [...this._exercises];
    document.getElementById('exercisePickerOverlay').classList.add('modal-overlay--visible');
    this._renderFilters();
    this._renderList();
    setTimeout(() => { document.getElementById('exerciseSearch')?.focus(); }, 300);
  },

  close() {
    document.getElementById('exercisePickerOverlay').classList.remove('modal-overlay--visible');
    const inp = document.getElementById('exerciseSearch');
    if (inp) inp.value = '';
    this._activeFilter = 'todos';
    this._filtered = [...this._exercises];
  },

  _renderFilters() {
    const container = document.getElementById('exerciseCategoryFilter');
    if (!container) return;
    const categories = ['todos', ...new Set(this._exercises.map(e => e.category))];
    container.innerHTML = categories.map(cat => `
      <button class="filter-chip ${cat === this._activeFilter ? 'filter-chip--active' : ''}" data-cat="${cat}">${cat}</button>`).join('');
    container.querySelectorAll('.filter-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        this._activeFilter = btn.dataset.cat;
        this._applyFilter();
        container.querySelectorAll('.filter-chip').forEach(b => b.classList.remove('filter-chip--active'));
        btn.classList.add('filter-chip--active');
      });
    });
  },

  _renderList() {
    const list = document.getElementById('exercisePickerList');
    if (!list) return;
    if (this._filtered.length === 0) {
      list.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:32px;font-size:.85rem">Nenhum exercício encontrado</p>';
      return;
    }
    list.innerHTML = this._filtered.map(ex => `
      <div class="ex-pick-item" data-exid="${ex.id}">
        <div class="ex-pick-icon">${ex.icon || '💪'}</div>
        <div class="ex-pick-info">
          <span class="ex-pick-name">${ex.name}</span>
          <span class="ex-pick-meta">${ex.category} · ${ex.muscles?.[0] || ''}</span>
        </div>
        <span class="ex-pick-xp">+${ex.xp} XP</span>
      </div>`).join('');

    list.querySelectorAll('.ex-pick-item').forEach(item => {
      item.addEventListener('click', () => {
        const ex = this._exercises.find(e => e.id === item.dataset.exid);
        if (ex) {
          WK_State.addExercise(ex);
          WK_UI.renderExercises();
          this.close();
          setTimeout(() => {
            const card = document.getElementById(`wkt-card-${WK_State.exercises.length - 1}`);
            if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 100);
        }
      });
    });
  },

  _applyFilter() {
    const query = (document.getElementById('exerciseSearch')?.value || '').toLowerCase();
    const cat   = this._activeFilter;
    this._filtered = this._exercises.filter(ex =>
      (cat === 'todos' || ex.category === cat) && ex.name.toLowerCase().includes(query)
    );
    this._renderList();
  },

  initSearch() {
    const inp = document.getElementById('exerciseSearch');
    if (inp) inp.addEventListener('input', () => this._applyFilter());
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  16. WK_ACTIONS — Interações do Treino               ║
   ╚══════════════════════════════════════════════════════╝ */
