/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/nutrition/nutri-ai.js
 *  Módulo de IA nutricional + cálculo de macros.
 *
 *  COMO USAR:
 *    NutriAI.setGoals({ calories, protein, carbs, fat })
 *    NutriAI.addFood(foodId, grams)
 *    NutriAI.getDaySummary()   → { consumed, goals, progress }
 *    NutriAI.reset()           → zera o dia
 *    NutriAI.getRecommendation() → texto com dica do dia
 *
 *  PERSISTÊNCIA:
 *  Usa Storage para manter dados entre sessões.
 *  Reseta automaticamente a cada novo dia.
 * ═══════════════════════════════════════════════
 */

'use strict';

const NutriAI = (() => {
  const STORAGE_KEY = 'hv2_nutri_day';
  const GOALS_KEY   = 'hv2_nutri_goals';

  // ── Estado padrão ──────────────────────────────────────
  const DEFAULT_GOALS = { calories: 2500, protein: 180, carbs: 250, fat: 70 };

  function _todayKey() {
    return new Date().toISOString().slice(0, 10); // 'YYYY-MM-DD'
  }

  function _loadDay() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { date: _todayKey(), foods: [] };
      const data = JSON.parse(raw);
      // Reseta se é um novo dia
      if (data.date !== _todayKey()) return { date: _todayKey(), foods: [] };
      return data;
    } catch { return { date: _todayKey(), foods: [] }; }
  }

  function _saveDay(day) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(day));
  }

  function _loadGoals() {
    try {
      const raw = localStorage.getItem(GOALS_KEY);
      return raw ? { ...DEFAULT_GOALS, ...JSON.parse(raw) } : { ...DEFAULT_GOALS };
    } catch { return { ...DEFAULT_GOALS }; }
  }

  function _sumMacros(foods) {
    return foods.reduce((acc, item) => {
      const macros = FoodsDB.getMacrosFor(item.foodId, item.grams);
      if (!macros) return acc;
      acc.calories += macros.calories;
      acc.protein  += macros.protein;
      acc.carbs    += macros.carbs;
      acc.fat      += macros.fat;
      return acc;
    }, { calories: 0, protein: 0, carbs: 0, fat: 0 });
  }

  // ── API pública ────────────────────────────────────────
  return {
    /** Define metas nutricionais do usuário */
    setGoals(goals) {
      const merged = { ...DEFAULT_GOALS, ...goals };
      localStorage.setItem(GOALS_KEY, JSON.stringify(merged));
    },

    /** Retorna metas atuais */
    getGoals() {
      return _loadGoals();
    },

    /** Calcula metas com base em peso, altura, objetivo */
    calculateGoals({ weightKg, heightCm, age, sex = 'M', goal = 'maintain' }) {
      // Fórmula Mifflin-St Jeor
      const bmr = sex === 'M'
        ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
        : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
      const tdee = Math.round(bmr * 1.55); // Moderadamente ativo

      const adjustments = { cut: -400, maintain: 0, bulk: +300 };
      const calories = tdee + (adjustments[goal] || 0);
      const protein  = Math.round(weightKg * 2.2); // 2.2g/kg
      const fat      = Math.round(calories * 0.25 / 9);
      const carbs    = Math.round((calories - protein * 4 - fat * 9) / 4);

      return { calories, protein, carbs, fat };
    },

    /** Adiciona alimento ao dia */
    addFood(foodId, grams) {
      const food = FoodsDB.getById(foodId);
      if (!food) { console.warn('[NutriAI] Alimento não encontrado:', foodId); return; }
      const day = _loadDay();
      day.foods.push({ foodId, grams, addedAt: Date.now() });
      _saveDay(day);
      if (typeof Bus !== 'undefined') Bus.emit('nutri:update', this.getDaySummary());
    },

    /** Remove alimento pelo índice */
    removeFood(index) {
      const day = _loadDay();
      day.foods.splice(index, 1);
      _saveDay(day);
      if (typeof Bus !== 'undefined') Bus.emit('nutri:update', this.getDaySummary());
    },

    /** Retorna resumo do dia */
    getDaySummary() {
      const day   = _loadDay();
      const goals = _loadGoals();
      const consumed = _sumMacros(day.foods);
      const progress = {
        calories: Math.min(100, Math.round(consumed.calories / goals.calories * 100)),
        protein:  Math.min(100, Math.round(consumed.protein  / goals.protein  * 100)),
        carbs:    Math.min(100, Math.round(consumed.carbs    / goals.carbs    * 100)),
        fat:      Math.min(100, Math.round(consumed.fat      / goals.fat      * 100)),
      };
      return { consumed, goals, progress, foods: day.foods };
    },

    /** Zera o dia atual */
    reset() {
      _saveDay({ date: _todayKey(), foods: [] });
      if (typeof Bus !== 'undefined') Bus.emit('nutri:update', this.getDaySummary());
    },

    /** Retorna uma dica nutricional baseada no progresso do dia */
    getRecommendation() {
      const { consumed, goals } = this.getDaySummary();
      const proteinPct = consumed.protein / goals.protein;

      if (proteinPct < 0.5) return '💪 Você ainda precisa de mais proteína hoje. Adicione frango, ovo ou whey.';
      if (proteinPct >= 1)  return '✅ Meta de proteína batida! Foco nos carboidratos para energia no treino.';
      if (consumed.calories > goals.calories) return '⚠️ Calorias acima da meta. Prefira alimentos mais leves na próxima refeição.';
      return '🎯 Você está no caminho certo! Continue assim.';
    },
  };
})();
