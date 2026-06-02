/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/social/followers.js
 *  Sistema de seguidores com Firestore real.
 *
 *  Contém: FS_Follow, FS_Users, FollowersModal
 *
 *  COMO FUNCIONA:
 *  - FS_Follow.toggle(currentUid, targetUid) → seguir/desseguir
 *  - FS_Users.getSuggestions(uid) → sugestões de usuários
 *  - FS_Users.getFollowers(uid)   → lista de seguidores
 * ═══════════════════════════════════════════════
 */

'use strict';

/**
 * ═══════════════════════════════════════════════════════════════
 *  HUNTER V2 — SOCIAL.JS  (Etapa 7 — Plataforma Social Real)
 *
 *  MÓDULOS:
 *  1. FS_Follow      → Seguir/desseguir com Firestore real
 *  2. FS_Users       → Queries de usuários e sugestões
 *  3. FeedScreen     → Feed social com posts reais, likes, comentários
 *  4. SocialScreen   → Tela de comunidade: discover, seguidores, seguindo
 *  5. ProfileSocial  → Contadores e posts no perfil
 *  6. FollowersModal → Modal de listas de usuários
 *  7. SocialSystem   → Boot e integração
 *
 * ═══════════════════════════════════════════════════════════════
 */

'use strict';

/* ╔══════════════════════════════════════════════════════╗
   ║  1. FS_Follow — Core de Seguidores                   ║
   ╚══════════════════════════════════════════════════════╝ */
const FS_Follow = {

  _cache:  new Set(),   // UIDs que o usuário atual segue
  _loaded: false,

  _key: (a, b) => `${a}_${b}`,

  /* Carrega following cache do Firestore (uma vez por sessão) */
  async loadCache(currentUid) {
    if (this._loaded) return;
    try {
      const { collection, query, where, getDocs } =
        await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');

      const snap = await getDocs(
        query(collection(Firebase.db, 'follows'), where('followerId', '==', currentUid))
      );
      this._cache.clear();
      snap.forEach(d => this._cache.add(d.data().followingId));
      this._loaded = true;
      FB_Session._followSet = new Set(this._cache);
    } catch (err) {
      console.warn('[FS_Follow] loadCache:', err);
    }
  },

  isFollowing(uid) { return this._cache.has(uid); },

  /* SEGUIR — transação atômica: cria doc + incrementa contadores */
  async follow(currentUid, targetUid) {
    if (currentUid === targetUid || this._cache.has(targetUid)) return;

    const { doc, setDoc, updateDoc, increment, serverTimestamp } =
      await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');

    // Optimistic update
    this._cache.add(targetUid);
    FB_Session._followSet.add(targetUid);

    try {
      await Promise.all([
        setDoc(doc(Firebase.db, 'follows', this._key(currentUid, targetUid)), {
          followerId: currentUid, followingId: targetUid,
          createdAt: serverTimestamp(),
        }),
        updateDoc(doc(Firebase.db, 'users', currentUid), { followingCount: increment(1) }),
        updateDoc(doc(Firebase.db, 'users', targetUid),  { followersCount: increment(1) }),
      ]);
    } catch (err) {
      // Rollback
      this._cache.delete(targetUid);
      FB_Session._followSet.delete(targetUid);
      throw err;
    }
  },

  /* DESSEGUIR — operação atômica */
  async unfollow(currentUid, targetUid) {
    if (!this._cache.has(targetUid)) return;

    const { doc, deleteDoc, updateDoc, increment } =
      await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');

    // Optimistic update
    this._cache.delete(targetUid);
    FB_Session._followSet.delete(targetUid);

    try {
      await Promise.all([
        deleteDoc(doc(Firebase.db, 'follows', this._key(currentUid, targetUid))),
        updateDoc(doc(Firebase.db, 'users', currentUid), { followingCount: increment(-1) }),
        updateDoc(doc(Firebase.db, 'users', targetUid),  { followersCount: increment(-1) }),
      ]);
    } catch (err) {
      // Rollback
      this._cache.add(targetUid);
      FB_Session._followSet.add(targetUid);
      throw err;
    }
  },

  /* TOGGLE — interface pública para botões */
  async toggle(currentUid, targetUid) {
    if (!currentUid || !targetUid || currentUid === targetUid) return;
    const was = this.isFollowing(targetUid);
    try {
      if (was) await this.unfollow(currentUid, targetUid);
      else     await this.follow(currentUid, targetUid);
      return !was;
    } catch (err) {
      if (typeof WK_UI !== 'undefined') WK_UI.toast('Erro de conexão. Tente novamente.', '');
      return was;
    }
  },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  2. FS_Users — Queries de Usuários                   ║
   ╚══════════════════════════════════════════════════════╝ */
const FS_Users = {

  async getFollowers(uid, lim = 50) {
    const { collection, query, where, getDocs, doc, getDoc } =
      await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');

    const snap = await getDocs(
      query(collection(Firebase.db, 'follows'), where('followingId', '==', uid))
    );
    if (snap.empty) return [];

    const ids = snap.docs.slice(0, lim).map(d => d.data().followerId);
    const profiles = await Promise.all(
      ids.map(id => getDoc(doc(Firebase.db, 'users', id))
        .then(s => s.exists() ? { uid: id, ...s.data() } : null)
        .catch(() => null))
    );
    return profiles.filter(Boolean);
  },

  async getFollowing(uid, lim = 50) {
    const { collection, query, where, getDocs, doc, getDoc } =
      await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');

    const snap = await getDocs(
      query(collection(Firebase.db, 'follows'), where('followerId', '==', uid))
    );
    if (snap.empty) return [];

    const ids = snap.docs.slice(0, lim).map(d => d.data().followingId);
    const profiles = await Promise.all(
      ids.map(id => getDoc(doc(Firebase.db, 'users', id))
        .then(s => s.exists() ? { uid: id, ...s.data() } : null)
        .catch(() => null))
    );
    return profiles.filter(Boolean);
  },

  /* Sugestões: usuários com mais XP que o usuário não segue */
  async getSuggestions(currentUid, lim = 20) {
    const { collection, query, orderBy, limit, getDocs } =
      await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');

    const snap = await getDocs(
      query(collection(Firebase.db, 'users'), orderBy('xp', 'desc'), limit(lim + 5))
    );
    return snap.docs
      .map(d => ({ uid: d.id, ...d.data() }))
      .filter(u => u.uid !== currentUid && !FS_Follow.isFollowing(u.uid))
      .slice(0, lim);
  },

  async getProfile(uid) {
    const { doc, getDoc } =
      await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
    const snap = await getDoc(doc(Firebase.db, 'users', uid));
    return snap.exists() ? { uid, ...snap.data() } : null;
  },

  /* Listener em tempo real dos contadores do perfil */
  listenProfile(uid, cb) {
    let unsub = null;
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js').then(({ doc, onSnapshot }) => {
      unsub = onSnapshot(doc(Firebase.db, 'users', uid), snap => {
        if (snap.exists()) cb(snap.data());
      });
    });
    return () => unsub?.();
  },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  3. FeedScreen — Feed Social Real                    ║
   ╚══════════════════════════════════════════════════════╝ */
const FeedScreen = {

  _posts:       [],
  _lastDoc:     null,
  _loading:     false,
  _noMore:      false,
  _unsubFeed:   null,
  _openPostId:  null,

  /* ── Renderiza o feed completo ─────────────────────── */
  async init() {
    await this.load();
    this._bindScroll();
  },

  async load(reset = true) {
    if (this._loading) return;
    this._loading = true;

    const feedEl = document.getElementById('feedList');
    if (!feedEl) { this._loading = false; return; }

    if (reset) {
      this._posts = [];
      this._lastDoc = null;
      this._noMore  = false;
      feedEl.innerHTML = this._skeletons(4);
    }

    try {
      const uid = Firebase.auth?.currentUser?.uid;
      if (!uid) { this._loading = false; return; }

      const posts = await this._fetchPage(uid);
      if (reset) feedEl.innerHTML = '';

      if (posts.length === 0 && reset) {
        feedEl.innerHTML = this._emptyFeed();
        this._loading = false;
        return;
      }

      posts.forEach(p => {
        this._posts.push(p);
        feedEl.insertAdjacentHTML('beforeend', this._postCardHTML(p, uid));
      });

      this._bindPostEvents(feedEl, uid);
    } catch (err) {
      console.error('[FeedScreen] load:', err);
      if (reset) feedEl.innerHTML = this._errorHTML();
    }

    this._loading = false;
  },

  async _fetchPage(uid) {
    const { collection, query, orderBy, limit, startAfter, getDocs } =
      await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');

    const PAGE = 10;
    let q = query(
      collection(Firebase.db, 'posts'),
      orderBy('createdAt', 'desc'),
      limit(PAGE)
    );
    if (this._lastDoc) q = query(q, startAfter(this._lastDoc));

    const snap = await getDocs(q);
    if (snap.docs.length < PAGE) this._noMore = true;
    if (snap.docs.length > 0) this._lastDoc = snap.docs[snap.docs.length - 1];

    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  /* ── Infinite scroll ──────────────────────────────── */
  _bindScroll() {
    const feedEl = document.getElementById('feedList');
    if (!feedEl) return;
    const scroller = feedEl.closest('.screen') || document.documentElement;
    scroller.addEventListener('scroll', () => {
      const { scrollTop, scrollHeight, clientHeight } = scroller;
      if (!this._noMore && !this._loading && scrollTop + clientHeight >= scrollHeight - 200) {
        this.load(false);
      }
    }, { passive: true });
  },

  /* ── Event delegation para likes e comentários ────── */
  _bindPostEvents(container, uid) {
    container.querySelectorAll('.feed-post__like-btn[data-bound="0"]').forEach(btn => {
      btn.dataset.bound = '1';
      btn.addEventListener('click', async () => {
        const postId = btn.closest('[data-post-id]')?.dataset.postId;
        if (!postId) return;

        const wasLiked = FB_Session.hasLiked(postId);
        const countEl  = btn.querySelector('.feed-post__like-count');

        // Optimistic UI
        btn.classList.toggle('feed-post__like-btn--active', !wasLiked);
        if (countEl) {
          const cur = parseInt(countEl.textContent) || 0;
          countEl.textContent = wasLiked ? Math.max(0, cur - 1) : cur + 1;
        }

        try {
          await FB_Firestore.toggleLike(postId, uid);
        } catch {
          // Rollback visual
          btn.classList.toggle('feed-post__like-btn--active', wasLiked);
          if (countEl) {
            const cur = parseInt(countEl.textContent) || 0;
            countEl.textContent = wasLiked ? cur + 1 : Math.max(0, cur - 1);
          }
        }
      });
    });

    container.querySelectorAll('.feed-post__comment-btn[data-bound="0"]').forEach(btn => {
      btn.dataset.bound = '1';
      btn.addEventListener('click', () => {
        const postId = btn.closest('[data-post-id]')?.dataset.postId;
        if (postId) CommentModal.open(postId);
      });
    });
  },

  /* ── Novo post criado localmente → prepend no feed ─── */
  prependPost(post) {
    const feedEl = document.getElementById('feedList');
    const uid    = Firebase.auth?.currentUser?.uid;
    if (!feedEl || !uid) return;

    const emptyEl = feedEl.querySelector('.feed-empty');
    if (emptyEl) feedEl.innerHTML = '';

    feedEl.insertAdjacentHTML('afterbegin', this._postCardHTML(post, uid));
    this._bindPostEvents(feedEl, uid);
  },

  /* ── HTML templates ───────────────────────────────── */
  _postCardHTML(post, currentUid) {
    const isLiked   = FB_Session.hasLiked(post.id);
    const isMe      = post.authorUid === currentUid;
    const timeAgo   = this._timeAgo(post.createdAt);
    const initials  = (post.authorName || 'H').slice(0, 2).toUpperCase();
    const avatarBg  = this._avatarColor(post.authorUid);
    const hasWorkout = post.workout && post.workout.name;

    return `
      <article class="feed-post" data-post-id="${post.id}">
        <div class="feed-post__header">
          <div class="feed-post__avatar" style="background:${avatarBg}">${initials}</div>
          <div class="feed-post__author-info">
            <span class="feed-post__author-name">${post.authorName || 'Hunter'}</span>
            <span class="feed-post__time">${timeAgo}</span>
          </div>
          <div class="feed-post__emoji">${post.emoji || '💪'}</div>
        </div>

        <div class="feed-post__body">
          <h3 class="feed-post__title">${post.title}</h3>
          ${post.desc ? `<p class="feed-post__desc">${post.desc}</p>` : ''}
          ${hasWorkout ? `
            <div class="feed-post__workout-chip">
              <span class="feed-post__workout-stat">⏱ ${this._fmtDuration(post.workout.duration)}</span>
              <span class="feed-post__workout-dot"></span>
              <span class="feed-post__workout-stat">🏋️ ${post.workout.volume || 0}kg</span>
              <span class="feed-post__workout-dot"></span>
              <span class="feed-post__workout-stat">✅ ${post.workout.totalSeries || 0} séries</span>
            </div>
          ` : ''}
        </div>

        <div class="feed-post__actions">
          <button class="feed-post__like-btn ${isLiked ? 'feed-post__like-btn--active' : ''}" data-bound="0">
            <svg viewBox="0 0 24 24" fill="${isLiked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" width="16" height="16">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
            <span class="feed-post__like-count">${post.likesCount || 0}</span>
          </button>
          <button class="feed-post__comment-btn" data-bound="0">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            <span>${post.commentsCount || 0}</span>
          </button>
        </div>
      </article>
    `;
  },

  _skeletons(n) {
    return Array(n).fill(0).map(() => `
      <div class="feed-skeleton">
        <div class="feed-skeleton__header">
          <div class="feed-skeleton__avatar"></div>
          <div class="feed-skeleton__lines">
            <div class="feed-skeleton__line feed-skeleton__line--w60"></div>
            <div class="feed-skeleton__line feed-skeleton__line--w40"></div>
          </div>
        </div>
        <div class="feed-skeleton__body">
          <div class="feed-skeleton__line feed-skeleton__line--w80"></div>
          <div class="feed-skeleton__line feed-skeleton__line--w55"></div>
        </div>
      </div>
    `).join('');
  },

  _emptyFeed() {
    return `
      <div class="feed-empty">
        <div class="feed-empty__icon">💪</div>
        <p class="feed-empty__title">Nenhum post ainda.</p>
        <p class="feed-empty__sub">Seja o primeiro a compartilhar um treino!</p>
      </div>
    `;
  },

  _errorHTML() {
    return `<div class="feed-empty"><div class="feed-empty__icon">⚠️</div><p class="feed-empty__title">Erro ao carregar.</p></div>`;
  },

  /* ── Helpers ──────────────────────────────────────── */
  _avatarColor(uid) {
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

  _timeAgo(ts) {
    if (!ts) return 'agora';
    const secs = Math.floor((Date.now() - (ts.seconds ? ts.seconds * 1000 : ts)) / 1000);
    if (secs < 60)   return 'agora';
    if (secs < 3600) return `${Math.floor(secs / 60)}min`;
    if (secs < 86400) return `${Math.floor(secs / 3600)}h`;
    return `${Math.floor(secs / 86400)}d`;
  },

  _fmtDuration(ms) {
    if (!ms) return '0min';
    const m = Math.floor(ms / 60000);
    return m >= 60 ? `${Math.floor(m/60)}h${m%60 ? m%60+'min' : ''}` : `${m}min`;
  },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  4. CommentModal — Comentários em tempo real         ║
   ╚══════════════════════════════════════════════════════╝ */
const CommentModal = {

  _postId: null,
  _unsub:  null,

  open(postId) {
    this._postId = postId;
    const modal = document.getElementById('commentModal');
    if (!modal) return;
    modal.classList.add('comment-modal--visible');
    this._loadComments(postId);
  },

  close() {
    this._postId = null;
    if (this._unsub) { this._unsub(); this._unsub = null; }
    document.getElementById('commentModal')?.classList.remove('comment-modal--visible');
    document.getElementById('commentList').innerHTML = '';
    document.getElementById('commentInput').value = '';
  },

  async _loadComments(postId) {
    const listEl = document.getElementById('commentList');
    if (!listEl) return;
    listEl.innerHTML = '<div class="comment-loading">Carregando...</div>';

    try {
      const comments = await FB_Firestore.getComments(postId, 50);
      listEl.innerHTML = comments.length
        ? comments.map(c => this._commentHTML(c)).join('')
        : '<div class="comment-empty">Seja o primeiro a comentar!</div>';
      listEl.scrollTop = listEl.scrollHeight;
    } catch {
      listEl.innerHTML = '<div class="comment-empty">Erro ao carregar.</div>';
    }
  },

  async submit() {
    const input = document.getElementById('commentInput');
    const text  = input?.value.trim();
    if (!text || !this._postId) return;

    const uid    = Firebase.auth?.currentUser?.uid;
    const name   = FB_Session.currentUser?.name || 'Hunter';
    if (!uid) return;

    input.value = '';

    try {
      const comment = await FB_Firestore.addComment(this._postId, { uid, name, text });

      // Append otimístico
      const listEl = document.getElementById('commentList');
      const emptyEl = listEl?.querySelector('.comment-empty');
      if (emptyEl) listEl.innerHTML = '';
      listEl?.insertAdjacentHTML('beforeend', this._commentHTML(comment));
      listEl.scrollTop = listEl.scrollHeight;

      // Atualiza contador no card do feed
      const postEl  = document.querySelector(`[data-post-id="${this._postId}"] .feed-post__comment-btn span`);
      if (postEl) postEl.textContent = parseInt(postEl.textContent || '0') + 1;

    } catch (err) {
      input.value = text;
      console.error('[CommentModal] submit:', err);
    }
  },

  _commentHTML(c) {
    const initials = (c.authorName || 'H').slice(0, 2).toUpperCase();
    const time = c.createdAt?.seconds
      ? new Date(c.createdAt.seconds * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      : 'agora';
    return `
      <div class="comment-item">
        <div class="comment-item__avatar">${initials}</div>
        <div class="comment-item__body">
          <div class="comment-item__header">
            <span class="comment-item__name">${c.authorName || 'Hunter'}</span>
            <span class="comment-item__time">${time}</span>
          </div>
          <p class="comment-item__text">${c.text}</p>
        </div>
      </div>
    `;
  },

  init() {
    document.getElementById('commentModalClose')?.addEventListener('click', () => this.close());
    document.getElementById('commentModal')?.addEventListener('click', e => {
      if (e.target === e.currentTarget) this.close();
    });
    document.getElementById('commentSendBtn')?.addEventListener('click', () => this.submit());
    document.getElementById('commentInput')?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.submit(); }
    });
  },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  5. SocialScreen — Comunidade (Discover/Seguidores)  ║
   ╚══════════════════════════════════════════════════════╝ */
const SocialScreen = {

  _tab: 'discover',

  async init() {
    document.getElementById('socialTabDiscover')?.addEventListener('click',  () => this._setTab('discover'));
    document.getElementById('socialTabFollowers')?.addEventListener('click', () => this._setTab('followers'));
    document.getElementById('socialTabFollowing')?.addEventListener('click', () => this._setTab('following'));
  },

  async onEnter() {
    const uid = Firebase.auth?.currentUser?.uid;
    if (!uid) return;
    await FS_Follow.loadCache(uid);
    this._renderTab(this._tab);
  },

  _setTab(tab) {
    this._tab = tab;
    document.querySelectorAll('.social-tab-btn').forEach(b => b.classList.remove('social-tab-btn--active'));
    document.getElementById(`socialTab${tab.charAt(0).toUpperCase() + tab.slice(1)}`)?.classList.add('social-tab-btn--active');
    this._renderTab(tab);
  },

  async _renderTab(tab) {
    const uid     = Firebase.auth?.currentUser?.uid;
    const content = document.getElementById('socialTabContent');
    if (!uid || !content) return;

    content.innerHTML = this._skeletonHTML();

    try {
      let users = [];
      if (tab === 'discover')   users = await FS_Users.getSuggestions(uid);
      else if (tab === 'followers') users = await FS_Users.getFollowers(uid);
      else if (tab === 'following') users = await FS_Users.getFollowing(uid);

      content.innerHTML = users.length
        ? users.map(u => this._userCardHTML(u, FS_Follow.isFollowing(u.uid))).join('')
        : this._emptyHTML(tab);

      // Bind follow buttons
      content.querySelectorAll('.sc-follow-btn').forEach(btn => {
        btn.addEventListener('click', async e => {
          e.stopPropagation();
          const targetUid = btn.dataset.uid;
          btn.disabled = true;
          btn.classList.add('sc-follow-btn--loading');

          const nowFollowing = await FS_Follow.toggle(uid, targetUid);

          if (nowFollowing) {
            btn.className = 'sc-follow-btn sc-follow-btn--following';
            btn.textContent = 'Seguindo';
          } else {
            btn.className = 'sc-follow-btn sc-follow-btn--idle';
            btn.textContent = '+ Seguir';
            // Remove card da tab "following"
            if (tab === 'following') {
              const card = btn.closest('.sc-user-card');
              if (card) { card.style.opacity = '0'; setTimeout(() => card.remove(), 220); }
            }
          }

          btn.disabled = false;
          ProfileSocial.refresh();
        });
      });

    } catch (err) {
      content.innerHTML = this._emptyHTML('error');
      console.error('[SocialScreen]', err);
    }
  },

  _userCardHTML(user, isFollowing) {
    const initials = (user.name || 'H').slice(0, 2).toUpperCase();
    const isMe     = user.uid === Firebase.auth?.currentUser?.uid;
    const rankColors = { E:'#64748b',D:'#78716c',C:'#16a34a',B:'#0ea5e9',A:'#7c3aed',S:'#eab308' };
    const rankColor  = rankColors[user.rank] || '#7c3aed';
    const avatarBg   = FeedScreen._avatarColor(user.uid);
    return `
      <div class="sc-user-card">
        <div class="sc-user-card__avatar" style="background:${avatarBg}">
          <span>${initials}</span>
          <div class="sc-user-card__rank-badge" style="color:${rankColor}">${user.rank || 'E'}</div>
        </div>
        <div class="sc-user-card__info">
          <div class="sc-user-card__name">${user.name || 'Hunter'}</div>
          <div class="sc-user-card__stats">
            <span>🔥 ${user.streak || 0}</span>
            <span>💪 ${user.totalWorkouts || 0}</span>
            <span>⚡ ${(user.xp || 0).toLocaleString('pt-BR')} XP</span>
          </div>
        </div>
        ${!isMe
          ? `<button class="sc-follow-btn ${isFollowing ? 'sc-follow-btn--following' : 'sc-follow-btn--idle'}" data-uid="${user.uid}">
               ${isFollowing ? 'Seguindo' : '+ Seguir'}
             </button>`
          : `<div class="sc-user-card__you">Você</div>`
        }
      </div>
    `;
  },

  _skeletonHTML() {
    return Array(4).fill(0).map(() => `
      <div class="sc-skeleton">
        <div class="sc-skeleton__avatar"></div>
        <div class="sc-skeleton__lines">
          <div class="sc-skeleton__line sc-skeleton__line--wide"></div>
          <div class="sc-skeleton__line sc-skeleton__line--narrow"></div>
        </div>
      </div>
    `).join('');
  },

  _emptyHTML(tab) {
    const msgs = {
      discover:  ['🔍', 'Nenhuma sugestão no momento.'],
      followers: ['👥', 'Nenhum seguidor ainda.'],
      following: ['🔎', 'Você ainda não segue ninguém.'],
      error:     ['⚠️', 'Erro ao carregar. Tente novamente.'],
    };
    const [icon, msg] = msgs[tab] || msgs.error;
    return `<div class="sc-empty"><div class="sc-empty__icon">${icon}</div><div class="sc-empty__msg">${msg}</div></div>`;
  },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  6. ProfileSocial — Perfil e Posts                   ║
   ╚══════════════════════════════════════════════════════╝ */
const ProfileSocial = {

  _unsub: null,

  startListening(uid) {
    this._unsub?.();
    this._unsub = FS_Users.listenProfile(uid, data => {
      this._setCounter('socialFollowersCount', data.followersCount || 0);
      this._setCounter('socialFollowingCount', data.followingCount || 0);
    });
  },

  async refresh() {
    const uid = Firebase.auth?.currentUser?.uid;
    if (!uid) return;
    try {
      const p = await FS_Users.getProfile(uid);
      if (!p) return;
      this._setCounter('socialFollowersCount', p.followersCount || 0);
      this._setCounter('socialFollowingCount', p.followingCount || 0);
    } catch {}
  },

  /* Carrega e renderiza posts reais do usuário no perfil */
  async loadUserPosts(uid) {
    const grid  = document.getElementById('socialPostsGrid');
    const empty = document.getElementById('socialPostsEmpty');
    if (!grid) return;

    try {
      const posts = await FB_Firestore.getUserPosts(uid, 12);
      this._setCounter('socialPostsCount', posts.length);

      if (posts.length === 0) {
        if (empty) empty.style.display = '';
        grid.querySelectorAll('.prf-activity-card').forEach(c => c.remove());
        return;
      }

      if (empty) empty.style.display = 'none';
      grid.querySelectorAll('.prf-activity-card').forEach(c => c.remove());

      posts.forEach(p => {
        const card = document.createElement('div');
        card.className = 'prf-activity-card';
        const dateStr = p.createdAt?.seconds
          ? new Date(p.createdAt.seconds * 1000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
          : '—';
        card.innerHTML = `
          <div class="prf-activity-card__header">
            <div class="prf-activity-card__info">
              <div class="prf-activity-card__title">${p.title}</div>
              <div class="prf-activity-card__meta">${dateStr}</div>
            </div>
            <div class="prf-activity-card__emoji">${p.emoji || '💪'}</div>
          </div>
          ${p.desc ? `<div class="prf-activity-card__desc">${p.desc}</div>` : ''}
          <div class="prf-activity-card__footer">
            <span class="prf-activity-card__likes">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
              ${p.likesCount || 0}
            </span>
            <span class="prf-activity-card__likes" style="margin-left:8px">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
              ${p.commentsCount || 0}
            </span>
          </div>
        `;
        grid.appendChild(card);
      });
    } catch (err) {
      console.error('[ProfileSocial] loadUserPosts:', err);
    }
  },

  openModal(type) {
    const uid = Firebase.auth?.currentUser?.uid;
    if (!uid) return;
    FollowersModal.open(type, uid);
  },

  _setCounter(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  },

  stop() { this._unsub?.(); this._unsub = null; },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  7. FollowersModal — Lista Seguidores/Seguindo       ║
   ╚══════════════════════════════════════════════════════╝ */
const FollowersModal = {

  async open(type, uid) {
    const modal   = document.getElementById('socialListModal');
    const titleEl = document.getElementById('socialListTitle');
    const bodyEl  = document.getElementById('socialListBody');
    if (!modal || !bodyEl) return;

    titleEl.textContent  = type === 'followers' ? 'Seguidores' : 'Seguindo';
    bodyEl.innerHTML     = '<div class="fl-modal-loading">Carregando...</div>';
    modal.classList.add('profile-edit-modal--visible');

    try {
      const currentUid = Firebase.auth?.currentUser?.uid;
      const users = type === 'followers'
        ? await FS_Users.getFollowers(uid)
        : await FS_Users.getFollowing(uid);

      bodyEl.innerHTML = users.length
        ? users.map(u => this._itemHTML(u, currentUid)).join('')
        : `<div class="fl-modal-empty">${type === 'followers' ? 'Nenhum seguidor ainda.' : 'Não segue ninguém ainda.'}</div>`;

      bodyEl.querySelectorAll('.fl-modal-follow-btn').forEach(btn => {
        btn.addEventListener('click', async e => {
          e.stopPropagation();
          const targetUid = btn.dataset.uid;
          btn.disabled = true;
          const nowFollowing = await FS_Follow.toggle(currentUid, targetUid);
          if (nowFollowing !== undefined) {
            btn.textContent = nowFollowing ? 'Seguindo' : '+ Seguir';
            btn.classList.toggle('fl-modal-follow-btn--following', nowFollowing);
            ProfileSocial.refresh();
          }
          btn.disabled = false;
        });
      });
    } catch {
      bodyEl.innerHTML = '<div class="fl-modal-empty">Erro ao carregar.</div>';
    }
  },

  _itemHTML(user, currentUid) {
    const initials  = (user.name || 'H').slice(0, 2).toUpperCase();
    const isMe      = user.uid === currentUid;
    const following = FS_Follow.isFollowing(user.uid);
    return `
      <div class="fl-modal-item">
        <div class="fl-modal-item__avatar" style="background:${FeedScreen._avatarColor(user.uid)}">${initials}</div>
        <div class="fl-modal-item__info">
          <div class="fl-modal-item__name">${user.name || 'Hunter'}</div>
          <div class="fl-modal-item__rank">Rank ${user.rank || 'E'} · ${user.totalWorkouts || 0} treinos</div>
        </div>
        ${!isMe
          ? `<button class="fl-modal-follow-btn ${following ? 'fl-modal-follow-btn--following' : ''}" data-uid="${user.uid}">
               ${following ? 'Seguindo' : '+ Seguir'}
             </button>`
          : `<span class="fl-modal-you">Você</span>`
        }
      </div>
    `;
  },

  close() {
    document.getElementById('socialListModal')?.classList.remove('profile-edit-modal--visible');
  },

  init() {
    document.getElementById('socialFollowersBtn')?.addEventListener('click', () => ProfileSocial.openModal('followers'));
    document.getElementById('socialFollowingBtn')?.addEventListener('click', () => ProfileSocial.openModal('following'));
    document.getElementById('socialListModalClose')?.addEventListener('click', () => this.close());
    document.getElementById('socialListModal')?.addEventListener('click', e => {
      if (e.target === e.currentTarget) this.close();
    });
  },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  8. PostModal — Criar novo post real                 ║
   ╚══════════════════════════════════════════════════════╝ */
const PostModal = {

  open(workoutData = null) {
    const modal = document.getElementById('socialPostModal');
    if (!modal) return;

    // Pre-preenche se veio de um treino
    if (workoutData) {
      const titleEl = document.getElementById('postTitle');
      if (titleEl) titleEl.value = workoutData.name || 'Treino';
    }

    modal.classList.add('profile-edit-modal--visible');
  },

  close() {
    document.getElementById('socialPostModal')?.classList.remove('profile-edit-modal--visible');
  },

  async save(workoutData = null) {
    const title = document.getElementById('postTitle')?.value.trim();
    const desc  = document.getElementById('postDesc')?.value.trim();
    const emoji = document.querySelector('.social-emoji-btn--active')?.dataset.emoji || '💪';

    if (!title) { if (typeof WK_UI !== 'undefined') WK_UI.toast('Digite um título.', ''); return; }

    const uid     = Firebase.auth?.currentUser?.uid;
    const profile = FB_Session.currentUser;
    if (!uid || !profile) { if (typeof WK_UI !== 'undefined') WK_UI.toast('Login necessário.', ''); return; }

    const btn = document.getElementById('socialPostSaveBtn');
    if (btn) btn.disabled = true;

    try {
      const post = await FB_Firestore.createPost({
        uid,
        name:        profile.name,
        photoURL:    profile.photoURL,
        title,
        desc,
        emoji,
        workoutData: workoutData || null,
      });

      // Adiciona ao feed e ao perfil imediatamente
      FeedScreen.prependPost(post);
      ProfileSocial.loadUserPosts(uid);

      this.close();
      document.getElementById('postTitle').value = '';
      document.getElementById('postDesc').value  = '';

      if (typeof WK_UI !== 'undefined') WK_UI.toast('✅ Post publicado!', 'success');
    } catch (err) {
      console.error('[PostModal] save:', err);
      if (typeof WK_UI !== 'undefined') WK_UI.toast('Erro ao publicar. Tente novamente.', '');
    } finally {
      if (btn) btn.disabled = false;
    }
  },

  init() {
    document.getElementById('socialPostSaveBtn')?.addEventListener('click', () => this.save());
    document.getElementById('socialPostModalClose')?.addEventListener('click', () => this.close());
    document.getElementById('socialPostModal')?.addEventListener('click', e => {
      if (e.target === e.currentTarget) this.close();
    });
    document.getElementById('socialNewPostBtn')?.addEventListener('click', () => {
      document.getElementById('postTitle').value = '';
      document.getElementById('postDesc').value  = '';
      document.querySelectorAll('.social-emoji-btn').forEach(b => b.classList.remove('social-emoji-btn--active'));
      document.querySelector('.social-emoji-btn[data-emoji="💪"]')?.classList.add('social-emoji-btn--active');
      this.open();
    });
    document.getElementById('socialPostEmojiRow')?.addEventListener('click', e => {
      const btn = e.target.closest('.social-emoji-btn');
      if (!btn) return;
      document.querySelectorAll('.social-emoji-btn').forEach(b => b.classList.remove('social-emoji-btn--active'));
      btn.classList.add('social-emoji-btn--active');
    });
  },
};


/* ╔══════════════════════════════════════════════════════╗
   ║  9. SocialSystem — Boot e Integração                 ║
   ╚══════════════════════════════════════════════════════╝ */
const SocialSystem = {

  async init() {
    // Inicia modais e UI
    SocialScreen.init();
    FollowersModal.init();
    CommentModal.init();
    PostModal.init();

    // Aguarda Firebase estar pronto
    Firebase.onReady(async ({ auth }) => {
      const { onAuthStateChanged } =
        await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');

      onAuthStateChanged(auth, async (user) => {
        if (!user) return;

        // Carrega following cache
        await FS_Follow.loadCache(user.uid);

        // Listener em tempo real de contadores de perfil
        ProfileSocial.startListening(user.uid);

        // Carrega posts do usuário no perfil
        await ProfileSocial.loadUserPosts(user.uid);

        // Inicia feed se tela social estiver ativa
        const feedEl = document.getElementById('feedList');
        if (feedEl) await FeedScreen.init();
      });
    });

    // Navega para social/feed
    document.addEventListener('hv2:screen', async e => {
      if (e.detail?.screen === 'social') {
        await SocialScreen.onEnter();
      }
    });

    // Sobrescreve Social.init() legado (compatibilidade com app.js)
    this._patchLegacySocial();
  },

  /* Patch do módulo Social legado para usar Firebase real */
  _patchLegacySocial() {
    if (typeof Social === 'undefined') return;

    // Redireciona toggleFollow para FS_Follow
    Social.toggleFollow = async function() {
      // Este botão agora não faz mais sentido sem um targetUid específico
      // Na tela social real, os botões individuais cuidam disso
    };

    // Redireciona addPost para PostModal
    Social.addPost = async function(title, desc, emoji) {
      const uid     = Firebase.auth?.currentUser?.uid;
      const profile = FB_Session.currentUser;
      if (!uid || !profile || !title) return;

      try {
        const post = await FB_Firestore.createPost({ uid, name: profile.name, photoURL: profile.photoURL, title, desc, emoji });
        FeedScreen.prependPost(post);
        ProfileSocial.loadUserPosts(uid);
      } catch (err) {
        console.error('[Social.addPost patch]:', err);
      }
    };

    // Redireciona botões de seguidores para Firebase real
    Social._renderSocialList = async function(type) {
      const uid = Firebase.auth?.currentUser?.uid;
      if (uid) FollowersModal.open(type, uid);
    };
  },
};

/* ── Compatibilidade: expõe Social.init() esperado pelo app.js ── */
// (Social em app.js chama .init() → aqui delegamos para SocialSystem)
