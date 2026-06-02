/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/workout/workout-history.js
 *  Resumo pós-treino e histórico de sessões.
 *
 *  Contém: WK_Summary
 * ═══════════════════════════════════════════════
 */

'use strict';

const WK_Summary = {
  show(record) {
    WK_UI.showView('summary');
    document.getElementById('wksDuration').textContent = WK_Timer.formatDuration(record.duration);
    document.getElementById('wksVolume').textContent   = `${record.volume} kg`;
    document.getElementById('wksSeries').textContent   = record.totalSeries;
    document.getElementById('wksXP').textContent       = `+${record.xpEarned} XP`;

    const prSection = document.getElementById('wksPrSection');
    if (prSection) prSection.style.display = 'none';

    const summaryList = document.getElementById('wksSummaryList');
    if (summaryList) {
      const exerciseHTML = record.exercises.map(ex => {
        const setsLines = ex.sets.map((s, i) => `${s.weight ? s.weight+'kg' : 'PC'} × ${s.reps || '?'}`).join(' · ');
        return `<div class="wks-ex-summary">
          <div style="flex:1;min-width:0">
            <span class="wks-ex-summary__name">${ex.name}</span>
            <span class="wks-ex-summary__sets">${setsLines}</span>
          </div>
          <span class="wks-ex-summary__sets" style="flex-shrink:0;color:var(--accent-bright);font-weight:700">${ex.sets.length}×</span>
        </div>`;
      }).join('');
      summaryList.innerHTML = `<span class="wks-section-label">Exercícios</span>${exerciseHTML}`;
    }

    Actions.addXP(record.xpEarned);
    UI.renderWeekGrid();
    UI.renderHomeHistory();

    // ── FIREBASE: Salva progresso e sugere publicar post ──
    if (typeof FB_Sync !== 'undefined') {
      FB_Sync.saveProgress();
    }
    // Abre modal de post pós-treino (com dados do treino pré-preenchidos)
    setTimeout(() => {
      if (typeof PostModal !== 'undefined' && Firebase?.auth?.currentUser) {
        PostModal.open({
          name:        record.name,
          duration:    record.duration,
          volume:      record.volume,
          totalSeries: record.totalSeries,
          exercises:   record.exercises,
        });
      }
    }, 800);
  },
};

/* WK_TEMPLATES está declarado em js/workout/workout-engine.js */

