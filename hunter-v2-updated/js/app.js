/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/app.js
 *  Boot principal do aplicativo.
 *
 *  RESPONSABILIDADE: APENAS inicializar e orquestrar.
 *  NUNCA adicionar lógica de negócio aqui.
 *
 *  ORDEM DE BOOT (otimizada para performance):
 *  1. DOMContentLoaded → Splash.init()        (~0ms)
 *  2. Splash desaparece                        (~700ms)
 *  3. Firebase Auth inicializa                 (~900ms)
 *  4. Login screen aparece                     (~1050ms)  ← OBJETIVO
 *  5. onAuthStateChanged → App.boot(uid)
 *  6. LazyLoader carrega firebase-full em bg
 *  7. LazyLoader carrega social quando abrir social
 *  8. LazyLoader carrega workout quando abrir treino
 *
 *  COMO ADICIONAR NOVO MÓDULO LAZY:
 *  1. Crie o arquivo em js/seu-sistema/
 *  2. Adicione o grupo em js/core/loader.js (GROUPS)
 *  3. Chame LazyLoader.load('seu-grupo') no hook de tela abaixo
 * ═══════════════════════════════════════════════
 */

'use strict';

const App = {
  _booted: false,

  /**
   * Chamado após login bem-sucedido.
   * Firebase Auth já está ativo antes deste ponto.
   * @param {string} uid — UID do usuário autenticado
   */
  async boot(uid) {
    if (this._booted) return;
    this._booted = true;

    console.log('[App] Boot iniciado. UID:', uid || '(offline)');
    const t0 = performance.now();

    // ── 1. Firebase completo (Firestore + Sync) — em background ─
    // Não aguarda: não bloqueia a abertura da home
    if (uid && typeof LazyLoader !== 'undefined') {
      LazyLoader.load('firebase-full').then(() => {
        console.log('[App] Firebase completo pronto');
        // Notificações dependem de Firestore — inicializa após
        if (typeof Notifications !== 'undefined') {
          try { Notifications.init(uid); } catch(e) { console.warn('[App] Notifications erro:', e); }
        }
      }).catch(e => console.warn('[App] Erro ao carregar firebase-full:', e));
    }

    // ── 2. Home modules — já disponíveis (profile.js carregou antes) ─
    try { if (typeof Home_Streak   !== 'undefined') Home_Streak.checkOnOpen(); } catch(e) { console.warn('[App] Home_Streak erro:', e); }
    try { if (typeof Home_Missions !== 'undefined') Home_Missions.loadState(); } catch(e) { console.warn('[App] Home_Missions erro:', e); }
    try { if (typeof Home_Athletes !== 'undefined') Home_Athletes.init();      } catch(e) { console.warn('[App] Home_Athletes erro:', e); }

    // ── 3. Profile — já disponível (stats.js carregou antes) ────────
    if (typeof Profile !== 'undefined') {
      try { Profile.loadProfileInfo(); } catch(e) { console.warn('[App] Profile.loadProfileInfo erro:', e); }
      try { Profile.init();            } catch(e) { console.warn('[App] Profile.init erro:', e); }
    }

    // ── 4. Router — navegação entre telas ───────────────────────────
    Router.init();
    console.log('[App] Router iniciado');

    // ── 5. Hook do Router — lazy loading por tela ───────────────────
    // Cada tela só carrega seu módulo quando o usuário navega até ela
    const origGoTo = Router.goTo.bind(Router);
    Router.goTo = async function(screenName) {
      console.log('[App] Navegando para:', screenName);

      // Lazy load por tela (uma vez — LazyLoader é idempotente)
      if (screenName === 'workout' && typeof LazyLoader !== 'undefined') {
        try {
          await LazyLoader.load('workout');
          if (typeof Workout !== 'undefined' && !Workout._initialized) {
            Workout.init();
            Workout._initialized = true;
          }
        } catch(e) { console.warn('[App] Erro ao carregar módulo workout:', e); }
      }

      if (screenName === 'social' && typeof LazyLoader !== 'undefined') {
        try {
          await LazyLoader.load('social');
          if (typeof Social !== 'undefined' && !Social._initialized) {
            Social.init();
            Social._initialized = true;
          }
          if (typeof SocialSystem !== 'undefined' && !SocialSystem._initialized) {
            SocialSystem.init();
            SocialSystem._initialized = true;
          }
        } catch(e) { console.warn('[App] Erro ao carregar módulo social:', e); }
      }

      if (screenName === 'nutrition' && typeof LazyLoader !== 'undefined') {
        try {
          await LazyLoader.load('nutrition');
        } catch(e) { console.warn('[App] Erro ao carregar módulo nutrition:', e); }
      }

      // Navega de fato
      try {
        origGoTo(screenName);
      } catch(e) {
        console.error('[Router.goTo] Erro ao navegar para', screenName, e);
      }

      // Render de perfil ao entrar na tela
      if (screenName === 'profile' && typeof Profile !== 'undefined' && typeof Profile.render === 'function') {
        try { Profile.render(); } catch(e) {}
      }

      if (typeof Bus !== 'undefined') Bus.emit('screen:change', { screen: screenName });
    };

    // ── 6. Navega para home ─────────────────────────────────────────
    Router.goTo('home');
    console.log('[App] Tela inicial: home');

    // ── 7. Comments modal — carrega social lazy se necessário ───────
    // O modal de comentários pode ser aberto da home, por isso
    // escutamos o evento de abertura para garantir que social carregou
    document.addEventListener('hv2:open-comments', async () => {
      if (typeof LazyLoader !== 'undefined') {
        await LazyLoader.load('social').catch(() => {});
        if (typeof Comments !== 'undefined') {
          try { Comments.bindModal(); } catch(e) {}
        }
      }
    }, { once: false });

    // Tenta bindModal imediatamente se Comments já existir
    if (typeof Comments !== 'undefined') {
      try { Comments.bindModal(); } catch(e) {}
    }

    // ── 8. Pré-carrega social + workout em background (idle) ────────
    // Aguarda 4s após o boot para não competir com a renderização inicial da home.
    // requestIdleCallback dentro do prefetch já usa idle time, mas o delay extra
    // garante que o usuário já interagiu com a home antes de qualquer download.
    if (typeof LazyLoader !== 'undefined') {
      setTimeout(() => LazyLoader.prefetch('workout', 'social'), 4000);
    }

    // ── 9. Botão de logout ──────────────────────────────────────────
    document.getElementById('profileLogoutBtn')?.addEventListener('click', async () => {
      if (confirm('Deseja sair da sua conta?')) {
        if (typeof FB_Auth !== 'undefined') {
          try {
            if (typeof FB_Session !== 'undefined') FB_Session.clearLocal();
            await FB_Auth.logout();
            App._booted = false;
          } catch(e) { console.warn('[App] Logout erro:', e); }
        }
      }
    });

    const elapsed = Math.round(performance.now() - t0);
    console.log(`%c HUNTER V2 ONLINE (boot em ${elapsed}ms) `, 'background:#7c3aed;color:#fff;font-weight:bold;padding:4px 12px;border-radius:4px;');
    console.log('%c Core · LazyLoad · Firebase Auth-first · CSS Critical ✓ ', 'background:#166534;color:#fff;padding:2px 8px;border-radius:4px;');

    Bus.emit('app:ready', { uid });
  },
};

/* ── ENTRY POINT ──────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  console.log('[App] DOMContentLoaded — iniciando Splash');
  if (typeof Splash !== 'undefined') {
    Splash.init();
  } else {
    console.warn('[App] Splash não encontrado — verifique o carregamento de profile.js');
  }
});

/*
 * NOTA: App.boot(uid) é chamado por AuthScreen.hide() em firebase/auth.js
 * após o onAuthStateChanged confirmar um usuário autenticado.
 * Isso garante que NENHUM módulo conecta ao Firebase antes do login.
 */
