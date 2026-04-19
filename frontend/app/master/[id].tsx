import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../../src/theme";
import { api } from "../../src/api";
import { useAuth } from "../../src/AuthContext";

export default function MasterDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [m, setM] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [budget, setBudget] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const d = await api(`/masters/${id}`);
        setM(d);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const sendQuote = async () => {
    if (!title.trim() || !desc.trim()) {
      Alert.alert("Xəta", "Başlıq və təsvir daxil edin");
      return;
    }
    if (user?.role !== "customer") {
      Alert.alert("Diqqət", "Sitat yalnız müştəri rolundan göndərilə bilər");
      return;
    }
    setSubmitting(true);
    try {
      await api("/quotes", {
        method: "POST",
        body: {
          master_id: id,
          title: title.trim(),
          description: desc.trim(),
          budget: budget ? parseFloat(budget) : undefined,
          reference_images: [],
        },
      });
      setModalOpen(false);
      setTitle("");
      setDesc("");
      setBudget("");
      Alert.alert("Uğurlu!", "Sitat istəyi ustaya göndərildi.");
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading)
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      </SafeAreaView>
    );
  if (!m) return null;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <TouchableOpacity style={styles.back} onPress={() => router.back()} testID="back-btn">
        <Ionicons name="chevron-back" size={24} color="#fff" />
      </TouchableOpacity>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.header}>
          {m.avatar ? <Image source={{ uri: m.avatar }} style={styles.cover} /> : <View style={styles.cover} />}
          <View style={styles.headerBody}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={styles.name}>{m.name}</Text>
              {m.verified ? <Ionicons name="checkmark-circle" size={18} color={colors.success} /> : null}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
              <Ionicons name="star" size={14} color={colors.gold} />
              <Text style={styles.rate}>
                {(m.rating ?? 0).toFixed(1)} · {m.reviews_count ?? 0} rəy
              </Text>
              <Text style={styles.city}>· 📍 {m.city}</Text>
            </View>
            {m.specialties?.length > 0 && (
              <View style={styles.tagsRow}>
                {m.specialties.map((s: string) => (
                  <View key={s} style={styles.tag}>
                    <Text style={styles.tagText}>{s}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>

        {m.bio ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Haqqında</Text>
            <Text style={styles.bio}>{m.bio}</Text>
          </View>
        ) : null}

        {m.portfolio?.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Portfolio</Text>
            <View style={styles.gallery}>
              {m.portfolio.map((ph: string, i: number) => (
                <Image key={i} source={{ uri: ph }} style={styles.galleryImg} />
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity
          testID="request-quote-btn"
          style={styles.quoteBtn}
          onPress={() => {
            if (user?.role !== "customer") {
              Alert.alert("Diqqət", "Sitat yalnız müştəri rolundan göndərilə bilər");
              return;
            }
            setModalOpen(true);
          }}
        >
          <Ionicons name="mail-outline" size={18} color="#fff" />
          <Text style={styles.quoteBtnText}>Sitat istə</Text>
        </TouchableOpacity>
      </View>

      {/* Quote modal */}
      <Modal visible={modalOpen} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalWrap}
        >
          <View style={styles.modalCard}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={styles.modalTitle}>Sitat istə</Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>Usta: {m.name}</Text>

            <Text style={styles.label}>Layihə başlığı</Text>
            <TextInput
              testID="quote-title"
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Məs: Mətbəx dolabı"
              placeholderTextColor={colors.textLight}
            />

            <Text style={styles.label}>Təsvir</Text>
            <TextInput
              testID="quote-desc"
              style={[styles.input, { minHeight: 90, textAlignVertical: "top" }]}
              value={desc}
              onChangeText={setDesc}
              placeholder="Ölçü, material, stil və digər detallar..."
              placeholderTextColor={colors.textLight}
              multiline
            />

            <Text style={styles.label}>Büdcə (AZN) — istəyə bağlı</Text>
            <TextInput
              testID="quote-budget"
              style={styles.input}
              value={budget}
              onChangeText={setBudget}
              placeholder="1500"
              placeholderTextColor={colors.textLight}
              keyboardType="numeric"
            />

            <TouchableOpacity
              testID="quote-submit"
              style={styles.submitBtn}
              onPress={sendQuote}
              disabled={submitting}
            >
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitBtnText}>Göndər</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  back: {
    position: "absolute",
    top: 56,
    left: 16,
    zIndex: 10,
    backgroundColor: "rgba(10,25,47,0.6)",
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  header: { backgroundColor: colors.primaryDark, paddingBottom: spacing.lg },
  cover: { width: "100%", height: 260, backgroundColor: colors.primaryLight },
  headerBody: { padding: spacing.md },
  name: { color: "#fff", fontSize: 22, fontWeight: "800" },
  rate: { color: colors.silverLight, fontWeight: "700" },
  city: { color: colors.silverLight, fontSize: 12 },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  tag: { backgroundColor: colors.primaryLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  tagText: { color: colors.silverLight, fontSize: 11, fontWeight: "700" },
  section: { padding: spacing.md },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: colors.primaryDark, marginBottom: 8, letterSpacing: 0.3 },
  bio: { color: colors.text, lineHeight: 20 },
  gallery: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  galleryImg: { width: "32%", aspectRatio: 1, borderRadius: radius.sm, backgroundColor: colors.border },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.md,
    paddingBottom: 30,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  quoteBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radius.md,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  quoteBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  modalWrap: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  modalCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.lg,
    paddingBottom: 40,
  },
  modalTitle: { fontSize: 20, fontWeight: "800", color: colors.primaryDark },
  modalSub: { color: colors.textMuted, marginTop: 4, marginBottom: 12 },
  label: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    marginTop: 10,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 14,
    color: colors.text,
    backgroundColor: "#fff",
  },
  submitBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radius.md,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  submitBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
