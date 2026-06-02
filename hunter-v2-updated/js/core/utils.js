/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/core/utils.js
 *  Utilitários globais reutilizáveis.
 *
 *  COMO ADICIONAR NOVO UTILITÁRIO:
 *  - Adicione um método no objeto Utils
 *  - Ou exporte uma função simples no final
 *  - Mantenha funções puras (sem efeitos colaterais)
 * ═══════════════════════════════════════════════
 */

'use strict';

const Utils = {

  /* ── Tempo ────────────────────────────────── */

  /**
   * Converte timestamp Firestore ou ms para texto relativo.
   * Ex: "agora", "5min", "2h", "3d"
   */
  timeAgo(ts) {
    if (!ts) return 'agora';
    const secs = Math.floor((Date.now() - (ts.seconds ? ts.seconds * 1000 : ts)) / 1000);
    if (secs < 60)    return 'agora';
    if (secs < 3600)  return `${Math.floor(secs / 60)}min`;
    if (secs < 86400) return `${Math.floor(secs / 3600)}h`;
    return `${Math.floor(secs / 86400)}d`;
  },

  /**
   * Formata duração em ms para string legível.
   * Ex: 3700000 → "1h1min"
   */
  fmtDuration(ms) {
    if (!ms) return '0min';
    const m = Math.floor(ms / 60000);
    return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? m % 60 + 'min' : ''}` : `${m}min`;
  },

  /**
   * Retorna cor de avatar baseada no UID.
   * Determinístico — mesmo UID → mesma cor.
   */
  avatarColor(uid) {
    const gradients = [
      'linear-gradient(135deg,#7c3aed,#c026d3)',
      'linear-gradient(135deg,#0369a1,#0891b2)',
      'linear-gradient(135deg,#d97706,#f59e0b)',
      'linear-gradient(135deg,#16a34a,#4ade80)',
      'linear-gradient(135deg,#db2777,#f43f5e)',
      'linear-gradient(135deg,#4f46e5,#7c3aed)',
    ];
    return gradients[(uid?.charCodeAt(0) || 0) % gradients.length];
  },

  /**
   * Gera iniciais de um nome.
   * Ex: "Sung Jin-Woo" → "SJ"
   */
  initials(name, len = 2) {
    return (name || 'H').slice(0, len).toUpperCase();
  },

  /* ── DOM ──────────────────────────────────── */

  /** getElementById com fallback silencioso */
  el(id) { return document.getElementById(id); },

  /** Define textContent se elemento existir */
  setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  },

  /* ── Números ──────────────────────────────── */

  /** Clamp: mantém valor dentro de [min, max] */
  clamp(val, min, max) { return Math.min(Math.max(val, min), max); },

  /* ── Cores de rank ────────────────────────── */
  RANK_COLORS: { E:'#64748b', D:'#78716c', C:'#16a34a', B:'#0ea5e9', A:'#7c3aed', S:'#eab308' },
  rankColor(rank) { return Utils.RANK_COLORS[rank] || '#7c3aed'; },
};


/* ── UI global — show/hide + renderHome helpers ── */
const UI = {
  show(id) { document.getElementById(id)?.classList.remove('hidden'); },
  hide(id) { document.getElementById(id)?.classList.add('hidden'); },

  /* Helpers de render da Home (delegam para módulos de profile.js) */
  renderHome()        { if (typeof Home_Render      !== 'undefined') Home_Render.all(); },
  renderXPBar()       { if (typeof Home_Card        !== 'undefined') Home_Card.renderXP(); },
  renderStats()       { if (typeof Home_Card        !== 'undefined') Home_Card.render(); },
  renderWeekGrid()    { if (typeof Home_Streak      !== 'undefined') Home_Streak.renderCalendar(); },
  renderMissions()    { if (typeof Home_Missions    !== 'undefined') Home_Missions.render(); },
  renderHomeHistory() { if (typeof Home_History     !== 'undefined') Home_History.render(); },
};
