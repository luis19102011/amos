/**
 * ═══════════════════════════════════════════════
 *  HUNTER V2 — js/nutrition/foods.js
 *  Banco de dados de alimentos e macros.
 *
 *  COMO ADICIONAR ALIMENTOS:
 *  Adicione ao array _data:
 *  { id, name, calories, protein, carbs, fat, serving }
 *
 *  COMO USAR:
 *  FoodsDB.search('frango')  → filtra alimentos
 *  FoodsDB.getById('f001')   → busca por ID
 *  FoodsDB.getAll()          → todos os alimentos
 * ═══════════════════════════════════════════════
 */

'use strict';

const FoodsDB = (() => {
  const _data = [
    // ── PROTEÍNAS ────────────────────────────────────────
    { id:'f001', name:'Frango grelhado',       calories:165, protein:31,  carbs:0,   fat:3.6,  serving:'100g' },
    { id:'f002', name:'Carne moída (patinho)', calories:219, protein:26,  carbs:0,   fat:12,   serving:'100g' },
    { id:'f003', name:'Atum em água',          calories:116, protein:26,  carbs:0,   fat:1,    serving:'100g' },
    { id:'f004', name:'Ovo inteiro',           calories:155, protein:13,  carbs:1.1, fat:11,   serving:'100g' },
    { id:'f005', name:'Clara de ovo',          calories:52,  protein:11,  carbs:0.7, fat:0.2,  serving:'100g' },
    { id:'f006', name:'Whey protein',          calories:120, protein:24,  carbs:3,   fat:2,    serving:'30g'  },
    { id:'f007', name:'Tilápia grelhada',      calories:128, protein:26,  carbs:0,   fat:2.7,  serving:'100g' },
    { id:'f008', name:'Patinho cozido',        calories:215, protein:30,  carbs:0,   fat:10,   serving:'100g' },
    { id:'f009', name:'Sardinha em óleo',      calories:208, protein:25,  carbs:0,   fat:11,   serving:'100g' },
    { id:'f010', name:'Peito de peru',         calories:135, protein:29,  carbs:0,   fat:2,    serving:'100g' },

    // ── CARBOIDRATOS ──────────────────────────────────────
    { id:'f020', name:'Arroz branco cozido',   calories:130, protein:2.7, carbs:28,  fat:0.3,  serving:'100g' },
    { id:'f021', name:'Arroz integral cozido', calories:112, protein:2.6, carbs:23,  fat:0.9,  serving:'100g' },
    { id:'f022', name:'Batata doce cozida',    calories:86,  protein:1.6, carbs:20,  fat:0.1,  serving:'100g' },
    { id:'f023', name:'Macarrão cozido',       calories:158, protein:5.8, carbs:31,  fat:0.9,  serving:'100g' },
    { id:'f024', name:'Aveia em flocos',       calories:389, protein:17,  carbs:66,  fat:7,    serving:'100g' },
    { id:'f025', name:'Pão integral',          calories:247, protein:13,  carbs:41,  fat:4.2,  serving:'100g' },
    { id:'f026', name:'Mandioca cozida',       calories:125, protein:1,   carbs:30,  fat:0.2,  serving:'100g' },
    { id:'f027', name:'Feijão preto cozido',   calories:132, protein:8.9, carbs:23,  fat:0.5,  serving:'100g' },
    { id:'f028', name:'Lentilha cozida',       calories:116, protein:9,   carbs:20,  fat:0.4,  serving:'100g' },
    { id:'f029', name:'Quinoa cozida',         calories:120, protein:4.4, carbs:22,  fat:1.9,  serving:'100g' },

    // ── GORDURAS BOAS ─────────────────────────────────────
    { id:'f040', name:'Azeite de oliva',       calories:884, protein:0,   carbs:0,   fat:100,  serving:'100ml'},
    { id:'f041', name:'Abacate',               calories:160, protein:2,   carbs:9,   fat:15,   serving:'100g' },
    { id:'f042', name:'Amendoim torrado',      calories:567, protein:26,  carbs:16,  fat:49,   serving:'100g' },
    { id:'f043', name:'Pasta de amendoim',     calories:588, protein:25,  carbs:20,  fat:50,   serving:'100g' },
    { id:'f044', name:'Castanha de caju',      calories:553, protein:18,  carbs:30,  fat:44,   serving:'100g' },
    { id:'f045', name:'Amêndoas',              calories:579, protein:21,  carbs:22,  fat:50,   serving:'100g' },

    // ── LATICÍNIOS ────────────────────────────────────────
    { id:'f050', name:'Iogurte grego (0%)',    calories:59,  protein:10,  carbs:3.6, fat:0.4,  serving:'100g' },
    { id:'f051', name:'Cottage (light)',       calories:72,  protein:12,  carbs:3,   fat:1,    serving:'100g' },
    { id:'f052', name:'Leite desnatado',       calories:35,  protein:3.4, carbs:5,   fat:0.1,  serving:'100ml'},
    { id:'f053', name:'Queijo minas frescal',  calories:264, protein:17,  carbs:3,   fat:21,   serving:'100g' },

    // ── VEGETAIS ──────────────────────────────────────────
    { id:'f060', name:'Brócolis cozido',       calories:35,  protein:2.4, carbs:7,   fat:0.4,  serving:'100g' },
    { id:'f061', name:'Espinafre cru',         calories:23,  protein:2.9, carbs:3.6, fat:0.4,  serving:'100g' },
    { id:'f062', name:'Alface',                calories:15,  protein:1.4, carbs:2.9, fat:0.2,  serving:'100g' },
    { id:'f063', name:'Tomate',                calories:18,  protein:0.9, carbs:3.9, fat:0.2,  serving:'100g' },

    // ── FRUTAS ────────────────────────────────────────────
    { id:'f070', name:'Banana',                calories:89,  protein:1.1, carbs:23,  fat:0.3,  serving:'100g' },
    { id:'f071', name:'Maçã',                  calories:52,  protein:0.3, carbs:14,  fat:0.2,  serving:'100g' },
    { id:'f072', name:'Laranja',               calories:47,  protein:0.9, carbs:12,  fat:0.1,  serving:'100g' },
    { id:'f073', name:'Morango',               calories:32,  protein:0.7, carbs:7.7, fat:0.3,  serving:'100g' },
  ];

  return {
    search(query) {
      const q = query.toLowerCase().trim();
      if (!q) return _data.slice(0, 20); // Retorna os 20 primeiros se vazio
      return _data.filter(f => f.name.toLowerCase().includes(q));
    },

    getById(id) {
      return _data.find(f => f.id === id) || null;
    },

    getAll() {
      return _data;
    },

    /** Calcula macros para uma quantidade específica */
    getMacrosFor(foodId, grams) {
      const food = this.getById(foodId);
      if (!food) return null;
      const ratio = grams / 100;
      return {
        calories: Math.round(food.calories * ratio),
        protein:  Math.round(food.protein  * ratio * 10) / 10,
        carbs:    Math.round(food.carbs    * ratio * 10) / 10,
        fat:      Math.round(food.fat      * ratio * 10) / 10,
      };
    },
  };
})();
