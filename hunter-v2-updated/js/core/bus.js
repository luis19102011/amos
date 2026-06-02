/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/core/bus.js
 *  Event Bus — comunicação desacoplada entre módulos.
 *
 *  COMO USAR:
 *    Bus.on('workout:complete', handler)   → inscrever
 *    Bus.emit('workout:complete', data)    → disparar
 *    Bus.off('workout:complete', handler)  → desinscrever
 *
 *  EVENTOS PADRONIZADOS:
 *    auth:login        → usuário fez login  { uid, profile }
 *    auth:logout       → usuário saiu
 *    screen:change     → tela mudou         { screen }
 *    workout:complete  → treino finalizado  { workout }
 *    xp:gain           → XP ganho           { amount, reason }
 *    profile:update    → perfil atualizado  { profile }
 *
 *  REGRA: Nunca importe módulos entre si diretamente.
 *  Use o Bus para comunicação cross-módulo.
 * ═══════════════════════════════════════════════
 */

'use strict';

const Bus = (() => {
  const _listeners = {};

  return {
    /**
     * Inscreve um handler em um evento.
     * @param {string} event
     * @param {Function} handler
     */
    on(event, handler) {
      if (!_listeners[event]) _listeners[event] = [];
      _listeners[event].push(handler);
    },

    /**
     * Remove um handler de um evento.
     * @param {string} event
     * @param {Function} handler
     */
    off(event, handler) {
      if (!_listeners[event]) return;
      _listeners[event] = _listeners[event].filter(h => h !== handler);
    },

    /**
     * Dispara um evento com dados opcionais.
     * @param {string} event
     * @param {*} data
     */
    emit(event, data) {
      if (!_listeners[event]) return;
      _listeners[event].forEach(handler => {
        try { handler(data); }
        catch (err) { console.error(`[Bus] Erro no handler de "${event}":`, err); }
      });
    },

    /**
     * Inscreve um handler que roda apenas uma vez.
     * @param {string} event
     * @param {Function} handler
     */
    once(event, handler) {
      const wrapper = (data) => {
        handler(data);
        this.off(event, wrapper);
      };
      this.on(event, wrapper);
    },
  };
})();
