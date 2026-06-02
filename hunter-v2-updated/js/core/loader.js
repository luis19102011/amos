/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/core/loader.js
 *  Carregamento lazy de módulos sob demanda.
 *
 *  USO:
 *    await LazyLoader.load('workout')
 *    await LazyLoader.load('social')
 *    await LazyLoader.load('firebase-full')
 *
 *  COMO ADICIONAR NOVO GRUPO:
 *  Adicione uma entrada em GROUPS com o array de scripts.
 * ═══════════════════════════════════════════════
 */

'use strict';

const LazyLoader = (() => {
  // Grupos de scripts e seus arquivos
  const GROUPS = {
    'firebase-full': [
      'js/firebase/firestore.js',
      'js/firebase/sync.js',
    ],
    'workout': [
      'js/workout/workout-ui.js',
      'js/workout/prs.js',
      'js/workout/workout-history.js',
      'js/workout/workout-engine.js',
    ],
    'social': [
      'js/social/feed.js',
      'js/social/followers.js',
      'js/social/likes.js',
      'js/social/comments.js',
      'js/social/notifications.js',
    ],
    'nutrition': [
      'js/nutrition/foods.js',
      'js/nutrition/nutri-ai.js',
    ],
  };

  // Rastreia quais grupos já foram carregados
  const _loaded  = new Set();
  // Rastreia promessas em andamento para evitar carregamento duplo
  const _pending = new Map();

  /**
   * Injeta um <script> dinamicamente e retorna Promise.
   * Resolve quando o script executa, rejeita em erro.
   */
  function _injectScript(src) {
    return new Promise((resolve, reject) => {
      // Evita injetar o mesmo arquivo duas vezes
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.onload  = () => resolve();
      s.onerror = () => reject(new Error(`[LazyLoader] Falha ao carregar: ${src}`));
      document.head.appendChild(s);
    });
  }

  /**
   * Carrega um grupo de scripts em sequência.
   * A sequência garante que dependências sejam respeitadas.
   * Idempotente — chamar duas vezes não carrega duas vezes.
   *
   * @param {string} groupName — chave em GROUPS
   * @returns {Promise<void>}
   */
  async function load(groupName) {
    // Já carregado — retorna imediatamente
    if (_loaded.has(groupName)) return;

    // Carregamento em andamento — aguarda o mesmo Promise
    if (_pending.has(groupName)) return _pending.get(groupName);

    const scripts = GROUPS[groupName];
    if (!scripts) {
      console.warn(`[LazyLoader] Grupo desconhecido: "${groupName}"`);
      return;
    }

    console.log(`[LazyLoader] Carregando grupo: ${groupName} (${scripts.length} scripts)`);

    const promise = (async () => {
      try {
        for (const src of scripts) {
          await _injectScript(src);
        }
        _loaded.add(groupName);
        _pending.delete(groupName);
        console.log(`[LazyLoader] ✓ ${groupName} pronto`);
      } catch (err) {
        _pending.delete(groupName);
        console.error(`[LazyLoader] ✗ Erro em ${groupName}:`, err);
        throw err;
      }
    })();

    _pending.set(groupName, promise);
    return promise;
  }

  /**
   * Pré-carrega grupos em background sem bloquear.
   * Útil para antecipar o que o usuário vai usar em seguida.
   *
   * @param {...string} groupNames
   */
  function prefetch(...groupNames) {
    // requestIdleCallback para não competir com o thread principal
    const schedule = window.requestIdleCallback || (fn => setTimeout(fn, 200));
    schedule(() => {
      groupNames.forEach(g => load(g).catch(() => {}));
    });
  }

  /** Verifica se um grupo já foi carregado */
  function isLoaded(groupName) {
    return _loaded.has(groupName);
  }

  return { load, prefetch, isLoaded };
})();
