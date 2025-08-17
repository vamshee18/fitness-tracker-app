import React, { useEffect, useRef } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Modal, Animated, Easing } from "react-native";
import useStore from "../store";

export default function SideMenu({ visible, onClose, onOpenProfile }) {
  const exportDb = useStore(s => s.exportDb);
  const resetDb = useStore(s => s.resetDb);
  const slide = useRef(new Animated.Value(-300)).current;

  useEffect(() => {
    Animated.timing(slide, {
      toValue: visible ? 0 : -300,
      duration: 200,
      useNativeDriver: true,
      easing: Easing.out(Easing.quad)
    }).start();
  }, [visible]);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View style={[styles.drawer, { transform: [{ translateX: slide }] }]}>
          <Text style={styles.title}>Menu</Text>
          <TouchableOpacity style={styles.item} onPress={() => { onOpenProfile(); onClose(); }}>
            <Text style={styles.itemText}>Profile</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.item} onPress={exportDb}>
            <Text style={styles.itemText}>Export data (.db)</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.item} onPress={resetDb}>
            <Text style={[styles.itemText, { color: "#ffb3b3" }]}>Reset data</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.item} onPress={onClose}>
            <Text style={styles.close}>Close</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* tap outside to close */}
        <TouchableOpacity style={{ flex: 1 }} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, flexDirection: "row", backgroundColor: "rgba(0,0,0,0.5)" },
  drawer: { width: 280, backgroundColor: "#0f1417", borderRightColor: "#21333b", borderRightWidth: 1, padding: 16, paddingTop: 36 },
  title: { color: "white", fontWeight: "800", fontSize: 20, marginBottom: 12 },
  item: { paddingVertical: 12, borderBottomColor: "#1e2b31", borderBottomWidth: 1 },
  itemText: { color: "#cfe6ee", fontSize: 16 },
  close: { color: "#9bb2bb", fontSize: 16, textAlign: "center", paddingTop: 8 }
});
