import React, { useEffect, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, ActivityIndicator,
  Modal, KeyboardAvoidingView, Platform, ScrollView, Alert, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../src/theme";
import { api } from "../src/api";
import { useAuth } from "../src/AuthContext";

export default function ProjectsTender() {
  const router = useRouter();
  const { user } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modal, setModal] = useState(false);
  const [sel, setSel] = useState<any>(null);
  const [easyApplying, setEasyApplying] = useState<string | null>(null);
  const [hasTemplate, setHasTemplate] = useState(false);

  // customer new project
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [budget, setBudget] = useState("");

  // designer/master proposal
  const [price, setPrice] = useState("");
  const [days, setDays] = useState("");
  const [msg, setMsg] = useState("");

  const isBidder = user?.role === "designer" || user?.role === "master" || user?.role === "factory";
  const isCustomer = user?.role === "customer";

  const load = useCallback(async () => {
    try { setList(await api<any[]>("/projects")); } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Load whether master has Easy Apply template
  useEffect(() => {
    if (!isBidder) return;
    (async () => {
      try {
        const tpl = await api<any>("/me/quote-template");
        setHasTemplate(!!tpl && Object.keys(tpl).length > 0);
      } catch {}
    })();
  }, [isBidder]);

  const createProject = async () => {
    if (!title.trim() || !desc.trim()) { Alert.alert("Xəta", "Ad və təsvir daxil edin"); return; }
    try {
      await api("/projects", { method: "POST", body: { title, description: desc, budget: budget ? parseFloat(budget) : undefined } });
      setModal(false); setTitle(""); setDesc(""); setBudget(""); load();
    } catch (e: any) { Alert.alert("Xəta", e.message); }
  };

  const submitProposal = async () => {
    if (!price || !days || !msg.trim()) { Alert.alert("Xəta", "Bütün sahələri doldurun"); return; }
    try {
      await api(`/projects/${sel.id}/proposals`, { method: "POST", body: { price: parseFloat(price), timeline_days: parseInt(days), message: msg } });
      setSel(null); setPrice(""); setDays(""); setMsg("");
      Alert.alert("Təklif göndərildi!");
    } catch (e: any) { Alert.alert("Xəta", e.message); }
  };

  const easyApply = async (project: any) => {
    if (!hasTemplate) {
      Alert.alert(
        "Şablon tələb olunur",
        "Easy Apply ⚡ üçün əvvəlcə bir dəfə şablonunuzu saxlayın.",
        [
          { text: "Ləğv et", style: "cancel" },
          { text: "Şablon yarat", onPress: () => router.push("/easy-apply-template") },
        ]
      );
      return;
    }
    setEasyApplying(project.id);
    try {
      await api(`/projects/${project.id}/proposals/easy`, { method: "POST", body: {} });
      Alert.alert("⚡ Təklif göndərildi!", "Şablonunuz əsasında təklif uğurla yerləşdirildi.");
      load();
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    } finally {
      setEasyApplying(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.title}>{isCustomer ? "Layihələrim" : "Tender / İş Lövhəsi"}</Text>
        {isCustomer ? (
          <TouchableOpacity testID="new-proj" onPress={() => setModal(true)}>
            <Ionicons name="add-circle" size={28} color={colors.primary} />
          </TouchableOpacity>
        ) : <View style={{ width: 24 }} />}
      </View>

      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={list}
          keyExtractor={(i) => i.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          contentContainerStyle={{ padding: spacing.md, gap: 10, paddingBottom: 40 }}
          ListEmptyComponent={<Text style={{ color: colors.textMuted, textAlign: "center", padding: 40 }}>Layihə yoxdur</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`proj-${item.id}`}
              style={styles.card}
              onPress={() => router.push(`/project/${item.id}`)}
            >
              <Text style={styles.pTitle}>{item.title}</Text>
              <Text style={styles.pDesc} numberOfLines={2}>{item.description}</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                {item.budget ? <View style={styles.tag}><Text style={styles.tagT}>Büdcə: {AZN(item.budget)}</Text></View> : null}
                {item.preferred_city ? <View style={styles.tag}><Text style={styles.tagT}>📍 {item.preferred_city}</Text></View> : null}
                <View style={[styles.tag, { backgroundColor: colors.primary }]}><Text style={[styles.tagT, { color: "#fff" }]}>{item.proposals_count} təklif</Text></View>
              </View>
              {isBidder && item.status === "open" && (
                <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                  {hasTemplate && (
                    <TouchableOpacity
                      testID={`easy-${item.id}`}
                      style={[styles.bidBtn, styles.easyBtn]}
                      onPress={() => easyApply(item)}
                      disabled={easyApplying === item.id}
                    >
                      {easyApplying === item.id ? (
                        <ActivityIndicator color={colors.primaryDark} size="small" />
                      ) : (
                        <Text style={[styles.bidBtnText, { color: colors.primaryDark }]}>⚡ Easy Apply</Text>
                      )}
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity testID={`bid-${item.id}`} style={[styles.bidBtn, { flex: 1 }]} onPress={() => setSel(item)}>
                    <Text style={styles.bidBtnText}>Təklif göndər →</Text>
                  </TouchableOpacity>
                </View>
              )}
            </TouchableOpacity>
          )}
        />
      )}

      <Modal visible={modal} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalWrap}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Yeni layihə</Text>
            <TextInput testID="proj-title" style={styles.input} value={title} onChangeText={setTitle} placeholder="Başlıq" placeholderTextColor={colors.textLight} />
            <TextInput testID="proj-desc" style={[styles.input, { minHeight: 80 }]} value={desc} onChangeText={setDesc} placeholder="Təsvir" placeholderTextColor={colors.textLight} multiline />
            <TextInput testID="proj-budget" style={styles.input} value={budget} onChangeText={setBudget} placeholder="Büdcə (AZN)" placeholderTextColor={colors.textLight} keyboardType="numeric" />
            <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModal(false)}><Text style={{ fontWeight: "700" }}>Ləğv et</Text></TouchableOpacity>
              <TouchableOpacity testID="proj-submit" style={styles.saveBtn} onPress={createProject}><Text style={{ color: "#fff", fontWeight: "800" }}>Yarat</Text></TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={!!sel} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalWrap}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Təklif: {sel?.title}</Text>
            <TextInput testID="bid-price" style={styles.input} value={price} onChangeText={setPrice} placeholder="Qiymət (AZN)" placeholderTextColor={colors.textLight} keyboardType="numeric" />
            <TextInput testID="bid-days" style={styles.input} value={days} onChangeText={setDays} placeholder="Neçə günə?" placeholderTextColor={colors.textLight} keyboardType="numeric" />
            <TextInput testID="bid-msg" style={[styles.input, { minHeight: 80 }]} value={msg} onChangeText={setMsg} placeholder="Mesajınız" placeholderTextColor={colors.textLight} multiline />
            <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setSel(null)}><Text style={{ fontWeight: "700" }}>Ləğv et</Text></TouchableOpacity>
              <TouchableOpacity testID="bid-submit" style={styles.saveBtn} onPress={submitProposal}><Text style={{ color: "#fff", fontWeight: "800" }}>Göndər</Text></TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  title: { fontSize: 18, fontWeight: "800", color: colors.primaryDark },
  card: { backgroundColor: "#fff", borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border },
  pTitle: { fontWeight: "800", color: colors.primaryDark, fontSize: 15 },
  pDesc: { color: colors.textMuted, fontSize: 13, marginTop: 4 },
  tag: { backgroundColor: "#F1F5F9", paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full },
  tagT: { fontSize: 11, color: colors.primary, fontWeight: "700" },
  bidBtn: { marginTop: 10, backgroundColor: colors.primary, paddingVertical: 10, borderRadius: radius.sm, alignItems: "center", flex: 1 },
  bidBtnText: { color: "#fff", fontWeight: "800" },
  easyBtn: { backgroundColor: "#FFC107", flex: 1 },
  modalWrap: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, paddingBottom: 40 },
  modalTitle: { fontSize: 18, fontWeight: "800", color: colors.primaryDark, marginBottom: 12 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 14, color: colors.text, backgroundColor: "#fff", marginBottom: 8, textAlignVertical: "top" },
  cancelBtn: { flex: 1, backgroundColor: "#F1F5F9", paddingVertical: 14, borderRadius: radius.md, alignItems: "center" },
  saveBtn: { flex: 2, backgroundColor: colors.primary, paddingVertical: 14, borderRadius: radius.md, alignItems: "center" },
});
