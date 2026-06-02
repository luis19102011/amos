/**
 * ═══════════════════════════════════════════════════════════════
 *  HUNTER V2 — js/firebase/config.js
 *  Configuração e inicialização ÚNICA do Firebase.
 *
 *  RESPONSABILIDADE EXCLUSIVA:
 *  - Guardar as credenciais do projeto Firebase (Web config).
 *  - Inicializar o Firebase App UMA ÚNICA VEZ (singleton).
 *  - Expor `app`, `auth` e `db` para os demais módulos.
 *
 *  REGRAS DE OURO:
 *  1. initializeApp() existe SOMENTE aqui. Jamais em outro arquivo.
 *  2. Firestore (db) é inicializado lazily — só após login.
 *  3. Todos os outros módulos importam daqui, nunca reinicializam.
 *
 *  PARA TROCAR DE PROJETO:
 *  Edite APENAS o objeto FB_CONFIG abaixo.
 * ═══════════════════════════════════════════════════════════════
 */

'use strict';

/* ══════════════════════════════════════════════════════════
   CONFIGURAÇÃO WEB — copiada do Console Firebase
   Project: hunter-app-9e526
   ══════════════════════════════════════════════════════════ */
const FB_CONFIG = {
  apiKey:            "AIzaSyBWIyikuocyqQTIBOVc3obgxnCgDBa3nSA",
  authDomain:        "hunter-app-9e526.firebaseapp.com",
  projectId:         "hunter-app-9e526",
  storageBucket:     "hunter-app-9e526.firebasestorage.app",
  messagingSenderId: "196042486070",
  appId:             "1:196042486070:web:462d1667e3b299848d0397",
};

/* ══════════════════════════════════════════════════════════
   FIREBASE SINGLETON
   Expõe: Firebase.init(), Firebase.initFirestore(),
          Firebase.auth, Firebase.db, Firebase.ready
   ══════════════════════════════════════════════════════════ */
const Firebase = (() => {
  let _app   = null;
  let _auth  = null;
  let _db    = null;
  let _ready = false;
  let _queue = [];

  /**
   * Fase 1 — Inicializa App + Auth apenas.
   * Firestore NÃO é carregado aqui (economiza ~200KB antes do login).
   * Chamado UMA VEZ por initFirebase() em auth.js.
   */
  async function init() {
    if (_ready) return { auth: _auth, db: _db };

    try {
      const { initializeApp } = await import(
        "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js"
      );
      const { getAuth, setPersistence, browserLocalPersistence } = await import(
        "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js"
      );

      // ← única chamada de initializeApp em todo o projeto
      _app  = initializeApp(FB_CONFIG);
      _auth = getAuth(_app);

      await setPersistence(_auth, browserLocalPersistence);

      _ready = true;
      _queue.forEach(fn => fn({ auth: _auth, db: _db }));
      _queue = [];

      console.log(
        '%c Firebase ✓ ',
        'background:#166534;color:#fff;font-weight:bold;padding:2px 8px;border-radius:4px;'
      );
      return { auth: _auth, db: _db };

    } catch (err) {
      console.error('[Firebase] Erro ao inicializar:', err);
      throw err;
    }
  }

  /**
   * Fase 2 — Inicializa Firestore lazily.
   * Chamado APENAS depois que o usuário faz login (FB_Session.loadUser).
   * Seguro chamar múltiplas vezes — retorna o mesmo _db.
   */
  async function initFirestore() {
    if (_db) return _db;
    if (!_app) throw new Error('[Firebase] initFirestore chamado antes de init()');

    try {
      const { getFirestore } = await import(
        "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"
      );
      _db = getFirestore(_app);
      console.log('[Firebase] Firestore pronto.');
      return _db;
    } catch (err) {
      console.error('[Firebase] Erro ao inicializar Firestore:', err);
      throw err;
    }
  }

  return {
    init,
    initFirestore,

    /** Executa fn quando Firebase estiver pronto; imediato se já estiver. */
    onReady(fn) {
      _ready ? fn({ auth: _auth, db: _db }) : _queue.push(fn);
    },

    /** Instância do Firebase App (firebase-app) */
    get app()   { return _app;   },

    /** Instância do Firebase Auth */
    get auth()  { return _auth;  },

    /** Instância do Firestore — null até initFirestore() ser chamado */
    get db()    { return _db;    },

    /** true após init() concluir */
    get ready() { return _ready; },
  };
})();
