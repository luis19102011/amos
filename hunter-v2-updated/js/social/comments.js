/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/social/comments.js
 *  Sistema de comentários.
 *
 *  COMO USAR:
 *    Comments.open(postId)      → abre modal
 *    Comments.close()           → fecha modal
 *    Comments.load(postId)      → carrega comentários
 *
 *  ESTRUTURA FIRESTORE:
 *  posts/{postId}/comments/{commentId}:
 *  { authorUid, authorName, authorAvatar, text, createdAt }
 * ═══════════════════════════════════════════════
 */

'use strict';

const Comments = (() => {
  let _currentPostId = null;
  let _unsubscribe = null;

  // ── Elementos DOM (lazy) ───────────────────────────────
  const el = {
    get modal()   { return document.getElementById('commentModal'); },
    get list()    { return document.getElementById('commentList'); },
    get input()   { return document.getElementById('commentInput'); },
    get sendBtn() { return document.getElementById('commentSendBtn'); },
    get count()   { return document.getElementById('commentCount'); },
  };

  // ── Helpers ────────────────────────────────────────────
  function _uid()  { return FB_Session?.currentUser?.uid  || null; }
  function _name() { return FB_Session?.currentUser?.displayName || 'Hunter'; }

  function _timeAgo(ts) {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60)   return 'agora';
    if (diff < 3600) return `${Math.floor(diff/60)}min`;
    if (diff < 86400) return `${Math.floor(diff/3600)}h`;
    return `${Math.floor(diff/86400)}d`;
  }

  function _renderComment({ authorName, text, createdAt }) {
    const div = document.createElement('div');
    div.className = 'comment-item';
    div.innerHTML = `
      <span class="comment-author">${authorName}</span>
      <span class="comment-text">${text}</span>
      <span class="comment-time">${_timeAgo(createdAt)}</span>
    `;
    return div;
  }

  function _setLoading(on) {
    if (!el.list) return;
    if (on) {
      el.list.innerHTML = '<p class="comment-loading">Carregando...</p>';
    }
  }

  // ── Listener tempo real ────────────────────────────────
  function _startListener(postId) {
    if (_unsubscribe) { _unsubscribe(); _unsubscribe = null; }
    if (typeof firebase === 'undefined') return;

    const db = firebase.firestore();
    _unsubscribe = db
      .collection('posts').doc(postId)
      .collection('comments')
      .orderBy('createdAt', 'asc')
      .onSnapshot((snap) => {
        if (!el.list) return;
        if (snap.empty) {
          el.list.innerHTML = '<p class="comment-empty">Nenhum comentário ainda. Seja o primeiro!</p>';
        } else {
          el.list.innerHTML = '';
          snap.forEach(doc => el.list.appendChild(_renderComment(doc.data())));
          el.list.scrollTop = el.list.scrollHeight;
        }
        if (el.count) el.count.textContent = snap.size;
      }, (err) => {
        console.error('[Comments] Listener error:', err);
      });
  }

  // ── Submit ─────────────────────────────────────────────
  async function _submit() {
    const uid = _uid();
    if (!uid || !_currentPostId) return;

    const text = el.input?.value?.trim();
    if (!text) return;

    el.input.value = '';
    if (el.sendBtn) el.sendBtn.disabled = true;

    try {
      if (typeof firebase === 'undefined') throw new Error('Firebase indisponível');
      const db = firebase.firestore();

      await db
        .collection('posts').doc(_currentPostId)
        .collection('comments').add({
          authorUid:    uid,
          authorName:   _name(),
          authorAvatar: FB_Session?.currentUser?.photoURL || null,
          text,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

      // Incrementa contador de comentários no post
      await db.collection('posts').doc(_currentPostId).update({
        commentsCount: firebase.firestore.FieldValue.increment(1),
      });

      // Notifica autor do post
      if (typeof Notifications !== 'undefined') {
        const postSnap = await db.collection('posts').doc(_currentPostId).get();
        const authorUid = postSnap.data()?.authorUid;
        if (authorUid && authorUid !== uid) {
          Notifications.send({
            toUid: authorUid, type: 'comment',
            fromUid: uid, fromName: _name(),
            postId: _currentPostId,
          });
        }
      }
    } catch (err) {
      console.error('[Comments] Erro ao enviar:', err);
    } finally {
      if (el.sendBtn) el.sendBtn.disabled = false;
    }
  }

  // ── Bind eventos ───────────────────────────────────────
  function _bindEvents() {
    el.sendBtn?.addEventListener('click', _submit);
    el.input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); _submit(); }
    });
    el.modal?.addEventListener('click', (e) => {
      if (e.target === el.modal) Comments.close();
    });
  }

  // ── API pública ────────────────────────────────────────
  return {
    open(postId) {
      _currentPostId = postId;
      if (!el.modal) return;
      el.modal.classList.add('active');
      _setLoading(true);
      _startListener(postId);
      setTimeout(() => el.input?.focus(), 300);
    },

    close() {
      _currentPostId = null;
      if (el.modal) el.modal.classList.remove('active');
      if (_unsubscribe) { _unsubscribe(); _unsubscribe = null; }
    },

    /** Chame uma vez no boot para ativar eventos do modal */
    bindModal() {
      _bindEvents();
    },
  };
})();
