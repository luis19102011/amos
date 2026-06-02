/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/social/likes.js
 *  Sistema de curtidas com optimistic UI.
 *
 *  COMO USAR:
 *    Likes.toggle(postId, buttonEl)  → curtir/descurtir
 *    Likes.hasLiked(postId)          → boolean
 *    Likes.bindButton(el, postId)    → ativa botão
 *
 *  ESTRUTURA FIRESTORE:
 *  likes/{uid_postId}: { uid, postId, createdAt }
 *  posts/{postId}.likesCount  (desnormalizado)
 * ═══════════════════════════════════════════════
 */

'use strict';

const Likes = (() => {
  // Cache local de curtidas (postId → bool)
  const _liked = {};

  function _getUid() {
    return FB_Session?.currentUser?.uid || null;
  }

  // ── Sincroniza cache com FB_Session ────────────────────
  function _syncCache() {
    if (FB_Session?.likedPosts) {
      Object.assign(_liked, FB_Session.likedPosts);
    }
  }

  // ── Atualiza visual do botão ───────────────────────────
  function _renderButton(btn, liked, count) {
    if (!btn) return;
    const icon = btn.querySelector('.like-icon') || btn;
    const countEl = btn.querySelector('.like-count');

    btn.classList.toggle('liked', liked);
    if (icon !== btn) icon.textContent = liked ? '❤️' : '🤍';
    if (countEl && count !== undefined) countEl.textContent = count;
  }

  // ── API pública ────────────────────────────────────────
  return {
    /** Verifica se o usuário curtiu o post */
    hasLiked(postId) {
      _syncCache();
      return !!_liked[postId];
    },

    /**
     * Alterna curtida com optimistic UI.
     * @param {string} postId
     * @param {HTMLElement} btn   — botão com .like-count filho
     * @param {number} currentCount — contagem atual exibida
     */
    async toggle(postId, btn, currentCount = 0) {
      const uid = _getUid();
      if (!uid) { console.warn('[Likes] Usuário não autenticado.'); return; }

      _syncCache();
      const wasLiked = !!_liked[postId];
      const newLiked = !wasLiked;
      const newCount = currentCount + (newLiked ? 1 : -1);

      // Optimistic UI
      _liked[postId] = newLiked;
      if (FB_Session?.likedPosts) FB_Session.likedPosts[postId] = newLiked;
      _renderButton(btn, newLiked, Math.max(0, newCount));

      try {
        await FB_Firestore.toggleLike(postId, uid, newLiked);

        // Dispara notificação se curtiu (não em descurtida)
        if (newLiked && typeof Notifications !== 'undefined') {
          // postAuthorUid deve vir do elemento de dados se disponível
          const authorUid = btn?.closest('[data-author-uid]')?.dataset?.authorUid;
          if (authorUid && authorUid !== uid) {
            const name = FB_Session?.currentUser?.displayName || 'Alguém';
            Notifications.send({ toUid: authorUid, type: 'like', fromUid: uid, fromName: name, postId });
          }
        }
      } catch (err) {
        // Reverte optimistic update em caso de erro
        console.error('[Likes] Erro ao alternar curtida:', err);
        _liked[postId] = wasLiked;
        if (FB_Session?.likedPosts) FB_Session.likedPosts[postId] = wasLiked;
        _renderButton(btn, wasLiked, currentCount);
      }
    },

    /**
     * Ativa um botão de curtida — attach de eventos.
     * @param {HTMLElement} btn
     * @param {string} postId
     * @param {number} initialCount
     */
    bindButton(btn, postId, initialCount = 0) {
      if (!btn || btn._likesBound) return;
      btn._likesBound = true;

      // Estado inicial
      _renderButton(btn, this.hasLiked(postId), undefined);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const countEl = btn.querySelector('.like-count');
        const count = parseInt(countEl?.textContent || '0', 10);
        this.toggle(postId, btn, count);
      });
    },
  };
})();
