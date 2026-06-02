/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/core/router.js
 *  Navegação entre telas.
 *
 *  COMO NAVEGAR:
 *    Router.goTo('home')
 *    Router.goTo('workout')
 *    Router.goTo('social')
 *    Router.goTo('profile')
 *
 *  COMO ADICIONAR NOVA TELA:
 *  1. Adicione <section id="screen-novatela"> no HTML
 *  2. Adicione o nav-item com data-nav="novatela"
 *  3. Se precisar de lógica ao entrar: adicione case no goTo()
 * ═══════════════════════════════════════════════
 */

'use strict';

const Router = {
  goTo(screenName) {
    console.log('[Router] Navegando para:', screenName);

    const current = document.querySelector('.screen--active');
    if (current) current.classList.remove('screen--active');

    const next = document.getElementById(`screen-${screenName}`);
    if (!next) { console.warn(`[Router] Tela "${screenName}" não encontrada.`); return; }

    next.classList.add('screen--active');
    Router._updateNav(screenName);

    if (typeof State !== 'undefined') State.currentScreen = screenName;

    // Classe no body para CSS específico por tela
    document.body.className = document.body.className.replace(/\bscreen-\S+/g, '').trim();
    document.body.classList.add(`screen-${screenName}`);

    // Hooks de tela — com verificação segura
    // Nota: módulos lazy podem ainda não estar prontos aqui.
    // O app.js faz o load() antes de chamar origGoTo(), então
    // na prática já estão disponíveis quando chegamos aqui.
    if (screenName === 'workout') {
      if (typeof Workout !== 'undefined' && typeof Workout.onEnterScreen === 'function') {
        try { Workout.onEnterScreen(); } catch(e) { console.warn('[Router] Workout.onEnterScreen erro:', e); }
      }
    }

    if (screenName === 'home') {
      if (typeof Home_Render !== 'undefined' && typeof Home_Render.all === 'function') {
        try { Home_Render.all(); } catch(e) { console.warn('[Router] Home_Render.all erro:', e); }
      }
    }

    if (screenName === 'social') {
      if (typeof Social !== 'undefined' && typeof Social.renderFeed === 'function') {
        try { Social.renderFeed(); } catch(e) {}
      }
    }

    document.dispatchEvent(new CustomEvent('hv2:screen', { detail: { screen: screenName } }));
  },

  _updateNav(screenName) {
    document.querySelectorAll('.nav-item').forEach(btn => {
      const target = btn.dataset.nav;
      if (!target || btn.classList.contains('nav-item--center')) return;
      btn.classList.toggle('nav-item--active', target === screenName);
    });
  },

  init() {
    console.log('[Router] Iniciado — escutando cliques em [data-nav]');

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-nav]');
      if (!btn) return;

      const target = btn.dataset.nav;
      console.log('[Router] Clique detectado:', target);

      // Verifica se há treino ativo — com verificação segura
      const workoutActive =
        typeof WK_State !== 'undefined' &&
        WK_State !== null &&
        WK_State.active === true;

      if (workoutActive && target !== 'workout') {
        if (typeof WK_UI !== 'undefined' && typeof WK_UI.toast === 'function') {
          WK_UI.toast('Finalize ou cancele o treino primeiro', '');
        }
        return;
      }

      Router.goTo(target);
    });
  },
};
