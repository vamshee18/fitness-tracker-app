import React, { useState, useEffect } from "react";
import { Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from "react-native";

export default function CustomFoodModal({ visible, onClose, onSave, initial }) {
  const [name, setName] = useState("");
  const [serving, setServing] = useState("100"); // grams
  const [kcal, setKcal] = useState("");
  const [p, setP] = useState("");
  const [c, setC] = useState("");
  const [f, setF] = useState("");
  const [barcode, setBarcode] = useState("");

  useEffect(() => {
    if (initial) {
      setName(initial.name || "");
      setServing(String(initial.serving_g ?? "100"));
      setKcal(String(initial.kcal ?? ""));
      setP(String(initial.protein_g ?? ""));
      setC(String(initial.carbs_g ?? ""));
      setF(String(initial.fat_g ?? ""));
      setBarcode(initial.barcode || "");
    } else {
      setName(""); setServing("100"); setKcal(""); setP(""); setC(""); setF(""); setBarcode("");
    }
  }, [initial, visible]);

  const save = () => {
    const payload = {
      name: name.trim(),
      serving_g: parseFloat(serving || "100"),
      kcal: parseFloat(kcal || "0"),
      protein_g: parseFloat(p || "0"),
      carbs_g: parseFloat(c || "0"),
      fat_g: parseFloat(f || "0"),
      barcode: barcode.trim() || null,
      id: initial?.id ?? null,
    };
    onSave?.(payload);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.header}>
            <Text style={s.title}>{initial ? "Edit custom food" : "Add custom food"}</Text>
            <TouchableOpacity onPress={onClose}><Text style={s.close}>Close</Text></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{padding:16}}>
            <Text style={s.label}>Name</Text>
            <TextInput style={s.input} value={name} onChangeText={setName} placeholder="e.g., Boiled egg" placeholderTextColor="#6f8790"/>

            <Text style={s.label}>Serving size (g)</Text>
            <TextInput style={s.input} keyboardType="numeric" value={serving} onChangeText={setServing}/>

            <Text style={s.label}>Calories (kcal) per serving</Text>
            <TextInput style={s.input} keyboardType="numeric" value={kcal} onChangeText={setKcal}/>

            <Text style={s.label}>Protein (g) per serving</Text>
            <TextInput style={s.input} keyboardType="numeric" value={p} onChangeText={setP}/>

            <Text style={s.label}>Carbs (g) per serving</Text>
            <TextInput style={s.input} keyboardType="numeric" value={c} onChangeText={setC}/>

            <Text style={s.label}>Fat (g) per serving</Text>
            <TextInput style={s.input} keyboardType="numeric" value={f} onChangeText={setF}/>

            <Text style={s.label}>Barcode (optional)</Text>
            <TextInput style={s.input} value={barcode} onChangeText={setBarcode} placeholder="EAN/UPC"/>

            <TouchableOpacity style={s.btn} onPress={save}><Text style={s.btnText}>{initial ? "Save" : "Add food"}</Text></TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop:{flex:1,backgroundColor:"rgba(0,0,0,0.6)",justifyContent:"center",padding:16},
  sheet:{backgroundColor:"#0f1417",borderRadius:16,overflow:"hidden",borderColor:"#223039",borderWidth:1,maxHeight:"85%"},
  header:{paddingHorizontal:16,paddingVertical:14,borderBottomColor:"#223039",borderBottomWidth:1,flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  title:{color:"white",fontSize:18,fontWeight:"700"}, close:{color:"#9ab1ba",fontSize:15},
  label:{color:"#9ab1ba",marginTop:12,marginBottom:6}, input:{backgroundColor:"#0b1013",borderColor:"#1f2b31",borderWidth:1,borderRadius:10,padding:12,color:"white"},
  btn:{backgroundColor:"#20c7b6",paddingVertical:12,borderRadius:12,marginTop:18,alignItems:"center"},
  btnText:{color:"#001316",fontWeight:"700",fontSize:16},
});
