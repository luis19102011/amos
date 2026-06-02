/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/core/storage.js
 *  Abstração do localStorage.
 *
 *  COMO USAR:
 *    Storage.save('minha_chave', { dado: 1 })
 *    Storage.load('minha_chave', valorPadrão)
 *    Storage.remove('minha_chave')
 *
 *  TODAS as chaves do app ficam em KEYS.
 *  Nunca use localStorage diretamente fora daqui.
 * ═══════════════════════════════════════════════
 */

'use strict';

const Storage = {

  /* ── Chaves centralizadas ─────────────────── */
  KEYS: {
    HISTORY:    'hv2_history',
    PRS:        'hv2_prs',
    DRAFT:      'hv2_draft',
    STREAK:     'hv2_streak',
    STREAK_DATE:'hv2_streak_date',
    BEST_STREAK:'hv2_best_streak',
    TOTAL_WK:   'hv2_total_workouts',
    FB_PROFILE: 'hv2_fb_profile',
  },

  /* ── Operações genéricas ──────────────────── */
  save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch(e) {}
  },

  load(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch(e) { return fallback; }
  },

  remove(key) {
    try { localStorage.removeItem(key); } catch(e) {}
  },
};

/**
 * WK_Data mantém retrocompatibilidade com app.js existente.
 * Delega para Storage internamente.
 *
 * COMO USAR:
 *   WK_Data.getHistory()
 *   WK_Data.addToHistory(workout)
 *   WK_Data.getPRs()
 *   WK_Data.checkAndUpdatePR(id, weight, reps)
 */
const WK_Data = {
  KEYS: Storage.KEYS,

  save(key, value)           { Storage.save(key, value); },
  load(key, fallback = null) { return Storage.load(key, fallback); },
  remove(key)                { Storage.remove(key); },

  getHistory()          { return Storage.load(Storage.KEYS.HISTORY, []); },
  saveHistory(history)  { Storage.save(Storage.KEYS.HISTORY, history); },

  addToHistory(workout) {
    const history = this.getHistory();
    history.push(workout);
    if (history.length > 50) history.splice(0, history.length - 50);
    this.saveHistory(history);
  },

  getPRs() { return Storage.load(Storage.KEYS.PRS, {}); },

  checkAndUpdatePR(exerciseId, weight, reps) {
    const prs   = this.getPRs();
    const value = weight * reps;
    const best  = prs[exerciseId] ? prs[exerciseId].value : 0;
    if (value > best) {
      prs[exerciseId] = { weight, reps, value, date: Date.now() };
      Storage.save(Storage.KEYS.PRS, prs);
      return true;
    }
    return false;
  },

  getPR(exerciseId) { return this.getPRs()[exerciseId] || null; },

  saveDraft(wkState) { Storage.save(Storage.KEYS.DRAFT, wkState); },
  loadDraft()        { return Storage.load(Storage.KEYS.DRAFT, null); },
  clearDraft()       { Storage.remove(Storage.KEYS.DRAFT); },

  _exercisesCache: null,
  async getExercises() {
    if (this._exercisesCache) return this._exercisesCache;
    try {
      const res  = await fetch('exercises.json');
      const data = await res.json();
      this._exercisesCache = data.exercises || [];
    } catch(e) {
      this._exercisesCache = [
        { id:'e001', name:'Flexão',      category:'peito',  muscles:['peitoral'],     xp:10, icon:'💪' },
        { id:'e002', name:'Barra Fixa',  category:'costas', muscles:['latíssimo'],    xp:15, icon:'🏋️' },
        { id:'e003', name:'Agachamento', category:'pernas', muscles:['quadríceps'],   xp:12, icon:'🦵' },
        { id:'e004', name:'Supino',      category:'peito',  muscles:['peitoral'],     xp:12, icon:'💪' },
        { id:'e005', name:'Corrida',     category:'cardio', muscles:['corpo inteiro'],xp:20, icon:'🏃' },
      ];
    }
    return this._exercisesCache;
  },
};
