/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/workout/workout-engine.js
 *  Lógica central do treino (sem DOM).
 *
 *  Contém: WK_State, WK_Timer, WK_Actions
 *  NÃO modifique o DOM aqui — use WK_UI para isso.
 * ═══════════════════════════════════════════════
 */

'use strict';

const WK_State = {
  active: false, startTime: null, name: '', exercises: [],

  begin(name = 'Treino Livre') {
    this.active = true; this.startTime = Date.now();
    this.name = name; this.exercises = [];
  },

  addExercise(exData) {
    this.exercises.push({ exerciseData: exData, sets: [{ weight:'', reps:'', done:false }] });
    this._autosave();
  },

  removeExercise(exIndex) { this.exercises.splice(exIndex, 1); this._autosave(); },

  addSet(exIndex) {
    const ex = this.exercises[exIndex]; if (!ex) return;
    const last = ex.sets[ex.sets.length - 1];
    ex.sets.push({ weight: last.weight, reps: last.reps, done: false });
    this._autosave();
  },

  removeSet(exIndex, setIndex) {
    const ex = this.exercises[exIndex];
    if (!ex || ex.sets.length <= 1) return;
    ex.sets.splice(setIndex, 1); this._autosave();
  },

  updateSet(exIndex, setIndex, field, value) {
    const s = this.exercises[exIndex]?.sets[setIndex]; if (!s) return;
    s[field] = value; this._autosave();
  },

  markSetDone(exIndex, setIndex) {
    const s = this.exercises[exIndex]?.sets[setIndex]; if (!s) return;
    s.done = true; this._autosave();
  },

  getProgress() {
    let total = 0, done = 0;
    this.exercises.forEach(ex => ex.sets.forEach(s => { total++; if (s.done) done++; }));
    return total === 0 ? 0 : done / total;
  },

  calcXP() {
    let xp = 0;
    this.exercises.forEach(ex => {
      const base = ex.exerciseData.xp || 10;
      const done = ex.sets.filter(s => s.done).length;
      xp += base * done;
    });
    return xp;
  },

  calcVolume() {
    let vol = 0;
    this.exercises.forEach(ex => {
      ex.sets.forEach(s => {
        if (s.done && s.weight && s.reps)
          vol += parseFloat(s.weight || 0) * parseFloat(s.reps || 0);
      });
    });
    return Math.round(vol);
  },

  _autosave() {
    if (!this.active) return;
    WK_Data.saveDraft({ name: this.name, startTime: this.startTime, exercises: this.exercises });
  },

  reset() {
    this.active = false; this.startTime = null;
    this.name = ''; this.exercises = [];
    WK_Data.clearDraft();
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  13. WK_TIMER — Cronômetro e Timer de Descanso       ║
   ╚══════════════════════════════════════════════════════╝ */


const WK_Timer = {
  _workoutInterval: null, _restInterval: null,
  _restRemaining: 0, _restTotal: 0, _onRestEnd: null,

  startWorkout() {
    this._workoutInterval = setInterval(() => {
      const el = document.getElementById('wktTimer');
      if (!el || !WK_State.startTime) return;
      el.textContent = this.formatDuration(Date.now() - WK_State.startTime);
    }, 1000);
  },

  stopWorkout() { clearInterval(this._workoutInterval); this._workoutInterval = null; },

  startRest(seconds, nextExName, onEnd) {
    this._restRemaining = seconds; this._restTotal = seconds; this._onRestEnd = onEnd;
    WK_UI.showView('rest');
    document.getElementById('wkrNextExName').textContent = nextExName || '—';
    this._tickRest();
    this._restInterval = setInterval(() => {
      this._restRemaining--;
      if (this._restRemaining <= 0) {
        this.stopRest();
        if (this._onRestEnd) this._onRestEnd();
      } else { this._tickRest(); }
    }, 1000);
  },

  stopRest() { clearInterval(this._restInterval); this._restInterval = null; this._restRemaining = 0; },

  addRestTime(seconds) { this._restRemaining += seconds; this._restTotal += seconds; this._tickRest(); },

  _tickRest() {
    const timeEl = document.getElementById('wkrTime');
    if (timeEl) timeEl.textContent = this._restRemaining;
    const circle = document.getElementById('wkrCircle');
    const fraction = this._restTotal > 0 ? this._restRemaining / this._restTotal : 1;
    if (circle) {
      circle.style.strokeDashoffset = 314 * (1 - fraction);
      // Color shifts from purple → orange → red as time runs low
      if (fraction > 0.4) {
        circle.style.stroke = 'url(#restGrad)';
      } else if (fraction > 0.15) {
        circle.style.stroke = '#f97316';
      } else {
        circle.style.stroke = '#ef4444';
      }
    }
    // Pulse time display when low
    if (timeEl) {
      timeEl.style.color = fraction <= 0.15 ? '#ef4444' : fraction <= 0.4 ? '#f97316' : '';
    }
  },

  formatDuration(ms) {
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2,'0')}m`;
    return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  14. WK_UI — Renderização e Feedback Visual          ║
   ╚══════════════════════════════════════════════════════╝ */


const WK_Actions = {
  begin(name) {
    WK_State.begin(name);
    WK_UI.showView('active');
    document.getElementById('wktWorkoutName').textContent = name;
    WK_Timer.startWorkout();
    if (WK_State.exercises.length === 0) setTimeout(() => WK_Picker.open(), 300);
  },

  onDoneSet(exIdx, setIdx) {
    const ex = WK_State.exercises[exIdx];
    const s  = ex?.sets[setIdx];
    if (!s || s.done) return;

    WK_State.markSetDone(exIdx, setIdx);
    WK_UI.flashSetDone(exIdx, setIdx);

    const w   = parseFloat(s.weight) || 0;
    const r   = parseFloat(s.reps)   || 0;
    const isPR = w > 0 && r > 0 && WK_Data.checkAndUpdatePR(ex.exerciseData.id, w, r);
    if (isPR) {
      WK_UI.toast(`🏅 Novo PR em ${ex.exerciseData.name}!`, 'pr');
      const card  = document.getElementById(`wkt-card-${exIdx}`);
      const badge = card?.querySelector('.wkt-ex-card__pr');
      if (badge) badge.textContent = `PR ${w}kg × ${r}`;
      else {
        const info = card?.querySelector('.wkt-ex-card__info');
        if (info) info.insertAdjacentHTML('afterend', `<span class="wkt-ex-card__pr">PR ${w}kg × ${r}</span>`);
      }
    }

    const xpGain = ex.exerciseData.xp || 10;
    WK_UI.showXP(xpGain);
    Actions.addXP(xpGain);

    const bar = document.getElementById('wktProgressBar');
    if (bar) bar.style.width = `${WK_State.getProgress() * 100}%`;

    const nextEx = WK_State.exercises[exIdx + 1]?.exerciseData?.name || ex.exerciseData.name;
    WK_Timer.startRest(60, nextEx, () => {
      WK_UI.showView('active');
      WK_UI.toast('✅ Descanso finalizado!', 'success');
    });
  },

  cancel() {
    if (WK_State.exercises.length > 0) {
      if (!confirm('Cancelar treino? O progresso será perdido.')) return;
    }
    WK_Timer.stopWorkout();
    WK_Timer.stopRest();
    WK_State.reset();
    WK_UI.showView('select');
    WK_UI.renderHistoryList();
  },

  finish() {
    const totalSeries = WK_State.exercises.reduce((acc, ex) => acc + ex.sets.filter(s => s.done).length, 0);
    if (totalSeries === 0) { WK_UI.toast('Complete ao menos 1 série para finalizar!', ''); return; }

    WK_Timer.stopWorkout();
    WK_Timer.stopRest();

    const duration = Date.now() - WK_State.startTime;
    const xpEarned = WK_State.calcXP();
    const volume   = WK_State.calcVolume();

    const record = {
      name: WK_State.name, date: Date.now(),
      duration, xpEarned, volume, totalSeries,
      exercises: WK_State.exercises.map(ex => ({
        name: ex.exerciseData.name,
        sets: ex.sets.filter(s => s.done).map(s => ({ weight: s.weight, reps: s.reps })),
      })),
    };
    WK_Data.addToHistory(record);

    // ── Streak: atualiza ao finalizar treino ──
    Home_Streak.onWorkoutDone();

    // Missão "completar treino" → marca automaticamente
    const missionTreino = State.missions.find(m => m.id === 1);
    if (missionTreino && !missionTreino.done) {
      missionTreino.done = true;
      Home_Missions.saveState();
      State.user.xp += missionTreino.xp;
    }

    WK_Summary.show(record);
    WK_State.reset();
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  17. WK_SUMMARY — Resumo pós-treino                  ║
   ╚══════════════════════════════════════════════════════╝ */


/* ── Templates e inicializador ─────────────────────── */

const WK_TEMPLATES = [
  { name: 'Peito & Tríceps', icon: '💪', exercises: ['e001','e004','e009','e014'] },
  { name: 'Costas & Bíceps', icon: '🏋️', exercises: ['e002','e006','e008','e013'] },
  { name: 'Pernas',          icon: '🦵', exercises: ['e003','e012'] },
  { name: 'Core & Cardio',   icon: '🔥', exercises: ['e005','e010','e011','e015'] },
  { name: 'Ombros',          icon: '🙆', exercises: ['e007'] },
  { name: 'Full Body',       icon: '⚡', exercises: ['e001','e002','e003','e007'] },
];

const Workout = {
  onEnterScreen() {
    if (WK_State.active) { WK_UI.showView('active'); return; }
    WK_UI.showView('select');
    Workout._renderTemplates();
    WK_UI.renderHistoryList();
  },

  async _renderTemplates() {
    const grid = document.getElementById('wkTemplateGrid');
    if (!grid) return;
    grid.innerHTML = WK_TEMPLATES.map((t, i) => `
      <button class="wk-template-card" data-template="${i}">
        <span class="wk-template-card__icon">${t.icon}</span>
        <span class="wk-template-card__name">${t.name}</span>
        <span class="wk-template-card__info">${t.exercises.length} exercícios</span>
      </button>`).join('');

    grid.querySelectorAll('.wk-template-card').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tpl       = WK_TEMPLATES[parseInt(btn.dataset.template)];
        const exercises = await WK_Data.getExercises();
        WK_Actions.begin(tpl.name);
        tpl.exercises.forEach(id => {
          const ex = exercises.find(e => e.id === id);
          if (ex) WK_State.addExercise(ex);
        });
        WK_UI.renderExercises();
      });
    });
  },

  init() {
    document.getElementById('wkCustomBtn')?.addEventListener('click', () => WK_Actions.begin('Treino Livre'));
    document.getElementById('wkHistoryBtn')?.addEventListener('click', () => {
      const s = document.getElementById('wkHistorySection');
      if (s) s.style.display = s.style.display === 'none' ? '' : 'none';
    });
    document.getElementById('wkCancelBtn')?.addEventListener('click', WK_Actions.cancel);
    document.getElementById('wkFinishBtn')?.addEventListener('click', WK_Actions.finish);
    document.getElementById('wktAddExercise')?.addEventListener('click', () => WK_Picker.open());
    document.getElementById('exercisePickerClose')?.addEventListener('click', () => WK_Picker.close());
    document.getElementById('exercisePickerOverlay')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) WK_Picker.close();
    });
    WK_Picker.initSearch();
    document.getElementById('wkrSkip')?.addEventListener('click', () => { WK_Timer.stopRest(); WK_UI.showView('active'); });
    document.getElementById('wkrAdd')?.addEventListener('click',  () => WK_Timer.addRestTime(15));
    document.getElementById('wksDoneBtn')?.addEventListener('click', () => {
      WK_UI.showView('select');
      WK_UI.renderHistoryList();
      Router.goTo('home');
    });
    document.getElementById('wktExercises')?.addEventListener('click', (e) => {
      const btn    = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const exIdx  = parseInt(btn.dataset.ex);
      const setIdx = parseInt(btn.dataset.set);
      if (action === 'done-set')  WK_Actions.onDoneSet(exIdx, setIdx);
      else if (action === 'add-set') { WK_State.addSet(exIdx);       WK_UI.renderExercises(); }
      else if (action === 'del-ex')  { WK_State.removeExercise(exIdx); WK_UI.renderExercises(); WK_UI.toast('Exercício removido', ''); }
    });

    // Gradient SVG do timer de descanso
    const svg = document.querySelector('.wkr-svg');
    if (svg) {
      svg.insertAdjacentHTML('afterbegin', `<defs>
        <linearGradient id="restGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#a855f7"/><stop offset="100%" stop-color="#7c3aed"/>
        </linearGradient>
      </defs>`);
    }

    // Botão startWorkout da home
    document.getElementById('startWorkout')?.addEventListener('click', Actions.startWorkout);
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  19. APP — Boot principal                            ║
   ╚══════════════════════════════════════════════════════╝ */

/* ╔══════════════════════════════════════════════════════╗
   ║  18b. PROFILE — Sistema de Perfil Premium (Etapa 4) ║
   ║                                                      ║
   ║  SISTEMA DE RANKS:                                   ║
   ║  Bronze  → 0–9  treinos (ou nível 0–4)              ║
   ║  Prata   → 10–24 treinos (ou nível 5–9)             ║
   ║  Ouro    → 25–49 treinos (ou nível 10–19)           ║
   ║  Elite   → 50–99 treinos (ou nível 20–39)           ║
   ║  Monarch → 100+ treinos  (ou nível 40+)             ║
   ║                                                      ║
   ║  COMO ADICIONAR NOVAS CONQUISTAS:                    ║
   ║  Adicione um objeto em Profile.ACHIEVEMENTS:         ║
   ║  { id:'ach_X', icon:'🏆', name:'Nome',              ║
   ║    desc:'Descrição', check: () => condição boolean } ║
   ║                                                      ║
   ║  PERSISTÊNCIA DE DADOS:                              ║
   ║  • Foto de perfil → hv2_profile_photo (base64)      ║
   ║  • Nome e bio     → hv2_profile_info (JSON)          ║
   ║  • Demais dados   → calculados do histórico real     ║
   ╚══════════════════════════════════════════════════════╝ */
