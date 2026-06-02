/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/core/state.js
 *  Estado global único do aplicativo.
 *
 *  COMO USAR:
 *  - Leia: State.user.xp
 *  - Escreva: State.user.xp += 100
 *  - Nunca duplique este estado em outros módulos.
 *
 *  COMO ADICIONAR NOVOS DADOS:
 *  - Adicione um novo campo aqui
 *  - Inicialize com valor padrão sensato
 * ═══════════════════════════════════════════════
 */

'use strict';

const State = {
  user: {
    name:           'Sung Jin-Woo',
    level:          7,
    xp:             320,
    xpToNextLevel:  500,
    streak:         12,
    bestStreak:     18,
    totalWorkouts:  47,
    rank:           'S',
  },

  /**
   * CALENDÁRIO SEMANAL:
   * Array de 7 posições (Seg→Dom)
   * true  = treinou
   * false = não treinou
   * null  = dia futuro
   */
  weekly: {
    days: [true, true, false, true, true, false, null],
    trainings:    3,
    volumeKg:     4200,
    xpGained:     640,
    totalMinutes: 138,
  },

  /**
   * MISSÕES FITNESS:
   * COMO ADICIONAR NOVAS MISSÕES:
   *   Adicione um objeto: { id, icon, name, desc, xp, done }
   */
  missions: [
    { id: 1, icon: '🏋️', name: 'Completar treino',  desc: 'Finalize 1 treino hoje',       xp: 100, done: false },
    { id: 2, icon: '💧', name: 'Beber 2L de água',   desc: 'Hidratação é essencial',        xp: 30,  done: false },
    { id: 3, icon: '🥩', name: 'Bater a proteína',   desc: 'Atinja a meta de proteína',     xp: 40,  done: true  },
    { id: 4, icon: '🏃', name: 'Fazer cardio',        desc: '20 min de atividade aeróbica', xp: 60,  done: false },
  ],

  currentScreen: 'home',
};
