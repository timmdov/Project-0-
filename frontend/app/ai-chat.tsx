import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../src/theme";
import { api } from "../src/api";
import { useAuth } from "../src/AuthContext";

export default function AIChat() {
  const router = useRouter();
  const { user } = useAuth();
  const [msgs, setMsgs] = useState<{ role: "user" | "ai"; text: string }[]>([
    { role: "ai", text: "Salam! Mən Mebelist AI-am. Aksesuar, İKEL MT, kəsim, usta haqqında sual verin." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const sessionId = `u-${user?.id}-1`;

  const suggestions = [
    "2m qarderob üçün neçə menteşə?",
    "İKEL MT soft-close nədir?",
    "Mətbəx üçün MDF qalınlığı?",
  ];

  const send = async (text?: string) => {
    const q = (text || input).trim();
    if (!q || loading) return;
    setInput("");
    setMsgs((m) => [...m, { role: "user", text: q }]);
    setLoading(true);
    try {
      const res = await api<{ reply: string }>("/ai/chat", { method: "POST", body: { session_id: sessionId, message: q } });
      setMsgs((m) => [...m, { role: "ai", text: res.reply }]);
    } catch (e: any) {
      setMsgs((m) => [...m, { role: "ai", text: `Xəta: ${e.message}` }]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 200);
  }, [msgs.length]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={styles.avatar}><Text style={styles.avatarText}>M</Text></View>
          <View>
            <Text style={styles.title}>Mebelist AI</Text>
            <Text style={styles.sub}>Gemini 3 Flash · canlı</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView ref={scrollRef} contentContainerStyle={{ padding: spacing.md, gap: 8 }}>
          {msgs.map((m, i) => (
            <View key={i} style={[styles.msg, m.role === "user" ? styles.msgUser : styles.msgAI]}>
              <Text style={[styles.msgText, m.role === "user" && { color: "#fff" }]}>{m.text}</Text>
            </View>
          ))}
          {loading && <View style={styles.msgAI}><ActivityIndicator color={colors.primary} /></View>}
        </ScrollView>

        {msgs.length <= 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sugRow}>
            {suggestions.map((s) => (
              <TouchableOpacity key={s} testID={`sug-${s.slice(0, 10)}`} style={styles.sug} onPress={() => send(s)}>
                <Text style={styles.sugText}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <View style={styles.inputBar}>
          <TextInput
            testID="ai-input"
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Sualınızı yazın..."
            placeholderTextColor={colors.textLight}
            onSubmitEditing={() => send()}
          />
          <TouchableOpacity testID="ai-send" style={styles.sendBtn} onPress={() => send()} disabled={!input.trim()}>
            <Ionicons name="send" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 12, padding: spacing.md, backgroundColor: colors.primaryDark },
  title: { color: "#fff", fontWeight: "800", fontSize: 16 },
  sub: { color: colors.success, fontSize: 11 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.primaryDark, fontWeight: "900", fontSize: 18 },
  msg: { maxWidth: "82%", padding: 12, borderRadius: radius.lg },
  msgUser: { backgroundColor: colors.primary, alignSelf: "flex-end", borderBottomRightRadius: 4 },
  msgAI: { backgroundColor: "#fff", alignSelf: "flex-start", borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 4 },
  msgText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  sugRow: { paddingHorizontal: spacing.md, gap: 8, paddingVertical: 8 },
  sug: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full },
  sugText: { fontSize: 12, color: colors.primary, fontWeight: "700" },
  inputBar: { flexDirection: "row", gap: 8, padding: spacing.md, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: colors.border },
  input: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.full, paddingHorizontal: 16, paddingVertical: 10, fontSize: 14 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
});
