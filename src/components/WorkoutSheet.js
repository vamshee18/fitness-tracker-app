import React, { useEffect, useMemo, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, TextInput, ScrollView, Pressable } from "react-native";
import useStore, { exercisesSeed } from "../store";
import * as Haptics from "expo-haptics";
import Keypad from "./Keypad";

const Counter = ({ title, value, onInc, onDec }) => (
  <View style={styles.counterRow}>
    <Text style={styles.counterLabel}>{title}</Text>
    <View style={styles.counterBox}>
      <TouchableOpacity style={styles.counterBtn} onPress={onDec}><Text style={styles.counterBtnText}>−</Text></TouchableOpacity>
      <View style={styles.counterValueWrap}><Text style={styles.counterValue}>{value}</Text></View>
      <TouchableOpacity style={styles.counterBtn} onPress={onInc}><Text style={styles.counterBtnText}>＋</Text></TouchableOpacity>
    </View>
  </View>
);

export default function WorkoutSheet({ onClose }) {
  const startWorkout = useStore(s => s.startWorkout);
  const addWorkoutSet = useStore(s => s.addWorkoutSet);
  const getWorkoutSets = useStore(s => s.getWorkoutSets);
  const deleteWorkoutSet = useStore(s => s.deleteWorkoutSet);
  const updateWorkoutSet = useStore(s => s.updateWorkoutSet);
  const listAllExercises = useStore(s => s.listAllExercises);

  const [workoutId, setWorkoutId] = useState(null);

  const [q, setQ] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [exercise, setExercise] = useState("");
  const [options, setOptions] = useState(exercisesSeed);

  const [weight, setWeight] = useState(0);
  const [repsBuf, setRepsBuf] = useState("");
  const [editingSetId, setEditingSetId] = useState(null);
  const [sets, setSets] = useState([]);

  useEffect(() => { setOptions(listAllExercises(q)); }, [q]);

  const refreshSets = async (id) => { if (id) setSets(await getWorkoutSets(id)); };

  const onStart = async () => {
    if (workoutId) return;
    const id = await startWorkout("exercise-level");
    setWorkoutId(id);
    await refreshSets(id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const exerciseSets = useMemo(() => (exercise ? sets.filter(s => s.exercise === exercise) : []), [sets, exercise]);
  const nextSetIndex = exercise ? exerciseSets.length + 1 : 0;

  const addCurrentSet = async () => {
    if (!workoutId || !exercise) return;
    const reps = parseInt(repsBuf, 10);
    if (!(reps > 0)) return;
    await addWorkoutSet(workoutId, { exercise, reps, weight: parseFloat(String(weight) || "0") });
    await refreshSets(workoutId);
    setRepsBuf("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const beginEditSet = (s) => { setEditingSetId(s.id); setRepsBuf(String(s.reps)); setWeight(s.weight || 0); };
  const saveEditSet = async () => {
    if (!editingSetId) return;
    const reps = parseInt(repsBuf, 10);
    await updateWorkoutSet(editingSetId, { reps, weight }, workoutId);
    await refreshSets(workoutId);
    setEditingSetId(null); setRepsBuf("");
  };

  const clearExerciseSets = async () => {
    if (!workoutId || !exerciseSets.length) return;
    for (const s of exerciseSets) await deleteWorkoutSet(s.id, workoutId);
    await refreshSets(workoutId);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled" scrollEnabled={!dropdownOpen}>
        <Text style={styles.title}>Log Workout</Text>
        <TouchableOpacity style={styles.btn} onPress={onStart}>
          <Text style={styles.btnText}>{workoutId ? "Workout Started ✓" : "Start Workout"}</Text>
        </TouchableOpacity>

        <Text style={styles.label}>Exercise</Text>
        <Pressable onPress={() => setDropdownOpen(v => !v)} style={styles.dropdown}>
          <Text style={styles.dropdownText}>{exercise || "Select exercise…"}</Text>
        </Pressable>
        {dropdownOpen && (
          <View style={styles.dropdownPanel}>
            <TextInput value={q} onChangeText={setQ} placeholder="Search…" placeholderTextColor="#79919a" style={styles.search} autoFocus />
            <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled keyboardShouldPersistTaps="always">
              {options.map(o => (
                <TouchableOpacity key={o.name} style={styles.option} onPress={() => { setExercise(o.name); setDropdownOpen(false); }}>
                  <Text style={styles.rowText}>{o.name}</Text>
                  <Text style={styles.rowDim}>{o.primary_muscle}</Text>
                </TouchableOpacity>
              ))}
              {options.length === 0 && <Text style={styles.dim}>No matches</Text>}
            </ScrollView>
          </View>
        )}

        <View style={{ marginTop: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={styles.derivedSetText}>
            {exercise ? `Next set: ${nextSetIndex}` : "Select an exercise to start"}
          </Text>
          {exerciseSets.length > 0 && (
            <TouchableOpacity onPress={clearExerciseSets}>
              <Text style={styles.clearText}>Clear sets for this exercise</Text>
            </TouchableOpacity>
          )}
        </View>

        <Counter title="Weight (kg)" value={weight} onInc={() => setWeight(w => w + 1)} onDec={() => setWeight(w => Math.max(0,w-1))} />

        {exercise ? (
          <>
            <Text style={styles.subTitle}>{editingSetId ? "Edit Set" : `Set ${nextSetIndex}`} — Reps</Text>
            <View style={styles.repsDisplay}><Text style={styles.repsText}>{repsBuf || "0"}</Text></View>
            <Keypad buffer={repsBuf} setBuffer={setRepsBuf} />
            <TouchableOpacity
              style={[styles.btn, (!workoutId || !(parseInt(repsBuf,10) > 0)) && { opacity: 0.5 }]}
              disabled={!workoutId || !(parseInt(repsBuf,10) > 0)}
              onPress={editingSetId ? saveEditSet : addCurrentSet}
            >
              <Text style={styles.btnText}>{editingSetId ? "Save Set" : "Add Set"}</Text>
            </TouchableOpacity>
          </>
        ) : null}

        {workoutId && sets.length > 0 && (
          <>
            <Text style={styles.subTitle}>Logged sets</Text>
            {sets.map(s => (
              <TouchableOpacity key={s.id} style={styles.setRow} onPress={() => beginEditSet(s)} onLongPress={async () => setSets(await deleteWorkoutSet(s.id, workoutId))}>
                <Text style={styles.rowText}>{s.exercise}</Text>
                <Text style={styles.rowDim}>{s.reps} reps @ {s.weight} kg  •  (tap to edit • long-press to delete)</Text>
              </TouchableOpacity>
            ))}
          </>
        )}

        <TouchableOpacity style={styles.cancel} onPress={onClose}><Text style={styles.cancelText}>Done</Text></TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0c0f10", padding: 16 },
  title: { color: "white", fontSize: 22, fontWeight: "700", marginBottom: 8 },
  label: { color: "#7e96a0", marginTop: 12, marginBottom: 6 },
  btn: { backgroundColor: "#20c7b6", paddingVertical: 14, borderRadius: 12, alignItems: "center", marginTop: 10 },
  btnText: { color: "#001316", fontSize: 16, fontWeight: "700" },
  cancel: { alignItems: "center", marginTop: 18, marginBottom: 10 },
  cancelText: { color: "#9bb2bb" },
  dropdown: { backgroundColor: "#0f1417", borderColor: "#1f2c32", borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12 },
  dropdownText: { color: "white" },
  dropdownPanel: { backgroundColor: "#0f1417", borderColor: "#1f2c32", borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 6 },
  search: { backgroundColor: "#10161a", color: "white", borderColor: "#1f2c32", borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8 },
  option: { paddingVertical: 10, borderBottomColor: "#152025", borderBottomWidth: 1 },
  counterRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  counterLabel: { color: "#cfe6ee", fontWeight: "700" },
  counterBox: { flexDirection: "row", alignItems: "center", backgroundColor: "#0f1417", borderColor: "#1f2c32", borderWidth: 1, borderRadius: 12 },
  counterBtn: { paddingHorizontal: 14, paddingVertical: 8 },
  counterBtnText: { color: "white", fontSize: 20, fontWeight: "800" },
  counterValueWrap: { paddingHorizontal: 18, paddingVertical: 8, borderLeftColor: "#1f2c32", borderRightColor: "#1f2c32", borderLeftWidth: 1, borderRightWidth: 1 },
  counterValue: { color: "white", fontSize: 18, fontWeight: "700" },
  subTitle: { color: "#cfe6ee", fontSize: 16, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  derivedSetText: { color: "#cfe6ee", fontWeight: "700" },
  repsDisplay: { backgroundColor: "#0b1114", borderColor: "#294047", borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 8 },
  repsText: { color: "white", fontSize: 28, fontWeight: "700", textAlign: "center" },
  rowText: { color: "white", fontSize: 16, fontWeight: "600" },
  rowDim: { color: "#90a5ae", fontSize: 12 },
  setRow: { paddingVertical: 10, borderBottomColor: "#152025", borderBottomWidth: 1 },
  dim: { color: "#7e96a0" },
  clearText: { color: "#ffb3b3", textDecorationLine: "underline" }
});
