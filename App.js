// App.js — LiteFit complete: profile, foods (custom + barcode), workouts
import React, { useEffect, useState } from "react";
import {
  SafeAreaView, View, Text, TouchableOpacity, StatusBar, Platform,
  StyleSheet, FlatList, Modal
} from "react-native";
import * as Haptics from "expo-haptics";

import { ensureDb, hasSyncApi } from "./src/db";
import { useStore } from "./src/store";
import { todayISO, suggestForMacros } from "./src/utils/calc";
import FoodSheet from "./src/components/FoodSheet";
import WorkoutSheet from "./src/components/WorkoutSheet";
import SideMenu from "./src/components/SideMenu";
import ProfileSetup from "./src/components/ProfileSetup";

function Bar({ label, value, target }) {
  const pct = Math.min(1, target ? value / target : 0);
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel}>{label}</Text>
      <View style={styles.barOuter}><View style={[styles.barInner, { width: `${pct * 100}%` }]} /></View>
      <Text style={styles.barValue}>{Math.round(value)}g</Text>
    </View>
  );
}
function Chip({ text, onPress, onLongPress }) {
  return (
    <TouchableOpacity style={styles.chip} onPress={onPress} onLongPress={onLongPress}>
      <Text style={styles.chipText}>{text}</Text>
    </TouchableOpacity>
  );
}
function PrimaryButton({ label, onPress }) {
  return (
    <TouchableOpacity style={styles.btn} onPress={onPress}>
      <Text style={styles.btnText}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function App() {
  if (!hasSyncApi()) {
    return (
      <SafeAreaView style={{ flex:1, backgroundColor:"#0c0f10", alignItems:"center", justifyContent:"center", padding:24 }}>
        <StatusBar barStyle="light-content" />
        <Text style={{ color:"white", fontSize:18, textAlign:"center", marginBottom:10 }}>
          LiteFit needs the latest Expo Go with SQLite sync API.
        </Text>
        <Text style={{ color:"#9ab1ba", textAlign:"center" }}>
          Update Expo Go, then run:
          {"\n"}npx expo install expo-sqlite
          {"\n"}npx expo start -c
        </Text>
      </SafeAreaView>
    );
  }

  const {
    profile, loadProfile, showSetupIfNeeded,
    ui, setUI,
    initTargetsIfNeeded, getDayTotals, dayTargets,
    getTodayMeals, deleteMealLog, updateMealQty,
    addWater, addWeightLog, weight,
  } = useStore();

  useEffect(() => {
    (async () => {
      await ensureDb();
      await loadProfile();
      await showSetupIfNeeded();
      await initTargetsIfNeeded();
    })();
  }, []);

  const totals = getDayTotals(todayISO());
  const meals = getTodayMeals();
  const pLeft = Math.max(0, (dayTargets?.p || 0) - totals.p);
  const cLeft = Math.max(0, (dayTargets?.c || 0) - totals.c);
  const fLeft = Math.max(0, (dayTargets?.f || 0) - totals.f);
  const suggestions = suggestForMacros({ pLeft, cLeft, fLeft });

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="light-content" />
      {/* Header (left menu only; no 3-dots) */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => setUI({ menuOpen: true })}><Text style={styles.hamb}>☰</Text></TouchableOpacity>
        <Text style={styles.title}>LiteFit</Text>
        <View style={{ width: 30 }} />
      </View>

      {/* Calories + macros */}
      <View style={styles.rings}>
        <Text style={styles.kcalText}>{Math.round(totals.kcal)} / {dayTargets?.kcal || 0} kcal</Text>
        <View style={styles.bars}>
          <Bar label="P" value={totals.p} target={dayTargets?.p || 0} />
          <Bar label="C" value={totals.c} target={dayTargets?.c || 0} />
          <Bar label="F" value={totals.f} target={dayTargets?.f || 0} />
        </View>
      </View>

      {/* Quick chips */}
      <View style={styles.quickRow}>
        <Chip text="+ 250ml" onPress={() => { addWater(250); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} />
        <Chip text={"Weight: " + (weight || "—")} onLongPress={() => setUI({ weightOpen: true })} />
        <Chip text="Streak: 0 🔥" />
      </View>

      <View style={styles.suggestions}><Text style={styles.dimSmall}>{suggestions}</Text></View>

      {/* Actions */}
      <View style={styles.actions}>
        <PrimaryButton label="+ Food" onPress={() => setUI({ foodOpen: true })} />
        <PrimaryButton label="+ Workout" onPress={() => setUI({ workoutOpen: true })} />
      </View>

      {/* Today meals */}
      <FlatList
        data={meals}
        keyExtractor={(it) => String(it.id)}
        ListHeaderComponent={<Text style={styles.sectionTitle}>Today’s Meals</Text>}
        ListEmptyComponent={<Text style={styles.dim}>No meals yet</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.mealRow}
            onPress={() => setUI({ editMeal: item })}
            onLongPress={async () => { await deleteMealLog(item.id); }}
          >
            <Text style={styles.mealText}>{item.name}</Text>
            <Text style={styles.mealDim}>
              {Math.round(item.kcal)} kcal • P{Math.round(item.p)} C{Math.round(item.c)} F{Math.round(item.f)}
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* Food sheet */}
      <Modal visible={ui.foodOpen} animationType="slide" onRequestClose={() => setUI({ foodOpen: false })}>
        <FoodSheet onClose={() => setUI({ foodOpen: false })} />
      </Modal>

      {/* Workout sheet */}
      <Modal visible={ui.workoutOpen} animationType="slide" onRequestClose={() => setUI({ workoutOpen: false })}>
        <WorkoutSheet onClose={() => setUI({ workoutOpen: false })} />
      </Modal>

      {/* Weight prompt */}
      <Modal transparent visible={ui.weightOpen} animationType="fade" onRequestClose={() => setUI({ weightOpen: false })}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Log Weight (kg)</Text>
            <WeightPad
              onSubmit={(kg) => { addWeightLog(kg); setUI({ weightOpen: false }); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
              onCancel={() => setUI({ weightOpen: false })}
            />
          </View>
        </View>
      </Modal>

      {/* Edit meal qty */}
      <Modal transparent visible={!!ui.editMeal} animationType="fade" onRequestClose={() => setUI({ editMeal: null })}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{`Edit ${ui.editMeal?.name || ""} (g)`}</Text>
            {ui.editMeal && (
              <WeightPad
                onSubmit={async (qty) => { await updateMealQty(ui.editMeal.id, qty); setUI({ editMeal: null }); }}
                onCancel={() => setUI({ editMeal: null })}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Left side menu */}
      <SideMenu
        visible={ui.menuOpen}
        onClose={() => setUI({ menuOpen: false })}
        onOpenProfile={() => setUI({ profileOpen: true })}
      />

      {/* First-time setup OR edit profile */}
      <ProfileSetup
        visible={ui.profileOpen || !profile}
        onClose={() => setUI({ profileOpen: false })}
      />
    </SafeAreaView>
  );
}

function WeightPad({ onSubmit, onCancel }) {
  const [buf, setBuf] = useState("");
  const keys = ["7","8","9","4","5","6","1","2","3",".","0","←"];
  return (
    <View>
      <View style={styles.padDisplay}><Text style={styles.padText}>{buf || "0"}</Text></View>
      <View style={styles.padGrid}>
        {keys.map(k => (
          <TouchableOpacity key={k} style={styles.padKey}
            onPress={() => setBuf(prev => k==="←" ? prev.slice(0,-1) : (prev + k).replace(/^0+(\d)/,"$1"))}>
            <Text style={styles.padKeyText}>{k}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
        <TouchableOpacity style={styles.btn} onPress={onCancel}><Text style={styles.btnText}>Cancel</Text></TouchableOpacity>
        <TouchableOpacity style={styles.btn} onPress={() => onSubmit(parseFloat(buf || "0"))}><Text style={styles.btnText}>Save</Text></TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0c0f10", paddingHorizontal: 16, paddingTop: Platform.OS === "android" ? 36 : 0 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: "white", fontSize: 22, fontWeight: "700" },
  hamb: { color: "#8FA3AD", fontSize: 24, padding: 6 },
  rings: { marginTop: 14, alignItems: "center" },
  kcalText: { color: "white", fontSize: 22, fontWeight: "600" },
  bars: { width: "100%", marginTop: 12 },
  barRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  barLabel: { color: "#8FA3AD", width: 18, fontWeight: "700" },
  barOuter: { flex: 1, height: 12, borderRadius: 6, backgroundColor: "#1b2226", overflow: "hidden", marginHorizontal: 10 },
  barInner: { height: 12, backgroundColor: "#3ed2c4" },
  barValue: { color: "#d3e3ea", width: 60, textAlign: "right" },
  quickRow: { flexDirection: "row", gap: 10, marginTop: 12, justifyContent: "center" },
  chip: { backgroundColor: "#12181c", borderColor: "#263238", borderWidth: 1, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14 },
  chipText: { color: "#cfe6ee" },
  suggestions: { marginTop: 6, alignItems: "center" },
  dimSmall: { color: "#90a5ae", fontSize: 12 },
  actions: { flexDirection: "row", gap: 12, marginTop: 12, justifyContent: "center" },
  btn: { backgroundColor: "#20c7b6", paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12, minWidth: 120, alignItems: "center" },
  btnText: { color: "#001316", fontSize: 16, fontWeight: "700" },
  mealRow: { paddingVertical: 8, borderBottomColor: "#152025", borderBottomWidth: 1 },
  mealText: { color: "white", fontSize: 16, fontWeight: "600" },
  mealDim: { color: "#90a5ae", fontSize: 12 },
  sectionTitle: { color: "#cfe6ee", fontSize: 16, fontWeight: "700", marginTop: 14 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center", padding: 16 },
  modalCard: { backgroundColor: "#0f1417", borderColor: "#21333b", borderWidth: 1, borderRadius: 16, padding: 16, width: "96%" },
  modalTitle: { color: "white", fontSize: 20, fontWeight: "700" },
  padDisplay: { backgroundColor: "#0b1114", borderColor: "#294047", borderWidth: 1, borderRadius: 10, padding: 12 },
  padText: { color: "white", fontSize: 28, fontWeight: "700", textAlign: "center" },
  padGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginTop: 10 },
  padKey: { width: "31%", backgroundColor: "#12181c", borderColor: "#263238", borderWidth: 1, borderRadius: 10, paddingVertical: 14, marginBottom: 10, alignItems: "center" },
  padKeyText: { color: "white", fontSize: 20, fontWeight: "700" }
});
