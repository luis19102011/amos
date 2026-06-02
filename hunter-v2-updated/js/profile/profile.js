/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/profile/profile.js
 *  Sistema de perfil, home e missões.
 *
 *  Contém: Home_Streak, Home_Greeting, Home_Missions,
 *          Home_Weekly, Home_Card, Home_History,
 *          Home_Athletes, Home_Render, Actions, Splash, UI
 * ═══════════════════════════════════════════════
 */

'use strict';

const Home_Streak = {

  /**
   * Verifica e atualiza o streak ao abrir o app.
   * Compara a data do último treino com hoje.
   */
  checkOnOpen() {
    const lastDate  = WK_Data.load('hv2_streak_date', null);
    const saved     = WK_Data.load('hv2_streak', State.user.streak);
    const best      = WK_Data.load('hv2_best_streak', State.user.bestStreak);
    const total     = WK_Data.load('hv2_total_workouts', State.user.totalWorkouts);

    State.user.streak        = saved;
    State.user.bestStreak    = best;
    State.user.totalWorkouts = total;

    if (lastDate) {
      const last  = new Date(lastDate);
      const today = new Date();
      const diff  = Math.floor((today - last) / (1000 * 60 * 60 * 24));

      // Se passou mais de 1 dia sem treinar → quebra o streak
      if (diff > 1) {
        State.user.streak = 0;
        WK_Data.save('hv2_streak', 0);
      }
    }
  },

  /**
   * Chamado ao finalizar um treino.
   * Incrementa streak e atualiza localStorage.
   */
  onWorkoutDone() {
    const today      = new Date().toDateString();
    const lastDate   = WK_Data.load('hv2_streak_date', null);
    const lastStr    = lastDate ? new Date(lastDate).toDateString() : null;

    // Não conta 2x no mesmo dia
    if (lastStr === today) return;

    State.user.streak++;
    State.user.totalWorkouts++;

    if (State.user.streak > State.user.bestStreak) {
      State.user.bestStreak = State.user.streak;
      WK_Data.save('hv2_best_streak', State.user.bestStreak);
    }

    WK_Data.save('hv2_streak', State.user.streak);
    WK_Data.save('hv2_streak_date', new Date().toISOString());
    WK_Data.save('hv2_total_workouts', State.user.totalWorkouts);

    // Marca dia da semana no calendário e persiste
    const todayJS2 = new Date().getDay();
    const todayIdx = todayJS2 === 0 ? 6 : todayJS2 - 1;
    State.weekly.days[todayIdx] = true;
    Home_Streak._saveWeekDays(State.weekly.days);
  },

  /** Renderiza calendário de consistência — sempre 7 dias (Seg→Dom) */
  renderCalendar() {
    const cal = document.getElementById('weekCalendar');
    if (!cal) return;

    // Rótulos: Seg Ter Qua Qui Sex Sáb Dom
    const labels   = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
    const labelShort = ['S','T','Q','Q','S','S','D'];

    // Índice do dia atual no array Seg(0)→Dom(6)
    const todayJS  = new Date().getDay();               // 0=Dom..6=Sáb
    const todayIdx = todayJS === 0 ? 6 : todayJS - 1;  // converte para Seg=0

    // Reconstrói array a partir do localStorage para persistir corretamente
    const savedDays = this._loadWeekDays();
    State.weekly.days = savedDays;

    let doneDays = 0;

    cal.innerHTML = State.weekly.days.map((status, i) => {
      const isToday  = i === todayIdx;
      const isDone   = status === true;
      const isFuture = i > todayIdx;   // dias ainda por vir nesta semana
      if (isDone) doneDays++;

      let dotClass = 'week-day__dot';
      if (isDone)   dotClass += ' week-day__dot--done';
      if (isToday && !isDone) dotClass += ' week-day__dot--today';
      if (isToday &&  isDone) dotClass += ' week-day__dot--today week-day__dot--done-today';

      const inner = isDone ? '✓' : (isFuture ? '' : '·');

      return `<div class="week-day${isToday ? ' week-day--today' : ''}">
        <span class="week-day__label" title="${labels[i]}">${labelShort[i]}</span>
        <div class="${dotClass}">${inner}</div>
      </div>`;
    }).join('');

    // Chip de contagem
    const chip = document.getElementById('weeklyCount');
    if (chip) chip.textContent = `${doneDays}/7`;

    // Streak info
    this._renderStreakInfo();
  },

  /** Carrega estado dos 7 dias da semana atual do localStorage */
  _loadWeekDays() {
    try {
      const saved = JSON.parse(localStorage.getItem('hv2_week_days') || 'null');
      const savedWeek = localStorage.getItem('hv2_week_key');
      const currentWeek = this._getWeekKey();

      // Semana nova → reseta tudo para false (não null: mostramos · nos dias passados)
      if (savedWeek !== currentWeek || !saved || saved.length !== 7) {
        const fresh = Array(7).fill(false);
        this._saveWeekDays(fresh, currentWeek);
        return fresh;
      }
      return saved;
    } catch(e) {
      return Array(7).fill(false);
    }
  },

  /** Persiste estado dos 7 dias */
  _saveWeekDays(days, weekKey) {
    try {
      localStorage.setItem('hv2_week_days', JSON.stringify(days));
      localStorage.setItem('hv2_week_key', weekKey || this._getWeekKey());
    } catch(e) {}
  },

  /** Chave única por semana (ex: "2026-W22") */
  _getWeekKey() {
    const now  = new Date();
    const jan1 = new Date(now.getFullYear(), 0, 1);
    const week = Math.ceil(((now - jan1) / 86400000 + jan1.getDay() + 1) / 7);
    return `${now.getFullYear()}-W${week}`;
  },

  _renderStreakInfo() {
    const cur   = document.getElementById('streakCurrent');
    const best  = document.getElementById('streakBest');
    const total = document.getElementById('streakTotal');

    this._countUp(cur,   State.user.streak);
    this._countUp(best,  State.user.bestStreak);
    this._countUp(total, State.user.totalWorkouts);
  },

  _countUp(el, target, duration = 700) {
    if (!el) return;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(e * target).toLocaleString('pt-BR');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  5. HOME_GREETING — Saudação dinâmica                ║
   ║                                                      ║
   ║  COMO FUNCIONA:                                      ║
   ║  • Detecta o período do dia (manhã/tarde/noite)      ║
   ║  • Escolhe uma mensagem motivacional aleatória       ║
   ║  • Exibe o nome do usuário com destaque              ║
   ║                                                      ║
   ║  PARA ADICIONAR NOVAS MENSAGENS:                     ║
   ║  Edite os arrays MORNING, AFTERNOON e EVENING abaixo ║
   ╚══════════════════════════════════════════════════════╝ */
const Home_Greeting = {

  MORNING: [
    'Bom dia, Caçador. Hora de evoluir.',
    'A manhã é sua. Vá em frente.',
    'Novo dia, nova oportunidade de crescer.',
    'O treino de hoje define o amanhã.',
  ],
  AFTERNOON: [
    'Continue evoluindo, Caçador.',
    'Metade do dia ainda é sua.',
    'Foco. Disciplina. Evolução.',
    'Seu próximo treino te espera.',
  ],
  EVENING: [
    'A noite pertence aos fortes.',
    'Terminar o dia com disciplina é vitória.',
    'Hunters não descansam antes de evoluir.',
    'Um último esforço. Vale a pena.',
  ],

  render() {
    const motivEl = document.getElementById('greetingMotivation');
    const nameEl  = document.getElementById('greetingName');
    if (!motivEl || !nameEl) return;

    const hour = new Date().getHours();
    let pool;
    if (hour < 12)      pool = this.MORNING;
    else if (hour < 18) pool = this.AFTERNOON;
    else                pool = this.EVENING;

    const msg = pool[Math.floor(Math.random() * pool.length)];
    motivEl.textContent = msg;
    nameEl.textContent  = State.user.name.split(' ')[0]; // primeiro nome
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  6. HOME_MISSIONS — Missões fitness rápidas          ║
   ║                                                      ║
   ║  COMO ADICIONAR UMA NOVA MISSÃO:                     ║
   ║  Abra missions.json e adicione:                      ║
   ║  { "id":5, "icon":"🧘", "name":"Meditar 10 min",    ║
   ║    "desc":"Foco e clareza mental", "xp":25, "done":false }║
   ║                                                      ║
   ║  Ou adicione diretamente no State.missions acima.    ║
   ║                                                      ║
   ║  COMO FUNCIONA A PERSISTÊNCIA:                       ║
   ║  As missões são resetadas todo dia (por data).       ║
   ║  Chave: "hv2_missions_date" → guarda a data atual    ║
   ║  Chave: "hv2_missions_done" → IDs das missões feitas ║
   ╚══════════════════════════════════════════════════════╝ */
const Home_Missions = {

  /** Carrega estado das missões do LocalStorage */
  loadState() {
    const savedDate = WK_Data.load('hv2_missions_date', null);
    const today     = new Date().toDateString();

    // Novo dia → reseta missões
    if (savedDate !== today) {
      WK_Data.save('hv2_missions_date', today);
      WK_Data.save('hv2_missions_done', []);
      State.missions.forEach(m => m.done = false);
      return;
    }

    // Restaura estado
    const done = WK_Data.load('hv2_missions_done', []);
    State.missions.forEach(m => {
      m.done = done.includes(m.id);
    });
  },

  /** Salva estado das missões */
  saveState() {
    const done = State.missions.filter(m => m.done).map(m => m.id);
    WK_Data.save('hv2_missions_done', done);
  },

  /** Toggle de missão */
  toggle(id) {
    const m = State.missions.find(m => m.id === id);
    if (!m) return;

    const gaining = !m.done;
    m.done = !m.done;

    if (gaining) {
      State.user.xp += m.xp;
      WK_UI.showXP(m.xp);
      WK_UI.toast(`✅ Missão concluída! +${m.xp} XP`, 'success');
    } else {
      State.user.xp = Math.max(0, State.user.xp - m.xp);
    }

    this.saveState();
    this.render();
    Home_Card.renderXP();
  },

  /** Renderiza lista de missões */
  render() {
    const container = document.getElementById('quickMissions');
    if (!container) return;

    container.innerHTML = State.missions.map(m => `
      <div class="mission-item ${m.done ? 'mission-item--done' : ''}"
           onclick="Home_Missions.toggle(${m.id})">
        <div class="mission-item__check ${m.done ? 'mission-item__check--done' : ''}"></div>
        <span class="mission-item__icon">${m.icon}</span>
        <div class="mission-item__text">
          <span class="mission-item__name ${m.done ? 'mission-item__name--done' : ''}">${m.name}</span>
          <span class="mission-item__xp">+${m.xp} XP</span>
        </div>
      </div>`).join('');
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  7. HOME_WEEKLY — Resumo semanal                     ║
   ╚══════════════════════════════════════════════════════╝ */
const Home_Weekly = {

  render() {
    // Pega do histórico real se disponível
    const history = WK_Data.getHistory();
    const now     = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay()); // domingo passado
    weekStart.setHours(0, 0, 0, 0);

    const thisWeek = history.filter(w => new Date(w.date) >= weekStart);

    if (thisWeek.length > 0) {
      State.weekly.trainings   = thisWeek.length;
      State.weekly.volumeKg    = thisWeek.reduce((s, w) => s + (w.volume || 0), 0);
      State.weekly.xpGained    = thisWeek.reduce((s, w) => s + (w.xpEarned || 0), 0);
      State.weekly.totalMinutes = Math.round(
        thisWeek.reduce((s, w) => s + (w.duration || 0), 0) / 60000
      );
    }

    const { trainings, volumeKg, xpGained, totalMinutes } = State.weekly;

    this._set('wkTrainings', trainings);
    this._set('wkVolume',    volumeKg > 999
      ? `${(volumeKg/1000).toFixed(1)}k`
      : `${volumeKg}`);
    this._set('wkXP',    `+${xpGained}`);
    this._set('wkTime',  this._formatTime(totalMinutes));

    // Barra de evolução semanal (meta: 5 treinos)
    const goal    = 5;
    const pct     = Math.min(Math.round((trainings / goal) * 100), 100);
    const pctEl   = document.getElementById('evolutionPct');
    const fillEl  = document.getElementById('evolutionFill');
    if (pctEl)  pctEl.textContent = `${pct}%`;
    setTimeout(() => {
      if (fillEl) fillEl.style.width = `${pct}%`;
    }, 500);
  },

  _set(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  },

  _formatTime(mins) {
    if (mins < 60) return `${mins}min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h${m > 0 ? String(m).padStart(2,'0') : ''}`;
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  8. HOME_CARD — Card principal de progresso          ║
   ╚══════════════════════════════════════════════════════╝ */
const Home_Card = {

  render() {
    const { xp, xpToNextLevel, streak, level, rank } = State.user;

    // Valores com countUp
    this._countUp('pcXP',     xp);
    this._countUp('pcStreak', streak);
    this._countUp('pcLevel',  level);

    // XP numbers inline
    const cur = document.getElementById('pcXPCurrent');
    const nxt = document.getElementById('pcXPNext');
    if (cur) cur.textContent = xp;
    if (nxt) nxt.textContent = xpToNextLevel;

    // Rank (both old and new elements)
    const rankEl   = document.getElementById('rankLetter');
    const rankName = document.getElementById('rankName');
    if (rankEl)   rankEl.textContent   = rank;
    if (rankName) rankName.textContent = rank;

    // Hero streak pill
    const heroStreak = document.getElementById('heroStreakVal');
    if (heroStreak) heroStreak.textContent = streak;

    // pcStreak with fire
    const streakEl = document.getElementById('pcStreak');
    if (streakEl) streakEl.textContent = streak + '🔥';

    // pcWorkouts
    const wkEl = document.getElementById('pcWorkouts');
    if (wkEl) wkEl.textContent = WK_Data.getHistory().length;

    // XP bar
    this.renderXP();

    // Botão de começar treino — sub texto
    const lastW = WK_Data.getHistory().slice(-1)[0];
    const sub   = document.getElementById('startBtnSub');
    if (sub && lastW) {
      const d    = new Date(lastW.date);
      const diff = Math.floor((Date.now() - d) / (1000 * 60 * 60 * 24));
      if (diff === 0)      sub.textContent = 'Continue o embalo de hoje!';
      else if (diff === 1) sub.textContent = 'Ontem você treinou. E hoje?';
      else                 sub.textContent = `${diff} dias desde o último treino.`;
    }
  },

  renderXP() {
    const { xp, xpToNextLevel } = State.user;
    const pct = Math.min((xp / xpToNextLevel) * 100, 100);
    setTimeout(() => {
      const fill = document.getElementById('pcXPBar');
      if (fill) fill.style.width = `${pct}%`;
    }, 400);

    // XP labels no card
    const cur = document.getElementById('pcXPCurrent');
    const nxt = document.getElementById('pcXPNext');
    if (cur) cur.textContent = xp;
    if (nxt) nxt.textContent = xpToNextLevel;
  },

  _countUp(id, target, duration = 800) {
    const el = document.getElementById(id);
    if (!el) return;
    const start = performance.now();
    const step  = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(e * target).toLocaleString('pt-BR');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  8b. HOME_HISTORY — Último treino                    ║
   ╚══════════════════════════════════════════════════════╝ */
const Home_History = {
  render() {
    const history = WK_Data.getHistory();
    const card    = document.getElementById('homeHistoryCard');
    const el      = document.getElementById('homeLastWorkout');
    if (!card || !el) return;

    if (history.length === 0) { card.style.display = 'none'; return; }

    card.style.display = '';
    const last = history[history.length - 1];
    const dur  = WK_Timer.formatDuration(last.duration);
    const date = new Date(last.date).toLocaleDateString('pt-BR', {
      weekday: 'short', day: 'numeric', month: 'short'
    });

    el.innerHTML = `
      <div class="last-workout-item">
        <div class="last-workout-item__icon">🏋️</div>
        <div class="last-workout-item__info">
          <span class="last-workout-item__name">${last.name}</span>
          <span class="last-workout-item__meta">${date} · ${dur} · ${last.totalSeries} séries</span>
        </div>
        <span class="last-workout-item__xp">+${last.xpEarned} XP</span>
      </div>`;
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  9. HOME_RENDER — Renderizador central da Home       ║
   ║                                                      ║
   ║  COMO ADICIONAR NOVO CARD NA HOME:                   ║
   ║  1. Crie o HTML em #screen-home dentro de .home__scroll║
   ║  2. Crie a lógica em um novo módulo Home_X           ║
   ║  3. Chame Home_X.render() dentro de Home_Render.all()║
   ╚══════════════════════════════════════════════════════╝ */
/* ╔══════════════════════════════════════════════════════╗
   ║  9b. HOME_ATHLETES — Atletas sugeridos (mockados)    ║
   ║                                                      ║
   ║  COMO ADICIONAR ATLETAS REAIS:                       ║
   ║  Substitua ATHLETES_DATA por dados de uma API social ║
   ║  ou adicione novos atletas neste array.              ║
   ║                                                      ║
   ║  Cada atleta tem:                                    ║
   ║  • id: identificador único                           ║
   ║  • name: nome do atleta                              ║
   ║  • handle: @usuário                                  ║
   ║  • avatar: emoji ou inicial (fallback)               ║
   ║  • color: cor do avatar                              ║
   ║  • streak: dias de streak                            ║
   ║  • trainings: treinos este mês                       ║
   ║  • rank: rank atual                                  ║
   ║  • online: está online agora                         ║
   ║  • following: usuário já segue (persistido local)    ║
   ╚══════════════════════════════════════════════════════╝ */
const ATHLETES_DATA = [
  { id: 1, name: 'Ana Lima',     handle: '@analima',   avatar: 'AL', color: 'linear-gradient(135deg,#7c3aed,#c026d3)', streak: 34, trainings: 22, rank: 'A', online: true  },
  { id: 2, name: 'Carlos V.',    handle: '@carlosv',   avatar: 'CV', color: 'linear-gradient(135deg,#0369a1,#0891b2)', streak: 21, trainings: 18, rank: 'B', online: false },
  { id: 3, name: 'Juliana K.',   handle: '@jk_fit',    avatar: 'JK', color: 'linear-gradient(135deg,#d97706,#f59e0b)', streak: 47, trainings: 30, rank: 'S', online: true  },
  { id: 4, name: 'Rafael M.',    handle: '@rafa_iron', avatar: 'RM', color: 'linear-gradient(135deg,#16a34a,#4ade80)', streak: 12, trainings: 15, rank: 'B', online: true  },
  { id: 5, name: 'Priya S.',     handle: '@priyafit',  avatar: 'PS', color: 'linear-gradient(135deg,#db2777,#f43f5e)', streak: 60, trainings: 28, rank: 'S', online: false },
  { id: 6, name: 'Thiago B.',    handle: '@thiagob',   avatar: 'TB', color: 'linear-gradient(135deg,#4f46e5,#7c3aed)', streak: 8,  trainings: 10, rank: 'C', online: true  },
];

const Home_Athletes = {

  _following: new Set(),

  init() {
    const saved = JSON.parse(localStorage.getItem('hv2_following') || '[]');
    this._following = new Set(saved);
  },

  _saveFollowing() {
    localStorage.setItem('hv2_following', JSON.stringify([...this._following]));
  },

  toggleFollow(id) {
    if (this._following.has(id)) {
      this._following.delete(id);
    } else {
      this._following.add(id);
      WK_UI.toast(`✅ Seguindo atleta!`, 'success');
    }
    this._saveFollowing();
    this.render();
  },

  render() {
    const container = document.getElementById('athletesScroll');
    if (!container) return;

    container.innerHTML = ATHLETES_DATA.map(a => {
      const isFollowing = this._following.has(a.id);
      return `
        <div class="athlete-card" onclick="Home_Athletes.toggleFollow(${a.id})">
          <span class="athlete-card__badge">${a.rank}</span>
          <div class="athlete-card__avatar ${a.online ? 'athlete-card__avatar--online' : ''}"
               style="background: ${a.color}">
            ${a.avatar}
          </div>
          <div class="athlete-card__name">${a.name}</div>
          <div class="athlete-card__handle">${a.handle}</div>
          <div class="athlete-card__stats">
            <div class="athlete-card__stat">
              <span class="athlete-card__stat-val">${a.streak}🔥</span>
              <span class="athlete-card__stat-label">Streak</span>
            </div>
            <div class="athlete-card__stat">
              <span class="athlete-card__stat-val">${a.trainings}</span>
              <span class="athlete-card__stat-label">Treinos</span>
            </div>
          </div>
          <button class="athlete-card__follow-btn ${isFollowing ? 'athlete-card__follow-btn--following' : ''}"
                  onclick="event.stopPropagation(); Home_Athletes.toggleFollow(${a.id})">
            ${isFollowing ? '✓ Seguindo' : '+ Seguir'}
          </button>
        </div>`;
    }).join('');
  },
};

const Home_Render = {

  /** Renderiza todos os componentes da Home */
  all() {
    Home_Greeting.render();
    Home_Card.render();
    Home_Streak.renderCalendar();
    Home_Weekly.render();
    Home_Missions.render();
    Home_History.render();
    Home_Athletes.render();
    this._renderWeekDateRange();
  },

  _renderWeekDateRange() {
    const el = document.getElementById('weekDateRange');
    if (!el) return;
    const now  = new Date();
    const dow  = now.getDay();
    const sun  = new Date(now); sun.setDate(now.getDate() - dow);
    const sat  = new Date(sun); sat.setDate(sun.getDate() + 6);
    const fmt  = d => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
    el.textContent = `${fmt(sun)} – ${fmt(sat)}`;
  },
};

/* UI está declarado em js/core/utils.js (inclui renderHome helpers) */

/* ╔══════════════════════════════════════════════════════╗
   ║  9b. ACTIONS — Ações globais                         ║
   ╚══════════════════════════════════════════════════════╝ */
const Actions = {
  toggleMission(id) { Home_Missions.toggle(id); },

  startWorkout() { Router.goTo('workout'); },

  addXP(amount) {
    State.user.xp += amount;
    if (State.user.xp >= State.user.xpToNextLevel) {
      State.user.level++;
      State.user.xp -= State.user.xpToNextLevel;
      WK_UI.toast(`🎉 Level UP! Agora você é nível ${State.user.level}!`, 'success');
    }
    Home_Card.renderXP();
  },
};

/* ╔══════════════════════════════════════════════════════╗
   ║  10. SPLASH                                          ║
   ╚══════════════════════════════════════════════════════╝ */
const Splash = {
  init() {
    const splash = document.getElementById('splash');
    // Reduzido de 2200ms → 700ms: mostra identidade visual sem travar login
    setTimeout(() => {
      splash.classList.add('fade-out');
      // Reduzido de 650ms → 350ms: transição de saída mais ágil
      setTimeout(async () => {
        splash.classList.add('hidden');
        // Firebase cuida de mostrar auth ou app conforme sessão ativa
        if (typeof initFirebase === 'function') {
          await initFirebase();
        } else {
          // Fallback offline sem Firebase
          document.getElementById('app')?.classList.remove('hidden');
          App.boot();
        }
      }, 350);
    }, 700);
  },
};

/* ══════════════════════════════════════════════════════
   ██╗    ██╗ ██████╗ ██████╗ ██╗  ██╗ ██████╗ ██╗   ██╗████████╗
   ██║    ██║██╔═══██╗██╔══██╗██║ ██╔╝██╔═══██╗██║   ██║╚══██╔══╝
   ██║ █╗ ██║██║   ██║██████╔╝█████╔╝ ██║   ██║██║   ██║   ██║
   ██║███╗██║██║   ██║██╔══██╗██╔═██╗ ██║   ██║██║   ██║   ██║
   ╚███╔███╔╝╚██████╔╝██║  ██║██║  ██╗╚██████╔╝╚██████╔╝   ██║
    ╚══╝╚══╝  ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝ ╚═════╝  ╚═════╝    ╚═╝
   MÓDULO DE TREINO — (preservado da Etapa 2)
══════════════════════════════════════════════════════ */

/* ╔══════════════════════════════════════════════════════╗
   ║  11. WK_DATA — LocalStorage e Persistência           ║
   ╚══════════════════════════════════════════════════════╝ */
