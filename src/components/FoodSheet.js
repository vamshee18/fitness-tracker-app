import React, { useEffect, useMemo, useState } from "react";
import { Modal, View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet } from "react-native";
import { useStore } from "../store";
import BarcodeScanModal from "./BarcodeScanModal";
import CustomFoodModal from "./CustomFoodModal";

export default function FoodSheet({ visible, onClose, onPick }) {
  const listFoods = useStore(s => s.listFoods);
  const findFoodByBarcode = useStore(s => s.findFoodByBarcode);
  const addCustomFood = useStore(s => s.addCustomFood);

  const [q, setQ] = useState("");
  const [scanOpen, setScanOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [items, setItems] = useState([]);

  useEffect(() => { (async () => setItems(await listFoods(q)))(); }, [q, listFoods, visible]);

  const pick = (food) => {
    onPick?.(food);
    onClose?.();
  };

  const onScanResult = async (code) => {
    // 1) local DB by barcode
    let f = await findFoodByBarcode(code);
    if (f) { pick(f); return; }

    // 2) fallback: Open Food Facts (per 100g -> serving 100g)
    try {
      const resp = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`);
      const j = await resp.json();
      const p = j?.product;
      if (p) {
        const nutr = p.nutriments || {};
        const guess = {
          name: p.product_name || "Unknown product",
          serving_g: 100,
          kcal: nutr["energy-kcal_100g"] ?? nutr["energy-kcal"] ?? 0,
          protein_g: nutr.proteins_100g ?? 0,
          carbs_g: nutr.carbohydrates_100g ?? 0,
          fat_g: nutr.fat_100g ?? 0,
          barcode: code,
        };
        setCustomOpen(true);
        // prefill custom form by passing `initial`
        setTimeout(() => setPrefill(guess), 0);
        return;
      }
    } catch {}
    // if not found, open blank custom with barcode prefilled
    setCustomOpen(true);
    setTimeout(() => setPrefill({ name: "", serving_g: 100, kcal: "", protein_g: "", carbs_g: "", fat_g: "", barcode: code }), 0);
  };

  // state to prefill CustomFoodModal
  const [prefill, setPrefill] = useState(null);

  const renderItem = ({ item }) => (
    <TouchableOpacity style={s.row} onPress={() => pick(item)}>
      <Text style={s.foodName}>{item.name}</Text>
      <Text style={s.foodSub}>{item.kcal} kcal · P{item.protein_g} C{item.carbs_g} F{item.fat_g}</Text>
    </TouchableOpacity>
  );

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View style={s.backdrop}>
          <View style={s.sheet}>
            <View style={s.header}>
              <Text style={s.title}>Add Food</Text>
              <TouchableOpacity onPress={onClose}><Text style={s.close}>Close</Text></TouchableOpacity>
            </View>

            <View style={s.tools}>
              <TextInput
                value={q} onChangeText={setQ}
                placeholder="Search foods…" placeholderTextColor="#6f8790"
                style={s.search}
              />
              <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                <TouchableOpacity style={s.btn} onPress={() => setScanOpen(true)}>
                  <Text style={s.btnText}>Scan barcode</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.btn} onPress={() => { setPrefill(null); setCustomOpen(true); }}>
                  <Text style={s.btnText}>+ Custom food</Text>
                </TouchableOpacity>
              </View>
            </View>

            <FlatList data={items} keyExtractor={(it) => `f_${it.id}_${it.source}`} renderItem={renderItem} />
          </View>
        </View>
      </Modal>

      <BarcodeScanModal visible={scanOpen} onClose={() => setScanOpen(false)} onResult={onScanResult} />

      <CustomFoodModal
        visible={customOpen}
        initial={prefill}
        onClose={() => setCustomOpen(false)}
        onSave={async (food) => {
          const saved = await addCustomFood(food);
          setCustomOpen(false);
          // immediately pick so user can log it
          pick(saved);
        }}
      />
    </>
  );
}

const s = StyleSheet.create({
  backdrop:{flex:1,backgroundColor:"rgba(0,0,0,0.6)",justifyContent:"flex-end"},
  sheet:{maxHeight:"90%",backgroundColor:"#0f1417",borderTopLeftRadius:16,borderTopRightRadius:16,borderColor:"#223039",borderWidth:1},
  header:{paddingHorizontal:16,paddingVertical:14,borderBottomColor:"#223039",borderBottomWidth:1,flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  title:{color:"white",fontSize:18,fontWeight:"700"}, close:{color:"#9ab1ba",fontSize:15},
  tools:{padding:16}, search:{backgroundColor:"#0b1013",borderColor:"#1f2b31",borderWidth:1,borderRadius:10,padding:12,color:"white"},
  btn:{backgroundColor:"#1b2e33",paddingVertical:10,paddingHorizontal:12,borderRadius:10}, btnText:{color:"#cbe6ec",fontWeight:"700"},
  row:{paddingHorizontal:16,paddingVertical:12,borderBottomColor:"#172329",borderBottomWidth:1},
  foodName:{color:"white",fontWeight:"700"}, foodSub:{color:"#8fa6af",marginTop:2},
});
