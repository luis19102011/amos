/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/profile/stats.js
 *  Sistema completo de perfil de usuário.
 *
 *  Contém: Profile
 *
 *  SISTEMA DE RANKS: E D C B A S
 *  COMO ADICIONAR CONQUISTAS:
 *    Adicione em Profile.ACHIEVEMENTS:
 *    { id:'ach_X', icon:'🏆', name:'Nome',
 *      desc:'Descrição', check: () => boolean }
 * ═══════════════════════════════════════════════
 */

'use strict';

const Profile = {

  /* ── SISTEMA DE RANKS ─────────────────────────── */
  RANKS: [
    { id: 'bronze',  name: 'Bronze',  icon: '🥉', minWorkouts: 0,   minLevel: 0,  color: '#cd7f32' },
    { id: 'silver',  name: 'Prata',   icon: '🥈', minWorkouts: 10,  minLevel: 5,  color: '#b0b8c9' },
    { id: 'gold',    name: 'Ouro',    icon: '🥇', minWorkouts: 25,  minLevel: 10, color: '#f5c518' },
    { id: 'elite',   name: 'Elite',   icon: '💎', minWorkouts: 50,  minLevel: 20, color: '#a78bfa' },
    { id: 'monarch', name: 'Monarch', icon: '👑', minWorkouts: 100, minLevel: 40, color: '#e879f9' },
  ],

  /* ── SISTEMA DE CONQUISTAS ────────────────────── */
  ACHIEVEMENTS: [
    { id: 'first_workout',  icon: '🏁', name: 'Primeiro Passo',  desc: 'Complete seu primeiro treino',     check: () => Profile._getTotalWorkouts() >= 1 },
    { id: 'streak_3',       icon: '🔥', name: 'Em Chamas',       desc: '3 dias seguidos de treino',        check: () => State.user.bestStreak >= 3 },
    { id: 'streak_7',       icon: '⚡', name: 'Semana Perfeita', desc: '7 dias seguidos de treino',        check: () => State.user.bestStreak >= 7 },
    { id: 'workouts_10',    icon: '💪', name: 'Dedicado',        desc: '10 treinos concluídos',            check: () => Profile._getTotalWorkouts() >= 10 },
    { id: 'workouts_25',    icon: '🏋️', name: 'Atleta',          desc: '25 treinos concluídos',            check: () => Profile._getTotalWorkouts() >= 25 },
    { id: 'workouts_50',    icon: '🦅', name: 'Veterano',        desc: '50 treinos concluídos',            check: () => Profile._getTotalWorkouts() >= 50 },
    { id: 'first_pr',       icon: '🏅', name: 'Recordista',      desc: 'Bata seu primeiro PR',             check: () => Object.keys(WK_Data.getPRs()).length >= 1 },
    { id: 'prs_5',          icon: '🌟', name: 'Lendário',        desc: 'Bata 5 PRs diferentes',            check: () => Object.keys(WK_Data.getPRs()).length >= 5 },
    { id: 'level_10',       icon: '🎯', name: 'Nível 10',        desc: 'Alcance o nível 10',               check: () => State.user.level >= 10 },
    { id: 'rank_silver',    icon: '🥈', name: 'Rank Prata',      desc: 'Alcance o rank Prata',             check: () => Profile._getTotalWorkouts() >= 10 },
    { id: 'rank_gold',      icon: '🥇', name: 'Rank Ouro',       desc: 'Alcance o rank Ouro',              check: () => Profile._getTotalWorkouts() >= 25 },
    { id: 'rank_monarch',   icon: '👑', name: 'Monarch',         desc: 'Alcance o rank Monarch',           check: () => Profile._getTotalWorkouts() >= 100 },
  ],

  /* ── HELPERS ──────────────────────────────────── */
  _getTotalWorkouts() {
    return WK_Data.getHistory().length || State.user.totalWorkouts;
  },

  getCurrentRank() {
    const total = this._getTotalWorkouts();
    const level = State.user.level;
    let rank = this.RANKS[0];
    for (const r of this.RANKS) {
      if (total >= r.minWorkouts && level >= r.minLevel) rank = r;
    }
    return rank;
  },

  _getTotalTimeMs() {
    return WK_Data.getHistory().reduce((s, w) => s + (w.duration || 0), 0);
  },

  _getTotalVolume() {
    return WK_Data.getHistory().reduce((s, w) => s + (w.volume || 0), 0);
  },

  _getTotalXP() {
    return WK_Data.getHistory().reduce((s, w) => s + (w.xpEarned || 0), 0) + State.user.xp;
  },

  /* ── LOAD / SAVE DO PERFIL ────────────────────── */
  loadProfileInfo() {
    const saved = WK_Data.load('hv2_profile_info', null);
    if (saved) {
      State.user.name = saved.name || State.user.name;
      // Guarda bio separado do State
      Profile._bio = saved.bio || 'Só existe uma direção: para cima. 💪';
    } else {
      Profile._bio = 'Só existe uma direção: para cima. 💪';
    }
  },

  saveProfileInfo(name, bio) {
    WK_Data.save('hv2_profile_info', { name, bio });
    State.user.name = name;
    Profile._bio = bio;
  },

  loadPhoto() {
    return WK_Data.load('hv2_profile_photo', null);
  },

  savePhoto(base64) {
    try { WK_Data.save('hv2_profile_photo', base64); } catch(e) {}
  },

  /* ── RENDER PRINCIPAL ─────────────────────────── */
  render() {
    Profile.loadProfileInfo();
    Profile._renderHeader();
    Profile._renderStats();
    Social.render();
  },

  _renderHeader() {
    const rank = Profile.getCurrentRank();

    // Nome e bio
    const nameEl = document.getElementById('profileName');
    const bioEl  = document.getElementById('profileBio');
    if (nameEl) nameEl.textContent = State.user.name;
    if (bioEl)  bioEl.textContent  = Profile._bio || 'Só existe uma direção: para cima. 💪';

    // Iniciais no avatar
    const initials = document.getElementById('profileAvatarInitials');
    if (initials) initials.textContent = State.user.name.charAt(0).toUpperCase();

    // Foto salva — centraliza em _applyPhotoToUI
    const photo = Profile.loadPhoto();
    Profile._applyPhotoToUI(photo || null);

    // Rank badge — new pill style
    const badge = document.getElementById('profileRankBadge');
    const rname = document.getElementById('profileRankName');
    const rdot  = document.getElementById('profileRankDot');
    const rlabelSub = document.getElementById('profileRankBadgeLabel');
    if (badge) {
      badge.className = `prf-rank-pill prf-rank-pill--${rank.id}`;
    }
    if (rname) rname.textContent = rank.name;
    if (rlabelSub) rlabelSub.textContent = rank.name;

    // Level display
    Profile._setEl('profileLevel',  State.user.level);
    Profile._setEl('profileStreak', State.user.streak);

    // XP card
    Profile._setEl('profileLevelNext', State.user.level + 1);
    Profile._setEl('profileXPCur',     State.user.xp);
    Profile._setEl('profileXPNext',    State.user.xpToNextLevel);
    const pct = Math.min((State.user.xp / State.user.xpToNextLevel) * 100, 100);

    setTimeout(() => {
      const fill = document.getElementById('profileXPFill');
      if (fill) fill.style.width = `${pct}%`;

      // XP arc ring (SVG stroke-dashoffset)
      const arc = document.getElementById('profileLevelArc');
      if (arc) {
        const circumference = 2 * Math.PI * 24; // r=24
        const offset = circumference * (1 - pct / 100);
        arc.style.strokeDasharray  = circumference;
        arc.style.strokeDashoffset = offset;
      }
    }, 400);
  },

  _renderStats() {
    const history     = WK_Data.getHistory();
    const totalMs     = Profile._getTotalTimeMs();
    const totalHours  = (totalMs / 3600000).toFixed(1);
    const totalVol    = (Profile._getTotalVolume() / 1000).toFixed(1);
    const totalPRs    = Object.keys(WK_Data.getPRs()).length;
    const totalXP     = Profile._getTotalXP();
    const total       = history.length || State.user.totalWorkouts;

    Profile._setEl('statTotalWorkouts', total);
    Profile._setEl('statTotalTime',     totalHours + 'h');
    Profile._setEl('statTotalPRs',      totalPRs);
    Profile._setEl('statBestStreak',    State.user.bestStreak);
    Profile._setEl('statTotalVolume',   totalVol + 't');
    Profile._setEl('statTotalXP',       totalXP);
  },

  _renderRankTrail() {
    // Legacy rank trail (if exists)
    const trail = document.getElementById('rankTrail');
    if (trail) {
      const curRank  = Profile.getCurrentRank();
      const curIdx   = Profile.RANKS.findIndex(r => r.id === curRank.id);
      trail.innerHTML = Profile.RANKS.map((r, i) => {
        const isDone   = i < curIdx;
        const isActive = i === curIdx;
        let dotClass = 'rank-trail__dot';
        let nameClass = 'rank-trail__name';
        if (isDone)   { dotClass += ' rank-trail__dot--done'; nameClass += ' rank-trail__name--done'; }
        if (isActive) { dotClass += ' rank-trail__dot--active'; nameClass += ' rank-trail__name--active'; }
        return `<div class="rank-trail__item">
          <div class="${dotClass}">${isDone ? '✓' : r.icon}</div>
          <span class="${nameClass}">${r.name}</span>
        </div>`;
      }).join('');
    }

    // New premium rank track nodes
    const curRank = Profile.getCurrentRank();
    const curIdx  = Profile.RANKS.findIndex(r => r.id === curRank.id);
    document.querySelectorAll('.prf-rank-node').forEach((node, i) => {
      node.classList.remove('prf-rank-node--done', 'prf-rank-node--active');
      if (i < curIdx)      node.classList.add('prf-rank-node--done');
      else if (i === curIdx) node.classList.add('prf-rank-node--active');
    });
  },

  _renderHistory() {
    const list    = document.getElementById('profileHistoryList');
    const empty   = document.getElementById('profileHistoryEmpty');
    const count   = document.getElementById('profileHistoryCount');
    if (!list) return;

    const history = WK_Data.getHistory();
    if (count) count.textContent = `${history.length} treino${history.length !== 1 ? 's' : ''}`;

    if (history.length === 0) {
      if (empty) empty.style.display = '';
      return;
    }
    if (empty) empty.style.display = 'none';

    const recent = [...history].reverse().slice(0, 8);
    list.innerHTML = recent.map(w => {
      const date = new Date(w.date).toLocaleDateString('pt-BR', {
        weekday: 'short', day: 'numeric', month: 'short',
      });
      const dur = WK_Timer.formatDuration(w.duration);
      const icon = Profile._workoutIcon(w.name);
      return `<div class="profile-history-item">
        <div class="profile-history-item__icon">${icon}</div>
        <div class="profile-history-item__info">
          <span class="profile-history-item__name">${w.name}</span>
          <div class="profile-history-item__meta">
            <span>📅 ${date}</span>
            <span>⏱ ${dur}</span>
            <span>📊 ${w.totalSeries} séries</span>
          </div>
        </div>
        <span class="profile-history-item__xp">+${w.xpEarned} XP</span>
      </div>`;
    }).join('');
  },

  _workoutIcon(name) {
    const n = (name || '').toLowerCase();
    if (n.includes('peito'))   return '💪';
    if (n.includes('costas'))  return '🏋️';
    if (n.includes('perna'))   return '🦵';
    if (n.includes('cardio') || n.includes('core')) return '🔥';
    if (n.includes('ombro'))   return '🙆';
    if (n.includes('full'))    return '⚡';
    return '🏋️';
  },

  _renderAchievements() {
    const grid    = document.getElementById('profileAchievementsGrid');
    const counter = document.getElementById('profileAchievementsUnlocked');
    if (!grid) return;

    let unlocked = 0;
    grid.innerHTML = Profile.ACHIEVEMENTS.map(ach => {
      const done = ach.check();
      if (done) unlocked++;
      return `<div class="achievement-card ${done ? 'achievement-card--unlocked' : 'achievement-card--locked'}" title="${ach.desc}">
        ${done ? '<div class="achievement-card__badge">✓</div>' : ''}
        <div class="achievement-card__icon">${ach.icon}</div>
        <span class="achievement-card__name">${ach.name}</span>
      </div>`;
    }).join('');

    if (counter) counter.textContent = `${unlocked} / ${Profile.ACHIEVEMENTS.length}`;
  },

  /* ── COMPARTILHAMENTO DE PERFIL ──────────────── */

  /**
   * Compartilha o perfil do usuário.
   * - Mobile/Desktop com suporte: usa Web Share API (navigator.share)
   * - Fallback: copia texto descritivo para a área de transferência
   * Mostra feedback visual via toast.
   */
  async shareProfile() {
    const name    = State.user.name  || 'Hunter';
    const level   = State.user.level || 1;
    const streak  = State.user.streak || 0;
    const rank    = Profile.getCurrentRank();
    const rankIcon = rank?.icon || '🏅';

    const shareText = `${rankIcon} ${name} — Rank ${rank?.name || 'Bronze'}\n` +
                      `⚡ Nível ${level}  🔥 ${streak} dias de streak\n` +
                      `Treine com o HUNTER V2 e evolua.`;

    // Tenta Web Share API (mobile-native + desktop Chrome 89+)
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Perfil de ${name} — HUNTER V2`,
          text:  shareText,
        });
        // Feedback só se o usuário completou (share não cancelado)
        WK_UI.toast('✅ Perfil compartilhado!', 'success');
        return;
      } catch(err) {
        // AbortError = usuário cancelou voluntariamente — silencia
        if (err.name === 'AbortError') return;
        // Outro erro → cai no fallback abaixo
      }
    }

    // Fallback: copia para área de transferência
    try {
      await navigator.clipboard.writeText(shareText);
      WK_UI.toast('📋 Perfil copiado!', 'success');
    } catch(e) {
      // Último fallback: execCommand (Safari iOS antigo)
      try {
        const ta = document.createElement('textarea');
        ta.value = shareText;
        ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
        document.body.appendChild(ta);
        ta.focus(); ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        WK_UI.toast('📋 Perfil copiado!', 'success');
      } catch(e2) {
        WK_UI.toast('Não foi possível compartilhar.', '');
      }
    }
  },

  /* ── FOTO DE PERFIL ───────────────────────────── */

  /* ── FOTO DE PERFIL ───────────────────────────── */

  /**
   * Processa o arquivo de foto selecionado.
   * Fluxo: FileReader → preview imediato → canvas resize → salva → sync UI
   *
   * PREPARADO PARA FIREBASE STORAGE:
   * Substitua Profile.savePhoto(compressed) por
   * Profile._uploadPhotoToStorage(uid, compressed) quando disponível.
   */
  _handlePhotoChange(file) {
    if (!file || !file.type.startsWith('image/')) {
      WK_UI.toast('Selecione uma imagem válida.', ''); return;
    }
    if (file.size > 10 * 1024 * 1024) {
      WK_UI.toast('Imagem muito grande (máx 10MB).', ''); return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const srcData = ev.target.result;

      // Preview imediato no avatar principal e no mini-preview do modal
      Profile._applyPhotoToUI(srcData);

      // Resize via canvas: crop quadrado central → 200×200 JPEG 70%
      const imgEl = new Image();
      imgEl.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 200; canvas.height = 200;
        const ctx = canvas.getContext('2d');
        const min = Math.min(imgEl.width, imgEl.height);
        const sx  = (imgEl.width  - min) / 2;
        const sy  = (imgEl.height - min) / 2;
        ctx.drawImage(imgEl, sx, sy, min, min, 0, 0, 200, 200);
        const compressed = canvas.toDataURL('image/jpeg', 0.7);

        // Salva localmente e aplica versão comprimida final
        Profile.savePhoto(compressed);
        Profile._applyPhotoToUI(compressed);

        /* ─── FIREBASE STORAGE (futuramente) ───────────────────────
         * const uid = Firebase.auth?.currentUser?.uid;
         * if (uid) {
         *   Profile._uploadPhotoToStorage(uid, compressed)
         *     .then(url => {
         *       Profile.savePhoto(url);
         *       Profile._applyPhotoToUI(url);
         *       FB_Firestore.updateUserProfile(uid, { photoURL: url });
         *     }).catch(() => {});
         * }
         * ─────────────────────────────────────────────────────────── */

        WK_UI.toast('✅ Foto atualizada!', 'success');
      };
      imgEl.onerror = () => WK_UI.toast('Erro ao processar imagem.', '');
      imgEl.src = srcData;
    };
    reader.onerror = () => WK_UI.toast('Erro ao ler arquivo.', '');
    reader.readAsDataURL(file);
  },

  /**
   * Aplica uma foto (URL ou base64) em todos os lugares da UI:
   * - Avatar principal do perfil (#profileAvatarImg)
   * - Preview do modal de edição (#editPhotoImg)
   * - Topbar avatar (inicial → foto)
   * - Botão "Remover foto" (visível/oculto)
   * Passa null para reverter para iniciais.
   */
  _applyPhotoToUI(src) {
    const mainImg   = document.getElementById('profileAvatarImg');
    const initials  = document.getElementById('profileAvatarInitials');
    const editImg   = document.getElementById('editPhotoImg');
    const editInits = document.getElementById('editPhotoInitials');
    const removeBtn = document.getElementById('removePhotoBtn');

    if (src) {
      // Avatar principal
      if (mainImg)  { mainImg.src = src; mainImg.style.display = 'block'; }
      if (initials)   initials.style.display = 'none';

      // Preview no modal
      if (editImg)  { editImg.src = src; editImg.style.display = 'block'; }
      if (editInits)  editInits.style.display = 'none';

      // Botão remover visível
      if (removeBtn) removeBtn.style.display = '';
    } else {
      // Sem foto → mostra iniciais
      if (mainImg)  { mainImg.src = ''; mainImg.style.display = 'none'; }
      if (initials)   initials.style.display = '';

      if (editImg)  { editImg.src = ''; editImg.style.display = 'none'; }
      if (editInits)  editInits.style.display = '';

      if (removeBtn) removeBtn.style.display = 'none';
    }

    // Topbar: mantém inicial (não substituímos por foto na topbar por espaço)
    const topbarAv = document.querySelector('.topbar__avatar span');
    if (topbarAv) {
      topbarAv.textContent = (State.user.name || 'H').charAt(0).toUpperCase();
    }
  },

  /**
   * Remove a foto de perfil e reverte para iniciais.
   */
  removePhoto() {
    Profile.savePhoto(null);
    try { localStorage.removeItem('hv2_profile_photo'); } catch(e) {}
    Profile._applyPhotoToUI(null);
    WK_UI.toast('Foto removida.', '');
  },

  /**
   * Stub para Firebase Storage — descomentar quando Storage estiver ativo.
   *
   * async _uploadPhotoToStorage(uid, base64) {
   *   const { getStorage, ref, uploadString, getDownloadURL } =
   *     await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js");
   *   const storage  = getStorage(Firebase.app);
   *   const photoRef = ref(storage, `avatars/${uid}.jpg`);
   *   await uploadString(photoRef, base64, 'data_url');
   *   return await getDownloadURL(photoRef);
   * },
   */

  /* ── INICIALIZAÇÃO ────────────────────────────── */
  init() {
    // Abrir modal de edição — sincroniza preview de foto ao abrir
    document.getElementById('profileEditBtn')?.addEventListener('click', () => {
      const modal = document.getElementById('profileEditModal');
      document.getElementById('editName').value = State.user.name;
      document.getElementById('editBio').value  = Profile._bio || '';

      // Sincroniza preview de foto com o estado atual
      const currentPhoto = Profile.loadPhoto();
      Profile._applyPhotoToUI(currentPhoto || null);

      // Sincroniza inicial do mini-preview
      const editInits = document.getElementById('editPhotoInitials');
      if (editInits) editInits.textContent = (State.user.name || 'H').charAt(0).toUpperCase();

      modal?.classList.add('profile-edit-modal--visible');
    });

    // Fechar modal
    const closeModal = () => {
      document.getElementById('profileEditModal')?.classList.remove('profile-edit-modal--visible');
    };
    document.getElementById('profileEditClose')?.addEventListener('click', closeModal);
    document.getElementById('profileEditModal')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeModal();
    });

    // Salvar edição
    document.getElementById('profileSaveBtn')?.addEventListener('click', () => {
      const name = document.getElementById('editName')?.value.trim();
      const bio  = document.getElementById('editBio')?.value.trim();
      if (!name) { WK_UI.toast('Digite um nome válido.', ''); return; }
      Profile.saveProfileInfo(name, bio);
      Profile._renderHeader();
      // Atualiza topbar avatar
      const av = document.querySelector('.topbar__avatar span');
      if (av) av.textContent = name.charAt(0).toUpperCase();
      // Atualiza greeting
      const gName = document.getElementById('greetingName');
      if (gName) gName.textContent = name.split(' ')[0];
      closeModal();
      WK_UI.toast('✅ Perfil atualizado!', 'success');
    });

    // Upload de foto — qualquer clique no avatar ou no botão do modal abre o input
    document.getElementById('profilePhotoInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) Profile._handlePhotoChange(file);
      e.target.value = ''; // permite reselecionar o mesmo arquivo
    });

    // Botão "Remover foto" no modal
    document.getElementById('removePhotoBtn')?.addEventListener('click', () => {
      Profile.removePhoto();
    });

    // Compartilhar perfil
    document.getElementById('socialShareBtn')?.addEventListener('click', () => {
      Profile.shareProfile();
    });
  },

  _setEl(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  },
};

