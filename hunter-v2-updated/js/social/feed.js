/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/social/feed.js
 *  Módulo social legado + integração Firebase.
 *
 *  Contém: Social (sistema local)
 *  O sistema Firebase real fica em firebase/ e social/
 * ═══════════════════════════════════════════════
 */

'use strict';

const Social = {

  /* ── STORAGE KEYS ── */
  KEY_FOLLOWERS : 'hv2_social_followers',
  KEY_FOLLOWING  : 'hv2_social_following',
  KEY_POSTS      : 'hv2_social_posts',
  KEY_IS_FOLLOWING: 'hv2_social_is_following',

  /* ── LOAD / SAVE ── */
  _load(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  },
  _save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch(e) {}
  },

  getFollowers()  { return this._load(this.KEY_FOLLOWERS, this._defaultFollowers()); },
  getFollowing()  { return this._load(this.KEY_FOLLOWING,  this._defaultFollowing()); },
  getPosts()      { return this._load(this.KEY_POSTS, []); },
  isFollowing()   { return this._load(this.KEY_IS_FOLLOWING, false); },

  /* ── MOCK DATA (primeiros visitantes vêem dados verossímeis) ── */
  _defaultFollowers() {
    return [
      { id: 'u1', name: 'Kang', initial: 'K', rank: '🥈 Silver', rankLabel: 'Silver' },
      { id: 'u2', name: 'Cha Hae-In', initial: 'C', rank: '💜 Platinum', rankLabel: 'Platinum' },
      { id: 'u3', name: 'Go Gunhee', initial: 'G', rank: '🥉 Bronze', rankLabel: 'Bronze' },
    ];
  },
  _defaultFollowing() {
    return [
      { id: 'u4', name: 'Woo Jinchul', initial: 'W', rank: '🥇 Gold', rankLabel: 'Gold' },
      { id: 'u5', name: 'Baek Yoonho', initial: 'B', rank: '💜 Platinum', rankLabel: 'Platinum' },
    ];
  },

  /* ── FOLLOW / UNFOLLOW ── */
  toggleFollow() {
    const following = !this.isFollowing();
    this._save(this.KEY_IS_FOLLOWING, following);

    // Atualiza contagem de seguidores (simula ação real)
    const followers = this.getFollowers();
    const myEntry   = { id: 'me_self', name: 'Você', initial: '⭐', rank: Profile.getCurrentRank().name, rankLabel: Profile.getCurrentRank().name };

    if (following) {
      if (!followers.find(f => f.id === 'me_self')) followers.push(myEntry);
    } else {
      const idx = followers.findIndex(f => f.id === 'me_self');
      if (idx !== -1) followers.splice(idx, 1);
    }
    this._save(this.KEY_FOLLOWERS, followers);

    this._renderFollowBtn(following);
    this._renderCounts();
    WK_UI.toast(following ? '✅ Seguindo!' : 'Deixou de seguir.', following ? 'success' : '');
  },

  /* ── POSTS ── */
  addPost(title, desc, emoji) {
    const posts = this.getPosts();
    posts.unshift({
      id: Date.now(),
      title: title || 'Treino',
      desc: desc || '',
      emoji: emoji || '💪',
      date: new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }),
    });
    this._save(this.KEY_POSTS, posts);
    this._renderPostsGrid();
    this._renderCounts();
  },

  /* ── RENDER ── */
  render() {
    this._renderCounts();
    this._renderFollowBtn(this.isFollowing());
    this._renderPostsGrid();
  },

  _renderCounts() {
    // Contadores de seguidores/seguindo são gerenciados pelo ProfileSocial (Firebase real)
    // Aqui só atualiza o contador de posts locais
    const posts = this.getPosts();
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('socialPostsCount', posts.length);
    // Delega followers/following ao Firebase real
    if (typeof ProfileSocial !== 'undefined') {
      ProfileSocial.refresh();
    } else {
      const followers = this.getFollowers();
      const following  = this.getFollowing();
      setEl('socialFollowersCount', followers.length);
      setEl('socialFollowingCount', following.length);
    }
  },

  _renderFollowBtn(following) {
    const btn   = document.getElementById('socialFollowBtn');
    const icon  = document.getElementById('socialFollowIcon');
    const label = document.getElementById('socialFollowLabel');
    if (!btn) return;

    if (following) {
      btn.classList.add('prf-follow-btn--following');
      btn.classList.remove('social-follow-btn--following');
      if (label) label.textContent = 'Seguindo';
    } else {
      btn.classList.remove('prf-follow-btn--following');
      btn.classList.remove('social-follow-btn--following');
      if (label) label.textContent = 'Seguir';
    }
  },

  _renderPostsGrid() {
    const grid  = document.getElementById('socialPostsGrid');
    const empty = document.getElementById('socialPostsEmpty');
    if (!grid) return;

    const posts = this.getPosts();

    if (posts.length === 0) {
      if (empty) empty.style.display = '';
      const cards = grid.querySelectorAll('.prf-activity-card');
      cards.forEach(c => c.remove());
      return;
    }

    if (empty) empty.style.display = 'none';
    const cards = grid.querySelectorAll('.prf-activity-card');
    cards.forEach(c => c.remove());

    posts.forEach(p => {
      const card = document.createElement('div');
      card.className = 'prf-activity-card';
      const xpLabel = p.xp ? `+${p.xp} XP` : '';
      card.innerHTML = `
        <div class="prf-activity-card__header">
          <div class="prf-activity-card__info">
            <div class="prf-activity-card__title">${p.title}</div>
            <div class="prf-activity-card__meta">${p.date}</div>
          </div>
          <div class="prf-activity-card__emoji">${p.emoji}</div>
        </div>
        ${p.desc ? `<div class="prf-activity-card__desc">${p.desc}</div>` : ''}
        <div class="prf-activity-card__footer">
          <span class="prf-activity-card__xp">${xpLabel}</span>
          <span class="prf-activity-card__likes">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
            0
          </span>
        </div>
      `;
      card.addEventListener('click', () => {
        WK_UI.toast(`${p.emoji} ${p.title}${p.desc ? ' — ' + p.desc : ''}`, '');
      });
      grid.appendChild(card);
    });
  },

  _renderSocialList(type) {
    const items  = type === 'followers' ? this.getFollowers() : this.getFollowing();
    const title  = type === 'followers' ? 'Seguidores' : 'Seguindo';
    const body   = document.getElementById('socialListBody');
    const titleEl = document.getElementById('socialListTitle');

    if (titleEl) titleEl.textContent = title;
    if (!body) return;

    if (items.length === 0) {
      body.innerHTML = `<div class="social-list-empty">Nenhum ${type === 'followers' ? 'seguidor' : 'seguindo'} ainda.</div>`;
      return;
    }

    body.innerHTML = items.map(u => `
      <div class="social-list-item">
        <div class="social-list-item__avatar">${u.initial}</div>
        <div class="social-list-item__info">
          <div class="social-list-item__name">${u.name}</div>
          <div class="social-list-item__rank">${u.rank}</div>
        </div>
      </div>
    `).join('');
  },

  /* ── INIT ── */
  init() {
    // Follow button
    document.getElementById('socialFollowBtn')?.addEventListener('click', () => Social.toggleFollow());

    // Share button
    document.getElementById('socialShareBtn')?.addEventListener('click', () => {
      if (navigator.share) {
        navigator.share({ title: 'Hunter V2 — Meu Perfil Fitness', text: `Confira meu perfil no Hunter V2! 💪`, url: location.href });
      } else {
        WK_UI.toast('🔗 Link copiado!', 'success');
      }
    });

    // Seguidores modal
    document.getElementById('socialFollowersBtn')?.addEventListener('click', () => {
      Social._renderSocialList('followers');
      document.getElementById('socialListModal')?.classList.add('profile-edit-modal--visible');
    });

    // Seguindo modal
    document.getElementById('socialFollowingBtn')?.addEventListener('click', () => {
      Social._renderSocialList('following');
      document.getElementById('socialListModal')?.classList.add('profile-edit-modal--visible');
    });

    // Fechar list modal
    const closeListModal = () => document.getElementById('socialListModal')?.classList.remove('profile-edit-modal--visible');
    document.getElementById('socialListModalClose')?.addEventListener('click', closeListModal);
    document.getElementById('socialListModal')?.addEventListener('click', e => { if (e.target === e.currentTarget) closeListModal(); });

    // Novo post
    document.getElementById('socialNewPostBtn')?.addEventListener('click', () => {
      document.getElementById('postTitle').value = '';
      document.getElementById('postDesc').value  = '';
      // Reset emoji selection
      document.querySelectorAll('.social-emoji-btn').forEach(b => b.classList.remove('social-emoji-btn--active'));
      document.querySelector('.social-emoji-btn[data-emoji="💪"]')?.classList.add('social-emoji-btn--active');
      document.getElementById('socialPostModal')?.classList.add('profile-edit-modal--visible');
    });

    // Emoji picker
    document.getElementById('socialPostEmojiRow')?.addEventListener('click', e => {
      const btn = e.target.closest('.social-emoji-btn');
      if (!btn) return;
      document.querySelectorAll('.social-emoji-btn').forEach(b => b.classList.remove('social-emoji-btn--active'));
      btn.classList.add('social-emoji-btn--active');
    });

    // Salvar post
    document.getElementById('socialPostSaveBtn')?.addEventListener('click', () => {
      const title = document.getElementById('postTitle')?.value.trim();
      const desc  = document.getElementById('postDesc')?.value.trim();
      const emoji = document.querySelector('.social-emoji-btn--active')?.dataset.emoji || '💪';
      if (!title) { WK_UI.toast('Digite um título para o post.', ''); return; }
      Social.addPost(title, desc, emoji);
      document.getElementById('socialPostModal')?.classList.remove('profile-edit-modal--visible');
      WK_UI.toast('✅ Post publicado!', 'success');
    });

    // Fechar post modal
    const closePostModal = () => document.getElementById('socialPostModal')?.classList.remove('profile-edit-modal--visible');
    document.getElementById('socialPostModalClose')?.addEventListener('click', closePostModal);
    document.getElementById('socialPostModal')?.addEventListener('click', e => { if (e.target === e.currentTarget) closePostModal(); });
  },
};

