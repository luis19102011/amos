/**
 * ═══════════════════════════════════════════════════════════════
 *  HUNTER V2 — js/firebase/auth.js
 *  Autenticação Firebase + tela de login.
 *
 *  DEPENDE DE: js/firebase/config.js  (deve ser carregado antes)
 *
 *  MÓDULOS NESTE ARQUIVO:
 *  1. FB_Auth     → login, cadastro, logout, listener de sessão
 *  2. FB_Session  → cache em memória + persistência local
 *  3. FB_UI       → feedback visual da tela de auth
 *  4. AuthScreen  → tela de login/cadastro premium
 *  5. initFirebase → ponto de entrada, chamado por app.js
 *
 *  NÃO CONTÉM: Firebase.init() — isso está em config.js
 *  NÃO CONTÉM: FB_Firestore / FB_Sync — estão em firestore.js / sync.js
 * ═══════════════════════════════════════════════════════════════
 */

'use strict';

/* ╔══════════════════════════════════════════════════════╗
   ║  1. FB_Auth — Autenticação                           ║
   ╚══════════════════════════════════════════════════════╝ */

const FB_Auth = {

  async register({ name, email, password }) {
    const { createUserWithEmailAndPassword, updateProfile } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");

    const cred = await createUserWithEmailAndPassword(Firebase.auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await FB_Firestore.createUserProfile(cred.user, name);
    return cred.user;
  },

  async login({ email, password }) {
    const { signInWithEmailAndPassword } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
    const cred = await signInWithEmailAndPassword(Firebase.auth, email, password);
    return cred.user;
  },

  async logout() {
    const { signOut } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
    await signOut(Firebase.auth);
    FB_Session.clearLocal();
    App._booted = false;
    AuthScreen.show();
  },

  async listenAuthState() {
    const { onAuthStateChanged } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");

    onAuthStateChanged(Firebase.auth, async (user) => {
      if (user) {
        // Garante Firestore antes de qualquer operação pós-login
        await Firebase.initFirestore();
        await FB_Session.loadUser(user);
        AuthScreen.hide();
      } else {
        AuthScreen.show();
      }
    });
  },

  parseError(code) {
    const map = {
      'auth/email-already-in-use':   'Este e-mail já está cadastrado.',
      'auth/invalid-email':          'E-mail inválido.',
      'auth/weak-password':          'Senha fraca. Use no mínimo 6 caracteres.',
      'auth/user-not-found':         'Usuário não encontrado.',
      'auth/wrong-password':         'Senha incorreta.',
      'auth/invalid-credential':     'E-mail ou senha incorretos.',
      'auth/too-many-requests':      'Muitas tentativas. Aguarde e tente novamente.',
      'auth/network-request-failed': 'Sem conexão. Verifique sua internet.',
      'auth/user-disabled':          'Esta conta foi desativada.',
    };
    return map[code] || 'Erro inesperado. Tente novamente.';
  },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  2. FB_Session — Cache + Persistência                ║
   ╚══════════════════════════════════════════════════════╝ */

const FB_Session = {
  _user:      null,
  _likedSet:  new Set(),   // postIds curtidos (cache em memória)
  _followSet: new Set(),   // UIDs seguidos   (cache em memória)

  async loadUser(fbUser) {
    try {
      // Firebase.db já está pronto (initFirestore foi chamado antes)
      let profile = await FB_Firestore.getUserProfile(fbUser.uid);

      if (!profile) {
        profile = await FB_Firestore.createUserProfile(
          fbUser, fbUser.displayName || 'Hunter'
        );
      }

      this._user      = profile;
      this._followSet = new Set(profile.following || []);
      this._saveToLocal(profile);
      FB_Sync.applyProfileToState(profile);

      // Curtidas carregadas em background — não bloqueia UI
      FB_Firestore.loadUserLikes(fbUser.uid).catch(() => {});

    } catch (err) {
      console.error('[FB_Session] loadUser error:', err);
      const cached = this._loadFromLocal();
      if (cached) { this._user = cached; FB_Sync.applyProfileToState(cached); }
    }
  },

  _saveToLocal(profile) {
    try {
      localStorage.setItem(
        'hv2_fb_profile',
        JSON.stringify({ ...profile, _cachedAt: Date.now() })
      );
    } catch(e) {}
  },

  _loadFromLocal() {
    try {
      const r = localStorage.getItem('hv2_fb_profile');
      return r ? JSON.parse(r) : null;
    } catch(e) { return null; }
  },

  clearLocal() {
    this._user = null;
    this._likedSet.clear();
    this._followSet.clear();
    try { localStorage.removeItem('hv2_fb_profile'); } catch(e) {}
  },

  get currentUser() { return this._user; },

  // Curtidas
  hasLiked(postId)   { return this._likedSet.has(postId); },
  addLike(postId)    { this._likedSet.add(postId); },
  removeLike(postId) { this._likedSet.delete(postId); },

  // Following
  isFollowing(uid) { return this._followSet.has(uid); },
  follow(uid)      { this._followSet.add(uid); },
  unfollow(uid)    { this._followSet.delete(uid); },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  3. FB_UI — Feedback Visual Auth                     ║
   ╚══════════════════════════════════════════════════════╝ */

const FB_UI = {
  showError(msg) {
    const el = document.getElementById('authError');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('auth-error--visible');
    setTimeout(() => el.classList.remove('auth-error--visible'), 5000);
  },
  clearError() {
    const el = document.getElementById('authError');
    if (el) { el.textContent = ''; el.classList.remove('auth-error--visible'); }
  },
  setLoading(on) {
    const btn  = document.getElementById('authSubmitBtn');
    const spin = document.getElementById('authSpinner');
    const txt  = document.getElementById('authBtnText');
    if (!btn) return;
    btn.disabled = on;
    if (spin) spin.style.display = on ? 'block' : 'none';
    if (txt)  txt.style.opacity  = on ? '0'     : '1';
  },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  4. AuthScreen — Tela Login / Cadastro               ║
   ╚══════════════════════════════════════════════════════╝ */

const AuthScreen = {
  _mode: 'login',

  show() {
    document.getElementById('auth-screen')?.classList.remove('hidden');
    document.getElementById('app')?.classList.add('hidden');
    document.getElementById('splash')?.classList.add('hidden');
    this._mode = 'login';
    this._render();
  },

  hide() {
    document.getElementById('auth-screen')?.classList.add('hidden');
    document.getElementById('app')?.classList.remove('hidden');
    if (typeof App !== 'undefined' && !App._booted) {
      const uid = FB_Session?.currentUser?.uid || null;
      App.boot(uid);
    }
  },

  _render() {
    const isLogin = this._mode === 'login';
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    set('authTitle',    isLogin ? 'Bem-vindo de volta' : 'Criar conta');
    set('authSubtitle', isLogin ? 'Continue sua evolução' : 'Inicie sua jornada');
    set('authBtnText',  isLogin ? 'Entrar' : 'Criar conta');
    set('authToggleMsg',  isLogin ? 'Ainda não tem conta?' : 'Já tem conta?');
    set('authToggleLink', isLogin ? 'Criar conta'          : 'Entrar');

    const nameGroup = document.getElementById('authNameGroup');
    if (nameGroup) nameGroup.style.display = isLogin ? 'none' : 'flex';

    FB_UI.clearError();
  },

  toggleMode() {
    this._mode = this._mode === 'login' ? 'register' : 'login';
    this._render();
  },

  async submit() {
    const email    = document.getElementById('authEmail')?.value.trim();
    const password = document.getElementById('authPassword')?.value;
    const name     = document.getElementById('authName')?.value.trim();

    FB_UI.clearError();
    if (!email || !password)                    { FB_UI.showError('Preencha e-mail e senha.'); return; }
    if (this._mode === 'register' && !name)      { FB_UI.showError('Digite seu nome.'); return; }
    if (password.length < 6)                     { FB_UI.showError('Senha mínima: 6 caracteres.'); return; }

    FB_UI.setLoading(true);
    try {
      if (this._mode === 'login') {
        await FB_Auth.login({ email, password });
      } else {
        await FB_Auth.register({ name, email, password });
      }
    } catch (err) {
      FB_UI.showError(FB_Auth.parseError(err.code));
    } finally {
      FB_UI.setLoading(false);
    }
  },

  init() {
    document.getElementById('authSubmitBtn')?.addEventListener('click', () => this.submit());
    document.getElementById('authToggleLink')?.addEventListener('click', () => this.toggleMode());
    document.getElementById('authPassword')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') this.submit();
    });
    document.getElementById('authEmail')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('authPassword')?.focus();
    });

    // Pausa animações CSS enquanto o usuário digita (libera GPU)
    const authScreen  = document.getElementById('auth-screen');
    let   _typingTimer = null;
    const _onTypingStart = () => {
      authScreen?.classList.add('is-typing');
      clearTimeout(_typingTimer);
      _typingTimer = setTimeout(() => authScreen?.classList.remove('is-typing'), 1000);
    };

    document.getElementById('authEmail')?.addEventListener('input', _onTypingStart, { passive: true });
    document.getElementById('authPassword')?.addEventListener('input', _onTypingStart, { passive: true });
    document.getElementById('authName')?.addEventListener('input', _onTypingStart, { passive: true });
  },
};


/* ══════════════════════════════════════════════════════════
   5. BOOT DO FIREBASE
   Função chamada por Splash.init() (ou diretamente pelo DOMContentLoaded).
   ══════════════════════════════════════════════════════════ */

async function initFirebase() {
  try {
    console.log('[Firebase] Iniciando...');

    // Remove splash imediatamente — evita sobreposição invisível
    const splash = document.getElementById('splash');
    if (splash) { splash.classList.add('hidden'); splash.style.display = 'none'; }

    // Exibe tela de login enquanto o SDK carrega (login parece instantâneo)
    document.getElementById('auth-screen')?.classList.remove('hidden');
    document.getElementById('app')?.classList.add('hidden');

    // Vincula eventos do formulário ANTES do SDK (sem travamento)
    AuthScreen.init();

    // Fase 1 — carrega App + Auth (≈80KB), não Firestore (≈200KB)
    await Firebase.init();

    // Registra listener — resolve login ou mantém tela de auth
    await FB_Auth.listenAuthState();
    console.log('[Firebase] Auth listener ativo.');

  } catch (err) {
    console.error('[Firebase] Boot failure:', err);
    // Fallback: garante que auth aparece mesmo com erro
    document.getElementById('auth-screen')?.classList.remove('hidden');
    document.getElementById('app')?.classList.add('hidden');
    document.getElementById('splash')?.classList.add('hidden');
  }
}

/* ── DISPARO AUTOMÁTICO ──────────────────────────────────── */
// Só auto-inicializa se Splash não estiver presente para chamar.
// Se Splash existir, ele chamará initFirebase() após a animação.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      if (typeof Splash === 'undefined') {
        console.warn('[Firebase] Splash não encontrado — iniciando Firebase diretamente.');
        initFirebase();
      }
    }, 0);
  });
}
