import React, { useEffect, useRef, useState } from "react";
import { Modal, View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";

export default function BarcodeScanModal({ visible, onResult, onClose, title = "Scan barcode" }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [requesting, setRequesting] = useState(false);
  const handledRef = useRef(false);

  useEffect(() => { if (!visible) handledRef.current = false; }, [visible]);

  const ensurePermission = async () => {
    if (!permission || !permission.granted) {
      setRequesting(true);
      try { await requestPermission(); } finally { setRequesting(false); }
    }
  };
  useEffect(() => { if (visible) ensurePermission(); }, [visible]);

  const handleScan = ({ data }) => {
    if (!data || handledRef.current) return;
    handledRef.current = true;
    try { onResult?.(String(data)); } finally { onClose?.(); }
  };

  const noPerm = permission && permission.granted === false;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.header}>
            <Text style={s.title}>{title}</Text>
            <TouchableOpacity onPress={onClose}><Text style={s.close}>Close</Text></TouchableOpacity>
          </View>

          {requesting || !permission ? (
            <View style={s.center}><ActivityIndicator/><Text style={s.note}>Checking camera permission…</Text></View>
          ) : noPerm ? (
            <View style={s.center}>
              <Text style={s.warn}>Camera permission denied</Text>
              <Text style={s.note}>Enable camera in settings, then try again.</Text>
              <TouchableOpacity style={s.btn} onPress={ensurePermission}><Text style={s.btnText}>Try again</Text></TouchableOpacity>
            </View>
          ) : (
            <View style={s.scanner}>
              <CameraView
                style={{ flex: 1, alignSelf: "stretch" }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ["ean13","ean8","upc_a","upc_e","code128","qr"] }}
                onBarcodeScanned={handleScan}
              />
              <View style={s.guide}>
                <View style={s.cornerTL}/><View style={s.cornerTR}/>
                <View style={s.cornerBL}/><View style={s.cornerBR}/>
              </View>
              <Text style={s.helper}>Align the barcode inside the square</Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop:{flex:1,backgroundColor:"rgba(0,0,0,0.6)",justifyContent:"center",padding:16},
  sheet:{backgroundColor:"#0f1417",borderRadius:16,overflow:"hidden",borderColor:"#223039",borderWidth:1},
  header:{paddingHorizontal:16,paddingVertical:14,borderBottomColor:"#223039",borderBottomWidth:1,flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  title:{color:"white",fontSize:18,fontWeight:"700"}, close:{color:"#9ab1ba",fontSize:15},
  center:{padding:24,alignItems:"center"}, note:{color:"#9ab1ba",marginTop:8,textAlign:"center"}, warn:{color:"#ffd7d7",fontWeight:"700"},
  btn:{marginTop:16,backgroundColor:"#20c7b6",paddingHorizontal:18,paddingVertical:10,borderRadius:10}, btnText:{color:"#001316",fontWeight:"700"},
  scanner:{height:350,alignItems:"center",justifyContent:"center",overflow:"hidden"},
  guide:{width:220,height:220,borderColor:"rgba(255,255,255,0.15)",borderWidth:1,position:"absolute"},
  cornerTL:{position:"absolute",left:-1,top:-1,width:28,height:3,backgroundColor:"#20c7b6"},
  cornerTR:{position:"absolute",right:-1,top:-1,width:28,height:3,backgroundColor:"#20c7b6"},
  cornerBL:{position:"absolute",left:-1,bottom:-1,width:28,height:3,backgroundColor:"#20c7b6"},
  cornerBR:{position:"absolute",right:-1,bottom:-1,width:28,height:3,backgroundColor:"#20c7b6"},
  helper:{color:"#9ab1ba",textAlign:"center",paddingVertical:12},
});
