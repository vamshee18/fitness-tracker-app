import React from "react";
import { View, TouchableOpacity, Text, StyleSheet } from "react-native";

export default function Keypad({ buffer, setBuffer }) {
  const keys = ["7","8","9","4","5","6","1","2","3",".","0","←"];
  return (
    <View style={styles.padGrid}>
      {keys.map(k => (
        <TouchableOpacity key={k} style={styles.padKey}
          onPress={() => setBuffer(prev => k==="←" ? prev.slice(0,-1) : (prev + k).replace(/^0+(\d)/,"$1"))}>
          <Text style={styles.padKeyText}>{k}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  padGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginTop: 8 },
  padKey: { width: "31%", backgroundColor: "#12181c", borderColor: "#263238", borderWidth: 1, borderRadius: 10, paddingVertical: 14, marginBottom: 10, alignItems: "center" },
  padKeyText: { color: "white", fontSize: 20, fontWeight: "700" }
});
