import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../src/theme";
import { api } from "../src/api";
import { useAuth } from "../src/AuthContext";

type Piece = { name: string; length_mm: string; width_mm: string; quantity: string; edge_banding_sides: string; holes: string };

const emptyPiece = (): Piece => ({ name: "Parça", length_mm: "", width_mm: "", quantity: "1", edge_banding_sides: "0", holes: "0" });

export default function NewCuttingOrder() {
  const router = useRouter();
  const { user } = useAuth();
  const [sexes, setSexes] = useState<any[]>([]);
  const [sexId, setSexId] = useState<string | null>(null);
  const [material, setMaterial] = useState("MDF 18mm ağ");
  const [pieces, setPieces] = useState<Piece[]>([emptyPiece()]);
  const [notes, setNotes] = useState("");
  const [estimate, setEstimate] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api<any[]>("/directory/sex", { auth: false }).then((s) => {
      setSexes(s);
      if (s.length > 0) setSexId(s[0].id);
    });
  }, []);

  const piecesPayload = () => pieces
    .filter((p) => p.length_mm && p.width_mm)
    .map((p) => ({
      name: p.name || "Parça",
      length_mm: parseInt(p.length_mm),
      width_mm: parseInt(p.width_mm),
      quantity: parseInt(p.quantity) || 1,
      edge_banding_sides: parseInt(p.edge_banding_sides) || 0,
      holes: parseInt(p.holes) || 0,
    }));

  const doEstimate = async () => {
    if (!sexId) return;
    const payload = piecesPayload();
    if (payload.length === 0) {
      Alert.alert("Xəta", "Ən az 1 parça daxil edin");
      return;
    }
    try {
      const e = await api("/cutting-orders/estimate", {
        method: "POST",
        body: { sex_id: sexId, material, pieces: payload },
      });
      setEstimate(e);
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    }
  };

  const submit = async () => {
    if (!sexId) return;
    const payload = piecesPayload();
    if (payload.length === 0) {
      Alert.alert("Xəta", "Ən az 1 parça daxil edin");
      return;
    }
    setLoading(true);
    try {
      await api("/cutting-orders", {
        method: "POST",
        body: { sex_id: sexId, material, pieces: payload, notes: notes || undefined },
      });
      Alert.alert("Uğurlu!", "Kəsim sifarişi sexə göndərildi", [
        { text: "Siyahıya bax", onPress: () => router.replace("/cutting-orders") },
      ]);
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    } finally {
      setLoading(false);
    }
  };

  const updPiece = (i: number, key: keyof Piece, v: string) =>
    setPieces((prev) => prev.map((p, idx) => (idx === i ? { ...p, [key]: v } : p)));

  const selectedSex = sexes.find((s) => s.id === sexId);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.title}>Kəsim sifarişi</Text>
        <View style={{ width: 24 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 140 }}>
          <Text style={styles.label}>Sex seçin</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {sexes.map((s) => (
              <TouchableOpacity
                key={s.id}
                testID={`sex-${s.id}`}
                onPress={() => setSexId(s.id)}
                style={[styles.sexChip, sexId === s.id && styles.sexChipActive]}
              >
                <Text style={[styles.sexChipText, sexId === s.id && { color: "#fff" }]}>{s.name}</Text>
                <Text style={[styles.sexChipSub, sexId === s.id && { color: "#CBD5E1" }]}>
                  {AZN(s.price_cutting_per_m || 0.5)}/m
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {selectedSex && (
            <View style={styles.priceInfo}>
              <Text style={styles.priceInfoText}>
                Kəsim: {AZN(selectedSex.price_cutting_per_m || 0.5)}/m · Kənar: {AZN(selectedSex.price_edge_banding_per_m || 1.2)}/m · Deşik: {AZN(selectedSex.price_drilling_per_hole || 0.1)}
              </Text>
            </View>
          )}

          <Text style={styles.label}>Material</Text>
          <TextInput testID="material" style={styles.input} value={material} onChangeText={setMaterial} placeholderTextColor={colors.textLight} />

          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
            <Text style={[styles.label, { margin: 0 }]}>Parçalar ({pieces.length})</Text>
            <TouchableOpacity testID="add-piece" onPress={() => setPieces([...pieces, emptyPiece()])}>
              <Text style={{ color: colors.primary, fontWeight: "800" }}>+ Yeni parça</Text>
            </TouchableOpacity>
          </View>

          {pieces.map((p, i) => (
            <View key={i} style={styles.pieceCard} testID={`piece-${i}`}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "800", color: colors.primaryDark }}>#{i + 1}</Text>
                {pieces.length > 1 && (
                  <TouchableOpacity onPress={() => setPieces(pieces.filter((_, idx) => idx !== i))}>
                    <Ionicons name="trash-outline" size={18} color={colors.error} />
                  </TouchableOpacity>
                )}
              </View>
              <TextInput style={styles.pieceInput} value={p.name} onChangeText={(v) => updPiece(i, "name", v)} placeholder="Ad (Yan, Raf...)" placeholderTextColor={colors.textLight} />
              <View style={styles.pieceRow}>
                <LabeledInput testID={`p${i}-len`} label="Uzun (mm)" value={p.length_mm} onChange={(v) => updPiece(i, "length_mm", v)} />
                <LabeledInput testID={`p${i}-wid`} label="En (mm)" value={p.width_mm} onChange={(v) => updPiece(i, "width_mm", v)} />
                <LabeledInput testID={`p${i}-qty`} label="Ədəd" value={p.quantity} onChange={(v) => updPiece(i, "quantity", v)} />
              </View>
              <View style={styles.pieceRow}>
                <LabeledInput testID={`p${i}-eb`} label="Kənar (0-4)" value={p.edge_banding_sides} onChange={(v) => updPiece(i, "edge_banding_sides", v)} />
                <LabeledInput testID={`p${i}-hl`} label="Deşik" value={p.holes} onChange={(v) => updPiece(i, "holes", v)} />
                <View style={{ flex: 1 }} />
              </View>
            </View>
          ))}

          <Text style={styles.label}>Qeyd</Text>
          <TextInput testID="notes" style={styles.input} value={notes} onChangeText={setNotes} placeholder="Əlavə tələblər" placeholderTextColor={colors.textLight} multiline />

          <TouchableOpacity testID="estimate-btn" style={styles.estBtn} onPress={doEstimate}>
            <Ionicons name="calculator-outline" size={18} color={colors.primary} />
            <Text style={styles.estBtnText}>Qiyməti hesabla</Text>
          </TouchableOpacity>

          {estimate && (
            <View style={styles.estCard} testID="estimate-result">
              <Text style={styles.estTitle}>Hesablama</Text>
              <Row label="Kəsim" value={`${estimate.total_cutting_m} m = ${AZN(estimate.cutting_cost)}`} />
              <Row label="Kənar yapışdırma" value={`${estimate.total_edge_banding_m} m = ${AZN(estimate.edge_banding_cost)}`} />
              <Row label="Deşiklər" value={`${estimate.total_holes} əd = ${AZN(estimate.drilling_cost)}`} />
              <View style={styles.estTotal}>
                <Text style={{ fontWeight: "800", color: "#fff" }}>Cəmi</Text>
                <Text style={{ fontWeight: "900", color: "#fff", fontSize: 20 }}>{AZN(estimate.total)}</Text>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.bottomBar}>
        <TouchableOpacity testID="submit-btn" style={styles.submitBtn} onPress={submit} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitBtnText}>Sexə göndər</Text>}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function LabeledInput({ label, value, onChange, testID }: any) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: "700", marginBottom: 3 }}>{label}</Text>
      <TextInput testID={testID} style={styles.pieceInput} value={value} onChangeText={onChange} keyboardType="numeric" placeholderTextColor={colors.textLight} />
    </View>
  );
}

function Row({ label, value }: any) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
      <Text style={{ color: colors.textMuted }}>{label}</Text>
      <Text style={{ fontWeight: "700", color: colors.primaryDark }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  title: { fontSize: 18, fontWeight: "800", color: colors.primaryDark },
  label: { fontSize: 11, fontWeight: "800", color: colors.textMuted, marginTop: 14, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 14, color: colors.text, backgroundColor: "#fff" },
  sexChip: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, padding: 12, backgroundColor: "#fff", minWidth: 150 },
  sexChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  sexChipText: { fontWeight: "800", color: colors.primaryDark, fontSize: 13 },
  sexChipSub: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  priceInfo: { backgroundColor: "#F1F5F9", padding: 10, borderRadius: radius.sm, marginTop: 10 },
  priceInfoText: { fontSize: 11, color: colors.textMuted, fontWeight: "600" },
  pieceCard: { backgroundColor: "#fff", borderRadius: radius.md, padding: 12, borderWidth: 1, borderColor: colors.border, gap: 8, marginTop: 8 },
  pieceInput: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, padding: 10, fontSize: 13, color: colors.text, backgroundColor: "#fff" },
  pieceRow: { flexDirection: "row", gap: 8 },
  estBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#F1F5F9", paddingVertical: 12, borderRadius: radius.md, marginTop: 16 },
  estBtnText: { color: colors.primary, fontWeight: "800" },
  estCard: { backgroundColor: "#fff", borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.border, marginTop: 12 },
  estTitle: { fontWeight: "800", color: colors.primaryDark, fontSize: 14, marginBottom: 8 },
  estTotal: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: colors.primary, padding: 12, borderRadius: radius.sm, marginTop: 8 },
  bottomBar: { position: "absolute", bottom: 0, left: 0, right: 0, padding: spacing.md, paddingBottom: 30, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: colors.border },
  submitBtn: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: radius.md, alignItems: "center" },
  submitBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
