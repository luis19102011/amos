/**
 * ═══════════════════════════════════════════════════════════════
 *  HUNTER V2 — js/firebase/firestore.js
 *  Operações do banco de dados Firestore.
 *
 *  DEPENDE DE: js/firebase/config.js  (Firebase singleton — `Firebase.db`)
 *
 *  CARREGAMENTO: lazy, pós-login (via LazyLoader no app.js).
 *  Nunca carregado antes de onAuthStateChanged confirmar usuário.
 *
 *  ESTRUTURA FIRESTORE:
 *  users/{uid}                         → perfil do usuário
 *  posts/{postId}                      → posts do feed
 *  posts/{postId}/comments/{commentId} → comentários
 *  likes/{uid_postId}                  → curtidas
 *  follows/{followerUid_followedUid}   → relações de follow
 *  notifications/{uid}/items/{id}      → notificações
 * ═══════════════════════════════════════════════════════════════
 */

'use strict';

const FB_Firestore = {

  /* ─── USUÁRIOS ──────────────────────────────────────── */

  async createUserProfile(fbUser, name) {
    const { doc, setDoc, serverTimestamp } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    const profile = {
      uid:             fbUser.uid,
      name:            name || fbUser.displayName || 'Hunter',
      email:           fbUser.email,
      photoURL:        fbUser.photoURL || null,
      bio:             '',
      xp:              0,
      level:           1,
      rank:            'E',
      streak:          0,
      bestStreak:      0,
      totalWorkouts:   0,
      followersCount:  0,
      followingCount:  0,
      createdAt:       serverTimestamp(),
      updatedAt:       serverTimestamp(),
    };

    await setDoc(doc(Firebase.db, 'users', fbUser.uid), profile, { merge: false });
    return profile;
  },

  async getUserProfile(uid) {
    const { doc, getDoc } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
    const snap = await getDoc(doc(Firebase.db, 'users', uid));
    return snap.exists() ? { ...snap.data(), uid } : null;
  },

  async updateUserProfile(uid, fields) {
    const { doc, updateDoc, serverTimestamp } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
    await updateDoc(doc(Firebase.db, 'users', uid), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
  },

  /* ─── POSTS ─────────────────────────────────────────── */

  async createPost({ uid, name, photoURL, title, desc, emoji, workoutData = null }) {
    const { collection, addDoc, serverTimestamp } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    const post = {
      authorUid:     uid,
      authorName:    name,
      authorPhoto:   photoURL || null,
      title:         title || 'Treino',
      desc:          desc  || '',
      emoji:         emoji || '💪',
      workout:       workoutData,
      likesCount:    0,
      commentsCount: 0,
      createdAt:     serverTimestamp(),
    };

    const ref = await addDoc(collection(Firebase.db, 'posts'), post);
    return { id: ref.id, ...post };
  },

  async getFeedPosts(limitCount = 20, strategy = 'global') {
    const { collection, query, orderBy, limit, where, getDocs } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    if (strategy === 'following') {
      const followingIds = [...FB_Session._followSet];
      if (followingIds.length === 0) return [];

      const chunks = [];
      for (let i = 0; i < followingIds.length; i += 30) {
        chunks.push(followingIds.slice(i, i + 30));
      }

      const results = await Promise.all(chunks.map(async chunk => {
        const q = query(
          collection(Firebase.db, 'posts'),
          where('authorUid', 'in', chunk),
          orderBy('createdAt', 'desc'),
          limit(limitCount)
        );
        const snap = await getDocs(q);
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
      }));

      return results.flat()
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        .slice(0, limitCount);
    }

    // Global feed
    const q = query(
      collection(Firebase.db, 'posts'),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async getUserPosts(uid, limitCount = 20) {
    const { collection, query, where, orderBy, limit, getDocs } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    const q = query(
      collection(Firebase.db, 'posts'),
      where('authorUid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  /* ─── CURTIDAS ──────────────────────────────────────── */

  async toggleLike(postId, uid) {
    const { doc, setDoc, deleteDoc, updateDoc, increment, serverTimestamp } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    const liked   = FB_Session.hasLiked(postId);
    const likeKey = `${uid}_${postId}`;
    const likeRef = doc(Firebase.db, 'likes', likeKey);
    const postRef = doc(Firebase.db, 'posts', postId);

    if (liked) {
      FB_Session.removeLike(postId);
      await Promise.all([
        deleteDoc(likeRef),
        updateDoc(postRef, { likesCount: increment(-1) }),
      ]);
    } else {
      FB_Session.addLike(postId);
      await Promise.all([
        setDoc(likeRef, { uid, postId, createdAt: serverTimestamp() }),
        updateDoc(postRef, { likesCount: increment(1) }),
      ]);
    }

    return !liked;
  },

  async loadUserLikes(uid) {
    const { collection, query, where, getDocs, limit } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    const q = query(
      collection(Firebase.db, 'likes'),
      where('uid', '==', uid),
      limit(500)
    );
    const snap = await getDocs(q);
    snap.forEach(d => FB_Session.addLike(d.data().postId));
  },

  /* ─── COMENTÁRIOS ───────────────────────────────────── */

  async addComment(postId, { uid, name, text }) {
    const { collection, addDoc, updateDoc, increment, doc, serverTimestamp } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    const comment = {
      authorUid:  uid,
      authorName: name,
      text:       text.trim(),
      createdAt:  serverTimestamp(),
    };

    const ref = await addDoc(
      collection(Firebase.db, 'posts', postId, 'comments'),
      comment
    );

    await updateDoc(doc(Firebase.db, 'posts', postId), {
      commentsCount: increment(1),
    });

    return { id: ref.id, ...comment };
  },

  async getComments(postId, limitCount = 20) {
    const { collection, query, orderBy, limit, getDocs } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    const q = query(
      collection(Firebase.db, 'posts', postId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  /* ─── FOLLOW (delega para social/followers.js) ───────── */

  async toggleFollow(currentUid, targetUid) {
    if (typeof FS_Follow !== 'undefined') {
      return await FS_Follow.toggle(currentUid, targetUid);
    }
  },
};
