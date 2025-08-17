import React, { useEffect, useMemo, useState } from "react";
import { Modal, View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { useStore } from "../store";

const Drop = ({ label, value, onChange, options }) => (
  <View style={{ marginTop: 12 }}>
    <Text style={s.label}>{label}</Text>
    <View style={s.dropdownWrap}>
      {options.map(opt => (
        <TouchableOpacity key={opt.value}
          style={[s.dropItem, value===opt.value && s.dropActive]}
          onPress={() => onChange(opt.value)}>
          <Text style={[s.dropText, value===opt.value && s.dropTextActive]}>{opt.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  </View>
);

export default function ProfileSetup({ visible, onClose }) {
  const profile = useStore(s => s.profile);
  const saveProfile = useStore(s => s.saveProfile);

  const [sex, setSex] = useState("M");
  const [age, setAge] = useState("25");
  const [height, setHeight] = useState("170");
  const [weight, setWeight] = useState("70");
  const [activity, setActivity] = useState("light");
  const [goal, setGoal] = useState("maintain");
  const [delta, setDelta] = useState("0");

  useEffect(() => {
    if (profile) {
      setSex(profile.sex || "M");
      setAge(String(profile.age || 25));
      setHeight(String(profile.height_cm || 170));
      setWeight(String(profile.weight_kg || 70));
      setActivity(profile.activity || "light");
      setGoal(profile.goal || "maintain");
      // infer delta from maintenance vs target
      const maint = Math.round((profile.target_kcal || 0) - ((profile.p_target*4)+(profile.f_target*9)+ (profile.c_target*4) - (profile.target_kcal||0)));
      // if not reliable, just set 0
      setDelta("0");
    }
  }, [profile, visible]);

  const preview = useMemo(() => {
    const ageN=parseInt(age||"25",10), h=parseFloat(height||"170"), w=parseFloat(weight||"70"), d=parseInt(delta||"0",10);
    // quick preview math to avoid importing store calcs here
    const bmr = (sex==="F"?10*w+6.25*h-5*ageN-161:10*w+6.25*h-5*ageN+5);
    const mult = { sedentary:1.2, light:1.375, moderate:1.55, very:1.725 }[activity] || 1.375;
    const maint = bmr*mult;
    const target = Math.max(1200, Math.round(maint + d));
    const p = Math.round(1.8*(w||70)), f=Math.round(0.9*(w||70));
    const c = Math.max(0, Math.round((target - p*4 - f*9)/4));
    return { target, p, c, f };
  }, [sex,age,height,weight,activity,delta]);

  const onSave = async () => {
    await saveProfile({
      sex,
      age: parseInt(age,10),
      height_cm: parseFloat(height),
      weight_kg: parseFloat(weight),
      activity, goal,
      delta_kcal: parseInt(delta||"0",10),
    });
    onClose?.();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.header}>
            <Text style={s.title}>Profile</Text>
            <TouchableOpacity onPress={onClose}><Text style={s.close}>Close</Text></TouchableOpacity>
          </View>

          <View style={{ padding: 16 }}>
            <Drop label="Sex" value={sex} onChange={setSex}
              options={[{label:"Male",value:"M"},{label:"Female",value:"F"}]} />

            <Text style={s.label}>Age</Text>
            <TextInput style={s.input} keyboardType="numeric" value={age} onChangeText={setAge} />

            <Text style={s.label}>Height (cm)</Text>
            <TextInput style={s.input} keyboardType="numeric" value={height} onChangeText={setHeight} />

            <Text style={s.label}>Weight (kg)</Text>
            <TextInput style={s.input} keyboardType="numeric" value={weight} onChangeText={setWeight} />

            <Drop label="Activity" value={activity} onChange={setActivity}
              options={[
                {label:"Sedentary",value:"sedentary"},
                {label:"Light",value:"light"},
                {label:"Moderate",value:"moderate"},
                {label:"Very",value:"very"},
              ]} />

            <Drop label="Goal" value={goal} onChange={setGoal}
              options={[
                {label:"Lose",value:"lose"},
                {label:"Maintain",value:"maintain"},
                {label:"Gain",value:"gain"},
              ]} />

            <Text style={s.label}>Calorie delta (kcal)</Text>
            <Text style={{color:"#7e96a0",marginBottom:6}}>Negative = deficit (e.g. -200), Positive = surplus (e.g. +150)</Text>
            <TextInput style={s.input} keyboardType="numeric" value={delta} onChangeText={setDelta} />

            <View style={s.preview}>
              <Text style={s.previewT}>Target: <Text style={s.previewV}>{preview.target} kcal</Text></Text>
              <Text style={s.previewT}>P {preview.p}g • C {preview.c}g • F {preview.f}g</Text>
            </View>

            <TouchableOpacity style={s.btn} onPress={onSave}><Text style={s.btnText}>Save</Text></TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop:{flex:1,backgroundColor:"rgba(0,0,0,0.6)",justifyContent:"center",padding:16},
  sheet:{backgroundColor:"#0f1417",borderRadius:16,overflow:"hidden",borderColor:"#223039",borderWidth:1,maxHeight:"90%"},
  header:{paddingHorizontal:16,paddingVertical:14,borderBottomColor:"#223039",borderBottomWidth:1,flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  title:{color:"white",fontSize:18,fontWeight:"700"}, close:{color:"#9ab1ba",fontSize:15},
  label:{color:"#9ab1ba",marginTop:12,marginBottom:6},
  input:{backgroundColor:"#0b1013",borderColor:"#1f2b31",borderWidth:1,borderRadius:10,padding:12,color:"white"},
  dropdownWrap:{flexDirection:"row",flexWrap:"wrap",gap:8},
  dropItem:{paddingVertical:8,paddingHorizontal:12,borderRadius:10,borderWidth:1,borderColor:"#1f2b31"},
  dropActive:{backgroundColor:"#20c7b6"}, dropText:{color:"#cbe6ec"}, dropTextActive:{color:"#001316",fontWeight:"700"},
  preview:{marginTop:14,padding:12,backgroundColor:"#0b1013",borderRadius:12,borderWidth:1,borderColor:"#1f2b31"},
  previewT:{color:"#9ab1ba"}, previewV:{color:"white",fontWeight:"700"},
  btn:{backgroundColor:"#20c7b6",paddingVertical:12,borderRadius:12,marginTop:16,alignItems:"center"},
  btnText:{color:"#001316",fontWeight:"700",fontSize:16},
});
