/**
 * ═══════════════════════════════════════════════════════════════
 *  HUNTER V2 — js/firebase/sync.js
 *  Sincronização bidirecional: State ↔ Firestore.
 *
 *  DEPENDE DE:
 *  - js/firebase/config.js    (Firebase.auth)
 *  - js/firebase/firestore.js (FB_Firestore.updateUserProfile)
 *  - js/core/state.js         (State)
 *
 *  CARREGAMENTO: lazy, junto com firestore.js, pós-login.
 *  App.boot() chama FB_Sync.saveProgress() quando necessário.
 * ═══════════════════════════════════════════════════════════════
 */

'use strict';

const FB_Sync = {

  /**
   * Aplica dados do Firestore ao State local e atualiza a UI.
   * Chamado por FB_Session.loadUser() logo após o login.
   */
  applyProfileToState(profile) {
    if (typeof State === 'undefined') return;

    State.user.name          = profile.name          || 'Hunter';
    State.user.xp            = profile.xp            || 0;
    State.user.streak        = profile.streak        || 0;
    State.user.bestStreak    = profile.bestStreak    || 0;
    State.user.rank          = profile.rank          || 'E';
    State.user.totalWorkouts = profile.totalWorkouts || 0;
    State.user.level         = profile.level         || 1;

    // Greeting
    const nameEl = document.getElementById('greetingName');
    if (nameEl) nameEl.textContent = (profile.name || 'Hunter').split(' ')[0];

    // Topbar avatar
    const avatarEl = document.querySelector('.topbar__avatar span');
    if (avatarEl) avatarEl.textContent = (profile.name || 'H').charAt(0).toUpperCase();

    // Re-renderiza perfil se disponível
    if (typeof Profile !== 'undefined' && typeof Profile.render === 'function') {
      Profile.render();
    }
  },

  /**
   * Persiste progresso do usuário no Firestore com debounce de 20s.
   * Minimiza writes sem perder dados em sessão normal de uso.
   */
  _saveTimer: null,

  saveProgress() {
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(async () => {
      const uid = Firebase.auth?.currentUser?.uid;
      if (!uid || typeof State === 'undefined') return;

      try {
        await FB_Firestore.updateUserProfile(uid, {
          xp:            State.user.xp,
          level:         State.user.level,
          streak:        State.user.streak,
          bestStreak:    State.user.bestStreak,
          totalWorkouts: State.user.totalWorkouts,
          rank:          State.user.rank,
        });
      } catch (err) {
        console.warn('[FB_Sync] saveProgress error:', err);
      }
    }, 20_000);
  },
};
