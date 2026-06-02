/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/social/notifications.js
 *  Sistema de notificações em tempo real.
 *
 *  COMO USAR:
 *    Notifications.init()           → inicia listener (pós-login)
 *    Notifications.getUnread()      → retorna contagem não lida
 *    Notifications.markAllRead()    → marca todas como lidas
 *    Notifications.destroy()        → encerra listener (logout)
 *
 *  ESTRUTURA FIRESTORE:
 *  notifications/{uid}/items/{notifId}:
 *  { type, fromUid, fromName, postId?, read, createdAt }
 *
 *  TIPOS:
 *  'like'     → alguém curtiu seu post
 *  'comment'  → alguém comentou no seu post
 *  'follow'   → alguém te seguiu
 * ═══════════════════════════════════════════════
 */

'use strict';

const Notifications = (() => {
  let _unsubscribe = null;
  let _badge = null;
  let _unreadCount = 0;

  // ── Helpers ────────────────────────────────────────────
  function _getBadgeEl() {
    if (!_badge) _badge = document.getElementById('notif-badge');
    return _badge;
  }

  function _updateBadge(count) {
    _unreadCount = count;
    const el = _getBadgeEl();
    if (!el) return;
    el.textContent = count > 9 ? '9+' : String(count);
    el.style.display = count > 0 ? 'flex' : 'none';
  }

  // ── Listener Firestore ──────────────────────────────────
  function _startListener(uid) {
    // Garante que temos acesso ao Firebase
    if (typeof firebase === 'undefined' || typeof firebase.firestore !== 'function') {
      console.warn('[Notifications] Firebase não disponível.');
      return;
    }

    const db = firebase.firestore();
    const ref = db
      .collection('notifications')
      .doc(uid)
      .collection('items')
      .where('read', '==', false)
      .orderBy('createdAt', 'desc')
      .limit(50);

    _unsubscribe = ref.onSnapshot(
      (snapshot) => _updateBadge(snapshot.size),
      (err) => console.error('[Notifications] Listener error:', err)
    );
  }

  // ── API pública ────────────────────────────────────────
  return {
    /** Inicia o sistema (chame após login bem-sucedido) */
    init(uid) {
      if (!uid) return;
      this.destroy();
      _startListener(uid);
    },

    /** Contagem atual de não lidas */
    getUnread() { return _unreadCount; },

    /** Marca todas como lidas no Firestore */
    async markAllRead() {
      const uid = FB_Session?.currentUser?.uid;
      if (!uid || typeof firebase === 'undefined') return;

      const db = firebase.firestore();
      const snap = await db
        .collection('notifications').doc(uid)
        .collection('items').where('read', '==', false).get();

      const batch = db.batch();
      snap.docs.forEach(doc => batch.update(doc.ref, { read: true }));
      await batch.commit();
      _updateBadge(0);
    },

    /** Cria uma notificação para outro usuário */
    async send({ toUid, type, fromUid, fromName, postId = null }) {
      if (!toUid || toUid === fromUid) return; // Não notifica a si mesmo
      if (typeof firebase === 'undefined') return;

      const db = firebase.firestore();
      await db
        .collection('notifications').doc(toUid)
        .collection('items').add({
          type,       // 'like' | 'comment' | 'follow'
          fromUid,
          fromName,
          postId,
          read: false,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });
    },

    /** Encerra o listener (chame no logout) */
    destroy() {
      if (_unsubscribe) { _unsubscribe(); _unsubscribe = null; }
      _updateBadge(0);
    },
  };
})();
