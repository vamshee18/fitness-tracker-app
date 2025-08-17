// src/store.js
import { create } from "zustand";
import * as SQLite from "expo-sqlite";
import * as Haptics from "expo-haptics";

/* -------------------------- SQLite setup -------------------------- */
const db =
  typeof SQLite.openDatabase === "function"
    ? SQLite.openDatabase("litefit.db")       // Expo SDK 50 and below
    : SQLite.openDatabaseSync("litefit.db");  // Expo SDK 51+

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    if (typeof db.transaction === "function") {
      db.transaction(tx => {
        tx.executeSql(
          sql,
          params,
          (_, res) => resolve(res),
          (_, err) => {
            console.warn("SQL error:", err);
            reject(err);
            return true;
          }
        );
      });
      return;
    }
    (async () => {
      try {
        await db.execAsync?.([{ sql, args: params }], false);
        const rows = (await db.getAllAsync?.(sql, params)) ?? [];
        resolve({
          rows: {
            length: rows.length,
            _array: rows,
            item: i => rows[i] ?? null,
          },
        });
      } catch (e) {
        console.warn("SQL exec error:", e);
        reject(e);
      }
    })();
  });
}

/* --------------------------- Utilities ---------------------------- */
const todayStr = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const activityMult = a =>
  ({ sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725 }[a] || 1.375);

const mifflin = ({ sex, age, height_cm, weight_kg }) =>
  sex === "F"
    ? 10 * weight_kg + 6.25 * height_cm - 5 * age - 161
    : 10 * weight_kg + 6.25 * height_cm - 5 * age + 5;

function deriveTargets({ sex, age, height_cm, weight_kg, activity, delta_kcal = 0 }) {
  const bmr = mifflin({ sex, age, height_cm, weight_kg });
  const maint = bmr * activityMult(activity);
  const target = Math.max(1200, Math.round(maint + (Number(delta_kcal) || 0)));
  const p = Math.round(1.8 * (weight_kg || 70));
  const f = Math.round(0.9 * (weight_kg || 70));
  const c = Math.max(0, Math.round((target - p * 4 - f * 9) / 4));
  return { target_kcal: target, p_target: p, c_target: c, f_target: f, maintenance: Math.round(maint) };
}

/* --------------------------- DB schema ---------------------------- */
async function initDb() {
  await run(`CREATE TABLE IF NOT EXISTS profile(
    id INTEGER PRIMARY KEY NOT NULL,
    sex TEXT, age INTEGER, height_cm REAL, weight_kg REAL, activity TEXT, goal TEXT,
    target_kcal INTEGER, p_target INTEGER, c_target INTEGER, f_target INTEGER
  )`);

  // foods
  await run(`CREATE TABLE IF NOT EXISTS foods_builtin(
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT, kcal REAL, protein_g REAL, carbs_g REAL, fat_g REAL
  )`);
  await run(`CREATE TABLE IF NOT EXISTS foods_custom(
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT, serving_g REAL, kcal REAL, protein_g REAL, carbs_g REAL, fat_g REAL, barcode TEXT
  )`);

  // meals log
  await run(`CREATE TABLE IF NOT EXISTS meals(
    id INTEGER PRIMARY KEY NOT NULL,
    day TEXT, food_source TEXT, food_id INTEGER, grams REAL,
    kcal REAL, p REAL, c REAL, f REAL, name TEXT
  )`);

  // workouts log
  await run(`CREATE TABLE IF NOT EXISTS workouts(
    id INTEGER PRIMARY KEY NOT NULL,
    day TEXT, exercise TEXT, sets_json TEXT
  )`);

  // exercises catalog (builtin + custom)
  await run(`CREATE TABLE IF NOT EXISTS exercises_builtin(
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT, muscle TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS exercises_custom(
    id INTEGER PRIMARY KEY NOT NULL,
    name TEXT, muscle TEXT
  )`);

  // seed foods if empty
  const cntFoods = await run(`SELECT COUNT(*) as n FROM foods_builtin`);
  if ((cntFoods.rows._array?.[0]?.n ?? 0) === 0) {
    const foodSeed = [
      { name: "Boiled Rice", kcal: 130, protein_g: 3, carbs_g: 28, fat_g: 0 },
      { name: "Chicken Breast (cooked)", kcal: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6 },
      { name: "Banana", kcal: 89, protein_g: 1.1, carbs_g: 23, fat_g: 0.3 },
      { name: "Whole Egg (boiled)", kcal: 78, protein_g: 6, carbs_g: 0.6, fat_g: 5.3 },
    ];
    for (const f of foodSeed) {
      await run(
        `INSERT INTO foods_builtin(name,kcal,protein_g,carbs_g,fat_g) VALUES (?,?,?,?,?)`,
        [f.name, f.kcal, f.protein_g, f.carbs_g, f.fat_g]
      );
    }
  }

  // seed exercises if empty
  const cntEx = await run(`SELECT COUNT(*) as n FROM exercises_builtin`);
  if ((cntEx.rows._array?.[0]?.n ?? 0) === 0) {
    const exSeed = [
      { name: "Pushup", muscle: "chest" },
      { name: "Bench Press", muscle: "chest" },
      { name: "Dumbbell Row", muscle: "back" },
      { name: "Lat Pulldown", muscle: "back" },
      { name: "Overhead Press", muscle: "shoulders" },
      { name: "Barbell Squat", muscle: "quads" },
      { name: "Romanian Deadlift", muscle: "hamstrings" },
      { name: "Plank", muscle: "core" },
      { name: "Bicep Curl", muscle: "biceps" },
      { name: "Tricep Pushdown", muscle: "triceps" },
    ];
    for (const e of exSeed) {
      await run(`INSERT INTO exercises_builtin(name,muscle) VALUES (?,?)`, [e.name, e.muscle]);
    }
  }
}
initDb();

/* ---------------------------- Zustand ----------------------------- */
export const useStore = create((set, get) => ({
  /* UI */
  ui: { menuOpen: false },
  setUI: patch => set(s => ({ ui: { ...s.ui, ...patch } })),

  /* Profile */
  profile: null,
  loadProfile: async () => {
    const r = await run(`SELECT * FROM profile LIMIT 1`);
    set({ profile: r.rows.length ? r.rows._array[0] : null });
  },
  saveProfile: async p => {
    const t = deriveTargets(p);
    const payload = { ...p, ...t };
    await run(`DELETE FROM profile`);
    await run(
      `INSERT INTO profile(sex,age,height_cm,weight_kg,activity,goal,target_kcal,p_target,c_target,f_target)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [
        payload.sex,
        payload.age,
        payload.height_cm,
        payload.weight_kg,
        payload.activity,
        payload.goal,
        payload.target_kcal,
        payload.p_target,
        payload.c_target,
        payload.f_target,
      ]
    );
    await get().loadProfile();
  },

  /* Foods */
  async listFoods(q = "") {
    const like = `%${q.trim()}%`;
    const builtin = (
      await run(
        `SELECT id,'builtin' as source,name,kcal,protein_g,carbs_g,fat_g,NULL as serving_g,NULL as barcode
         FROM foods_builtin WHERE name LIKE ? ORDER BY name LIMIT 200`,
        [like]
      )
    ).rows._array;
    const custom = (
      await run(
        `SELECT id,'custom' as source,name,kcal,protein_g,carbs_g,fat_g,serving_g,barcode
         FROM foods_custom WHERE name LIKE ? ORDER BY name LIMIT 200`,
        [like]
      )
    ).rows._array;
    return [...custom, ...builtin];
  },
  async findFoodByBarcode(code) {
    const r = await run(
      `SELECT id,'custom' as source,name,kcal,protein_g,carbs_g,fat_g,serving_g,barcode
       FROM foods_custom WHERE barcode = ? LIMIT 1`,
      [code]
    );
    return r.rows.length ? r.rows._array[0] : null;
  },
  async addCustomFood(food) {
    const { name, serving_g, kcal, protein_g, carbs_g, fat_g, barcode } = food;
    if (food.id) {
      await run(
        `UPDATE foods_custom SET name=?,serving_g=?,kcal=?,protein_g=?,carbs_g=?,fat_g=?,barcode=? WHERE id=?`,
        [name, serving_g, kcal, protein_g, carbs_g, fat_g, barcode, food.id]
      );
      const r = await run(
        `SELECT id,'custom' as source,name,kcal,protein_g,carbs_g,fat_g,serving_g,barcode FROM foods_custom WHERE id=?`,
        [food.id]
      );
      return r.rows._array[0];
    } else {
      await run(
        `INSERT INTO foods_custom(name,serving_g,kcal,protein_g,carbs_g,fat_g,barcode) VALUES (?,?,?,?,?,?,?)`,
        [name, serving_g, kcal, protein_g, carbs_g, fat_g, barcode]
      );
      const r = await run(
        `SELECT id,'custom' as source,name,kcal,protein_g,carbs_g,fat_g,serving_g,barcode
         FROM foods_custom ORDER BY id DESC LIMIT 1`
      );
      return r.rows._array[0];
    }
  },

  /* Meals */
  async addMeal({ day, food, grams }) {
    const factor = grams / (food.serving_g || 100);
    const kcal = Math.round((food.kcal || 0) * factor);
    const p = +((food.protein_g || 0) * factor).toFixed(1);
    const c = +((food.carbs_g || 0) * factor).toFixed(1);
    const f = +((food.fat_g || 0) * factor).toFixed(1);
    await run(
      `INSERT INTO meals(day,food_source,food_id,grams,kcal,p,c,f,name) VALUES (?,?,?,?,?,?,?,?,?)`,
      [day, food.source || "builtin", food.id, grams, kcal, p, c, f, food.name]
    );
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  },
  async listMeals(day) {
    const r = await run(`SELECT * FROM meals WHERE day=? ORDER BY id DESC`, [day]);
    return r.rows._array;
  },
  async deleteMeal(id) {
    await run(`DELETE FROM meals WHERE id=?`, [id]);
  },

  /* Daily totals */
  async dayTotals(day) {
    const r = await run(
      `SELECT SUM(kcal) as kcal, SUM(p) as p, SUM(c) as c, SUM(f) as f FROM meals WHERE day=?`,
      [day]
    );
    return r.rows._array[0] || { kcal: 0, p: 0, c: 0, f: 0 };
  },

  /* Workouts log */
  async saveWorkout({ day, exercise, sets }) {
    await run(`INSERT INTO workouts(day,exercise,sets_json) VALUES (?,?,?)`, [
      day,
      exercise,
      JSON.stringify(sets || []),
    ]);
  },
  async listWorkouts(day) {
    const r = await run(`SELECT * FROM workouts WHERE day=? ORDER BY id DESC`, [day]);
    return r.rows._array.map(x => ({ ...x, sets: JSON.parse(x.sets_json || "[]") }));
  },
  async deleteWorkout(id) {
    await run(`DELETE FROM workouts WHERE id=?`, [id]);
  },

  /* Exercises catalog (for pickers / search) */
  async listExercises(q = "") {
    const like = `%${q.trim()}%`;
    const builtin = (
      await run(
        `SELECT id,'builtin' as source,name,muscle FROM exercises_builtin
         WHERE name LIKE ? OR muscle LIKE ? ORDER BY name LIMIT 200`,
        [like, like]
      )
    ).rows._array;
    const custom = (
      await run(
        `SELECT id,'custom' as source,name,muscle FROM exercises_custom
         WHERE name LIKE ? OR muscle LIKE ? ORDER BY name LIMIT 200`,
        [like, like]
      )
    ).rows._array;
    return [...custom, ...builtin];
  },
  async listAllExercises() {
    const a = (await run(`SELECT id,'builtin' as source,name,muscle FROM exercises_builtin ORDER BY name`)).rows._array;
    const b = (await run(`SELECT id,'custom'  as source,name,muscle FROM exercises_custom  ORDER BY name`)).rows._array;
    return [...b, ...a];
  },
  // ✅ alias to support the misspelling used in some screens
  async listAllExcercises() {
    return await get().listAllExercises();
  },
  async addCustomExercise({ name, muscle }) {
    if (!name?.trim()) return null;
    if (muscle?.trim()) {
      await run(`INSERT INTO exercises_custom(name,muscle) VALUES (?,?)`, [name.trim(), muscle.trim()]);
    } else {
      await run(`INSERT INTO exercises_custom(name,muscle) VALUES (?,?)`, [name.trim(), "other"]);
    }
    const r = await run(
      `SELECT id,'custom' as source,name,muscle FROM exercises_custom ORDER BY id DESC LIMIT 1`
    );
    return r.rows._array[0];
  },
  async deleteCustomExercise(id) {
    await run(`DELETE FROM exercises_custom WHERE id=?`, [id]);
  },

  /* ---------- Compatibility aliases so older code keeps working ---------- */
  async getDayTotals(day) {
    return await get().dayTotals(day);
  },
  async getTodayTotals() {
    return await get().dayTotals(todayStr());
  },
  async getTodayMeals() {
    return await get().listMeals(todayStr());
  },
  async getTodayWorkouts() {
    return await get().listWorkouts(todayStr());
  },
}));

// Support both import styles
export default useStore;
