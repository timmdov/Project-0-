import React, { useState, useMemo } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, ActivityIndicator,
  Alert, Switch, KeyboardAvoidingView, Platform, Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../src/theme";
import { api } from "../src/api";
import { useAuth } from "../src/AuthContext";

type Hardware = { sku: string; blum_template_id: string; name: string; category: string; qty: number; spec: string; brand: string };
type Panel = { name: string; w_mm: number; h_mm: number; qty: number; edging_mm: number; holes: number; thickness_mm?: number };
type ConfigResult = {
  name: string;
  dimensions: { width_mm: number; height_mm: number; depth_mm: number };
  config: any;
  panels: Panel[];
  hardware: Hardware[];
  summary: {
    panels_count: number; panel_types: number;
    total_area_m2: number; total_edging_m: number;
    hardware_items: number; hardware_skus: number;
  };
  svg: string;
};

const PRESETS = [
  { label: "Mətbəx alt (900×850×580)", w: 900, h: 850, d: 580, doors: 2, drawers: 3 },
  { label: "Mətbəx üst (800×720×320)", w: 800, h: 720, d: 320, doors: 2, drawers: 0, lift: true },
  { label: "Qarderob (1500×2400×600)", w: 1500, h: 2400, d: 600, doors: 3, drawers: 2, shelves: 4 },
  { label: "TV stend (1800×450×400)", w: 1800, h: 450, d: 400, doors: 2, drawers: 2 },
];

export default function Configurator() {
  const router = useRouter();
  const { user } = useAuth();
  const [name, setName] = useState("Mətbəx alt kabineti");
  const [w, setW] = useState("900");
  const [h, setH] = useState("850");
  const [d, setD] = useState("580");
  const [doors, setDoors] = useState("2");
  const [drawers, setDrawers] = useState("3");
  const [shelves, setShelves] = useState("1");
  const [hasLift, setHasLift] = useState(false);
  const [softClose, setSoftClose] = useState(true);
  const [pushOpen, setPushOpen] = useState(false);
  const [servoDrive, setServoDrive] = useState(false);
  const [thickness, setThickness] = useState("18");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ConfigResult | null>(null);

  const isProRole = user?.role === "master" || user?.role === "designer" || user?.role === "factory";

  const applyPreset = (p: any) => {
    setName(p.label.split(" (")[0]);
    setW(String(p.w)); setH(String(p.h)); setD(String(p.d));
    setDoors(String(p.doors ?? 2));
    setDrawers(String(p.drawers ?? 0));
    setShelves(String(p.shelves ?? 1));
    setHasLift(!!p.lift);
    setResult(null);
  };

  const compute = async () => {
    const wi = parseInt(w), hi = parseInt(h), di = parseInt(d);
    if (!wi || !hi || !di) { Alert.alert("Xəta", "Ölçülər düzgün deyil"); return; }
    setLoading(true); setResult(null);
    try {
      const r = await api<ConfigResult>("/configurator/cabinet", {
        method: "POST",
        body: {
          name, width_mm: wi, height_mm: hi, depth_mm: di,
          doors_count: parseInt(doors) || 0,
          drawers_count: parseInt(drawers) || 0,
          shelves_count: parseInt(shelves) || 0,
          has_lift_door: hasLift,
          has_servo_drive: servoDrive,
          soft_close: softClose,
          push_to_open: pushOpen,
          panel_thickness_mm: parseInt(thickness) || 18,
        },
      });
      setResult(r);
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    } finally {
      setLoading(false);
    }
  };

  const sendToSex = () => {
    if (!result) return;
    Alert.alert(
      "Sex-ə kəsim sifarişi",
      `${result.summary.panels_count} panel, ${result.summary.total_area_m2} m², ${result.summary.total_edging_m}m kənar yapışdırma. Davam edək?`,
      [
        { text: "Ləğv et", style: "cancel" },
        { text: "Davam et", onPress: () => router.push("/cutting-new") },
      ]
    );
  };

  const orderHardware = () => {
    if (!result) return;
    Alert.alert(
      "Blum aksesuarları",
      `${result.summary.hardware_items} ədəd hardware (${result.summary.hardware_skus} fərqli SKU). B2B Mağazasına keçid edirik.`,
      [
        { text: "Ləğv et", style: "cancel" },
        { text: "Mağazaya keç", onPress: () => router.push("/(tabs)/catalog?brand=Blum") },
      ]
    );
  };

  const saveConfig = async () => {
    if (!result) return;
    try {
      await api("/configurator/save", { method: "POST", body: { config: result.config, result } });
      Alert.alert("✅ Saxlandı", "Konfiqurasiyanız saxlanıldı. Easy Apply ilə tenderə əlavə edə bilərsiniz.");
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    }
  };

  const svgDataUri = useMemo(() => {
    if (!result?.svg) return null;
    if (Platform.OS === "web") {
      return `data:image/svg+xml;utf8,${encodeURIComponent(result.svg)}`;
    }
    // Native: base64
    try {
      const b64 = global.btoa ? global.btoa(unescape(encodeURIComponent(result.svg))) : null;
      return b64 ? `data:image/svg+xml;base64,${b64}` : null;
    } catch { return null; }
  }, [result?.svg]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.head}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={26} color={colors.primaryDark} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Master-Tech Configurator</Text>
          <Text style={styles.sub}>Kabinet → BOM + Cut-list + Texniki çertyoj</Text>
        </View>
        <View style={styles.brandPill}><Text style={styles.brandPillText}>Blum®</Text></View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          {/* Presets */}
          <View style={styles.section}>
            <Text style={styles.sectionH}>Tez şablonlar</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: 8 }}>
              {PRESETS.map((p) => (
                <TouchableOpacity key={p.label} style={styles.preset} onPress={() => applyPreset(p)} testID={`preset-${p.label}`}>
                  <Text style={styles.presetText}>{p.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Inputs */}
          <View style={[styles.section, { paddingHorizontal: spacing.md }]}>
            <Text style={styles.sectionH}>Konfiqurasiya</Text>
            <Text style={styles.label}>Kabinet adı</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholderTextColor={colors.textLight} />

            <Text style={styles.label}>Ölçülər (mm)</Text>
            <View style={styles.row3}>
              <View style={styles.col3}><Text style={styles.colLabel}>En</Text><TextInput testID="cfg-w" style={styles.input} value={w} onChangeText={setW} keyboardType="numeric" /></View>
              <View style={styles.col3}><Text style={styles.colLabel}>Hündür</Text><TextInput testID="cfg-h" style={styles.input} value={h} onChangeText={setH} keyboardType="numeric" /></View>
              <View style={styles.col3}><Text style={styles.colLabel}>Dərinlik</Text><TextInput testID="cfg-d" style={styles.input} value={d} onChangeText={setD} keyboardType="numeric" /></View>
            </View>

            <View style={styles.row3}>
              <View style={styles.col3}><Text style={styles.colLabel}>Qapaq</Text><TextInput testID="cfg-doors" style={styles.input} value={doors} onChangeText={setDoors} keyboardType="numeric" /></View>
              <View style={styles.col3}><Text style={styles.colLabel}>Çəkməcə</Text><TextInput testID="cfg-drawers" style={styles.input} value={drawers} onChangeText={setDrawers} keyboardType="numeric" /></View>
              <View style={styles.col3}><Text style={styles.colLabel}>Rəf</Text><TextInput testID="cfg-shelves" style={styles.input} value={shelves} onChangeText={setShelves} keyboardType="numeric" /></View>
            </View>

            <Text style={styles.label}>Panel qalınlığı (mm)</Text>
            <TextInput style={styles.input} value={thickness} onChangeText={setThickness} keyboardType="numeric" />

            <Text style={styles.label}>Blum aksesuar opsiyaları</Text>
            <ToggleRow label="Üst lift qapaq (AVENTOS HF)" value={hasLift} onValueChange={setHasLift} testID="cfg-lift" />
            <ToggleRow label="Soft-close (BLUMOTION)" value={softClose} onValueChange={setSoftClose} testID="cfg-soft" />
            <ToggleRow label="TIP-ON tutacaqsız açılma" value={pushOpen} onValueChange={setPushOpen} testID="cfg-tip" />
            <ToggleRow label="SERVO-DRIVE elektrik" value={servoDrive} onValueChange={setServoDrive} testID="cfg-servo" />

            <TouchableOpacity testID="compute-btn" style={styles.computeBtn} onPress={compute} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Ionicons name="construct" size={20} color="#fff" />
                  <Text style={styles.computeBtnText}>Hesabla → BOM + Cut-list</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Result */}
          {result && (
            <>
              {/* Drawing */}
              <View style={styles.section}>
                <Text style={styles.sectionH}>Texniki çertyoj</Text>
                <View style={styles.drawingWrap}>
                  {svgDataUri ? (
                    <Image source={{ uri: svgDataUri }} style={styles.drawing} resizeMode="contain" />
                  ) : <Text style={{ color: colors.textMuted, textAlign: "center", padding: 20 }}>Çertyoj yüklənir...</Text>}
                </View>
                <View style={styles.statsRow}>
                  <Stat label="Panellər" value={result.summary.panels_count} />
                  <Stat label="m² ümumi" value={result.summary.total_area_m2} />
                  <Stat label="m kənar" value={result.summary.total_edging_m} />
                  <Stat label="Aksesuar" value={result.summary.hardware_items} />
                </View>
              </View>

              {/* BOM */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <View style={styles.blumLogo}><Text style={styles.blumLogoText}>Blum®</Text></View>
                    <Text style={styles.sectionH}>Bill of Materials (BOM)</Text>
                  </View>
                  <Text style={styles.smallTag}>{result.hardware.length} SKU</Text>
                </View>
                {result.hardware.map((h, i) => (
                  <TouchableOpacity
                    key={i}
                    style={styles.bomRow}
                    onPress={() => router.push(`/blum-tools`)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.qtyBadge}><Text style={styles.qtyText}>×{h.qty}</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bomName}>{h.name}</Text>
                      <Text style={styles.bomSku}>SKU: {h.sku} · {h.category}</Text>
                      <Text style={styles.bomSpec}>{h.spec}</Text>
                    </View>
                    <Ionicons name="information-circle-outline" size={20} color={colors.silverLight} />
                  </TouchableOpacity>
                ))}
                <TouchableOpacity testID="order-blum-btn" style={styles.orderBtn} onPress={orderHardware}>
                  <Ionicons name="cart" size={20} color={colors.primaryDark} />
                  <Text style={styles.orderBtnText}>Blum aksesuarlarını sifariş et →</Text>
                </TouchableOpacity>
              </View>

              {/* Cut-list */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionH}>Cut-list (Kəsim siyahısı)</Text>
                  <Text style={styles.smallTag}>{result.summary.panels_count} panel</Text>
                </View>
                <View style={styles.cutHead}>
                  <Text style={[styles.cutCell, { flex: 2.4 }]}>Panel</Text>
                  <Text style={styles.cutCell}>En</Text>
                  <Text style={styles.cutCell}>Hünd.</Text>
                  <Text style={styles.cutCell}>Sayı</Text>
                  <Text style={styles.cutCell}>Kənar</Text>
                </View>
                {result.panels.map((p, i) => (
                  <View key={i} style={[styles.cutRow, i % 2 === 0 && { backgroundColor: "#F8FAFC" }]}>
                    <Text style={[styles.cutCell, { flex: 2.4, color: colors.primaryDark, fontWeight: "700" }]}>{p.name}</Text>
                    <Text style={styles.cutCell}>{p.w_mm}</Text>
                    <Text style={styles.cutCell}>{p.h_mm}</Text>
                    <Text style={styles.cutCell}>{p.qty}</Text>
                    <Text style={styles.cutCell}>{p.edging_mm > 0 ? `${(p.edging_mm/1000).toFixed(2)}m` : "—"}</Text>
                  </View>
                ))}
                <TouchableOpacity testID="send-sex-btn" style={styles.sexBtn} onPress={sendToSex}>
                  <Ionicons name="cut" size={20} color="#fff" />
                  <Text style={styles.sexBtnText}>Sex-ə kəsim sifarişi göndər →</Text>
                </TouchableOpacity>
              </View>

              {/* Save / Easy Apply */}
              {isProRole && (
                <View style={[styles.section, { paddingHorizontal: spacing.md }]}>
                  <TouchableOpacity testID="save-cfg-btn" style={styles.saveBtn} onPress={saveConfig}>
                    <Ionicons name="bookmark" size={20} color="#fff" />
                    <Text style={styles.saveBtnText}>Saxla & Easy Apply ⚡ üçün hazırla</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ToggleRow({ label, value, onValueChange, testID }: { label: string; value: boolean; onValueChange: (v: boolean) => void; testID?: string }) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch testID={testID} value={value} onValueChange={onValueChange} trackColor={{ true: colors.primary, false: "#cbd5e1" }} thumbColor={value ? "#fff" : "#f4f4f5"} />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", alignItems: "center", padding: spacing.md, gap: 10 },
  title: { fontSize: 17, fontWeight: "800", color: colors.primaryDark },
  sub: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
  brandPill: { backgroundColor: "#FFC107", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  brandPillText: { color: "#000", fontWeight: "900", fontSize: 12 },

  section: { marginTop: 16 },
  sectionH: { fontSize: 14, fontWeight: "800", color: colors.primaryDark, marginBottom: 10 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.md, marginBottom: 8 },
  smallTag: { color: colors.textMuted, fontSize: 11, fontWeight: "700" },

  preset: { backgroundColor: "#F1F5F9", paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  presetText: { fontSize: 12, fontWeight: "600", color: colors.primaryDark },

  label: { fontSize: 11, fontWeight: "700", color: colors.textMuted, marginTop: 14, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 14, color: colors.text, backgroundColor: "#fff" },
  row3: { flexDirection: "row", gap: 8 },
  col3: { flex: 1 },
  colLabel: { fontSize: 10, color: colors.textMuted, marginBottom: 4, fontWeight: "700" },
  toggleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.silverLight },
  toggleLabel: { color: colors.text, fontSize: 13, fontWeight: "600", flex: 1 },

  computeBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.primary, paddingVertical: 14, borderRadius: radius.md, marginTop: spacing.lg },
  computeBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },

  drawingWrap: { backgroundColor: "#fff", marginHorizontal: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: "hidden", padding: 8 },
  drawing: { width: "100%", height: 220, backgroundColor: "#fff" },
  statsRow: { flexDirection: "row", paddingHorizontal: spacing.md, marginTop: 10, gap: 8 },
  statBox: { flex: 1, backgroundColor: colors.primaryLight, borderRadius: radius.md, padding: 10, alignItems: "center" },
  statValue: { color: "#fff", fontSize: 18, fontWeight: "900" },
  statLabel: { color: colors.silverLight, fontSize: 10, fontWeight: "600", marginTop: 2 },

  blumLogo: { backgroundColor: "#FFC107", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  blumLogoText: { color: "#000", fontWeight: "900", fontSize: 10 },
  bomRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, marginHorizontal: spacing.md, marginBottom: 8, backgroundColor: "#fff", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  qtyBadge: { backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, minWidth: 50, alignItems: "center" },
  qtyText: { color: "#fff", fontWeight: "900", fontSize: 13 },
  bomName: { color: colors.primaryDark, fontWeight: "800", fontSize: 13 },
  bomSku: { color: colors.textLight, fontSize: 10, marginTop: 2, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  bomSpec: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  orderBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#FFC107", paddingVertical: 13, borderRadius: radius.md, marginTop: 6, marginHorizontal: spacing.md },
  orderBtnText: { color: colors.primaryDark, fontWeight: "900", fontSize: 14 },

  cutHead: { flexDirection: "row", paddingVertical: 8, paddingHorizontal: spacing.md, backgroundColor: colors.primaryDark, marginHorizontal: spacing.md, borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm },
  cutRow: { flexDirection: "row", paddingVertical: 8, paddingHorizontal: spacing.md, marginHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.silverLight },
  cutCell: { flex: 1, fontSize: 11, color: colors.text, textAlign: "left" },
  sexBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.primary, paddingVertical: 13, borderRadius: radius.md, marginTop: 14, marginHorizontal: spacing.md },
  sexBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },

  saveBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#7C3AED", paddingVertical: 13, borderRadius: radius.md },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
});
