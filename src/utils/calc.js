export const todayISO = () => new Date().toISOString().slice(0, 10);

export function activityMultiplier(activity) {
  switch ((activity || "").toLowerCase()) {
    case "sedentary": return 1.2;
    case "light": return 1.375;
    case "moderate": return 1.55;
    case "very": return 1.725;
    default: return 1.2;
  }
}

export function mifflinStJeor({ sex = "M", age = 25, height_cm = 170, weight_kg = 70 }) {
  const s = sex?.toUpperCase() === "F" ? -161 : 5;
  return 10 * weight_kg + 6.25 * height_cm - 5 * age + s;
}

export function goalAdjust(kcal, goal, customDelta = null) {
  if (typeof customDelta === "number" && !Number.isNaN(customDelta)) return kcal + customDelta; // negative = deficit
  const g = (goal || "maintain").toLowerCase();
  if (g === "lose") return kcal - 500;
  if (g === "gain") return kcal + 500;
  return kcal;
}

export function deriveTargets({ sex, age, height_cm, weight_kg, activity, goal, delta_kcal = 0 }) {
  const bmr = mifflinStJeor({ sex, age, height_cm, weight_kg });
  const maint = bmr * activityMultiplier(activity);
  const target = Math.max(1200, Math.round(goalAdjust(maint, goal, delta_kcal)));
  const p = Math.round(1.8 * (weight_kg || 70));
  const f = Math.round(0.9 * (weight_kg || 70));
  const kcalFromP = p * 4;
  const kcalFromF = f * 9;
  const remaining = Math.max(0, target - kcalFromP - kcalFromF);
  const c = Math.round(remaining / 4);
  return { target_kcal: target, p_target: p, c_target: c, f_target: f, maintenance: Math.round(maint) };
}

export function suggestForMacros({ pLeft = 0, cLeft = 0, fLeft = 0 }) {
  const parts = [];
  if (pLeft > 0) parts.push(`+${Math.round(pLeft)}g protein`);
  if (cLeft > 0) parts.push(`+${Math.round(cLeft)}g carbs`);
  if (fLeft > 0) parts.push(`+${Math.round(fLeft)}g fat`);
  return parts.length ? `Suggestions: ${parts.join(" • ")}` : "Nice — targets met 👌";
}
