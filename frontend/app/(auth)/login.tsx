import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Link, useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, LOGO_URL } from "../../src/theme";
import { useAuth } from "../../src/AuthContext";

const GATEWAY_META: Record<string, { label: string; tag: string; demos: { label: string; email: string }[]; accent: string }> = {
  customer: {
    label: "Customer Gateway",
    tag: "Müştəri girişi",
    accent: "#0EA5E9",
    demos: [
      { label: "Müştəri", email: "customer@mebelustasi.az" },
    ],
  },
  pro: {
    label: "Pro Panel",
    tag: "Usta · Sex · Dizayner · Texnik",
    accent: "#D4AF37",
    demos: [
      { label: "Usta (Elmar)", email: "elmar@mebelustasi.az" },
      { label: "Usta (Kamran)", email: "kamran@mebelustasi.az" },
      { label: "Sex / CNC", email: "cnc-sabunchu@mebelustasi.az" },
      { label: "Dizayner", email: "aytən-design@mebelustasi.az" },
      { label: "Texnik", email: "tech-vugar@mebelustasi.az" },
    ],
  },
  b2b: {
    label: "B2B Panel",
    tag: "Satıcı · Fabrik · Vendor",
    accent: "#10B981",
    demos: [
      { label: "İKEL MT (Aksesuar)", email: "ikel@mebelustasi.az" },
      { label: "Azər MDF Import", email: "mdf@mebelustasi.az" },
      { label: "AzNav Mebel Fabriki", email: "aznav-factory@mebelustasi.az" },
    ],
  },
};

export default function Login() {
  const params = useLocalSearchParams<{ gateway?: string }>();
  const gateway = (params?.gateway as string) || "customer";
  const meta = GATEWAY_META[gateway] || GATEWAY_META.customer;

  const initialEmail = useMemo(() => meta.demos[0]?.email || "customer@mebelustasi.az", [gateway]);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("Demo123!");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const { login } = useAuth();

  const onLogin = async () => {
    setErr(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/(tabs)/home");
    } catch (e: any) {
      setErr(e.message || "Giriş uğursuz oldu");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (em: string) => {
    setEmail(em);
    setPassword("Demo123!");
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.primaryDark }}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <TouchableOpacity testID="back-to-gw" onPress={() => router.replace("/(auth)/gateway")} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={20} color="#fff" />
          <Text style={styles.backTxt}>Portal seçimi</Text>
        </TouchableOpacity>

        <View style={styles.logoWrap}>
          <Image source={{ uri: LOGO_URL }} style={styles.logo} />
          <Text style={styles.brand}>Mobilio</Text>
          <View style={[styles.gwBadge, { backgroundColor: meta.accent + "33", borderColor: meta.accent }]}>
            <Text style={[styles.gwBadgeText, { color: meta.accent }]}>{meta.label}</Text>
          </View>
          <Text style={styles.tagline}>{meta.tag}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.h1}>Xoş gəldiniz</Text>
          <Text style={styles.sub}>Hesabınıza daxil olun</Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            testID="login-email"
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="sizin@email.az"
            placeholderTextColor={colors.textLight}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.label}>Parol</Text>
          <TextInput
            testID="login-password"
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor={colors.textLight}
            secureTextEntry
          />

          {err ? <Text style={styles.error}>{err}</Text> : null}

          <TouchableOpacity
            testID="login-submit"
            style={[styles.btn, { backgroundColor: meta.accent }]}
            onPress={onLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Daxil ol</Text>
            )}
          </TouchableOpacity>

          <Link href={{ pathname: "/(auth)/register", params: { gateway } } as any} asChild>
            <TouchableOpacity testID="go-register">
              <Text style={styles.link}>
                Hesabınız yoxdur? <Text style={{ color: meta.accent, fontWeight: "700" }}>Qeydiyyat</Text>
              </Text>
            </TouchableOpacity>
          </Link>

          <View style={styles.demoBox}>
            <Text style={styles.demoTitle}>{meta.label} demo hesablar (parol: Demo123!)</Text>
            {meta.demos.map((d) => (
              <TouchableOpacity key={d.email} testID={`demo-${d.email}`} onPress={() => fillDemo(d.email)}>
                <Text style={styles.demoItem}>• {d.label}: {d.email}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: "center", padding: spacing.lg, paddingTop: 60 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 8 },
  backTxt: { color: "#fff", opacity: 0.85, fontWeight: "600" },
  logoWrap: { alignItems: "center", marginBottom: spacing.lg },
  logo: { width: 90, height: 90, resizeMode: "contain" },
  brand: { fontSize: 28, fontWeight: "900", color: "#fff", letterSpacing: 0.5, marginTop: 4 },
  gwBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1, marginTop: 8 },
  gwBadgeText: { fontSize: 11, fontWeight: "800" },
  tagline: { color: colors.silverLight, marginTop: 6, fontSize: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 6,
  },
  h1: { fontSize: 24, fontWeight: "800", color: colors.primaryDark },
  sub: { color: colors.textMuted, marginTop: 4, marginBottom: spacing.lg },
  label: { fontSize: 12, fontWeight: "700", color: colors.textMuted, marginTop: spacing.md, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    fontSize: 15,
    color: colors.text,
    backgroundColor: "#fff",
  },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  link: { textAlign: "center", marginTop: spacing.md, color: colors.textMuted },
  error: { color: colors.error, marginTop: spacing.sm, textAlign: "center" },
  demoBox: { marginTop: spacing.lg, padding: spacing.md, borderRadius: radius.md, backgroundColor: "#F1F5F9" },
  demoTitle: { fontWeight: "700", color: colors.primaryDark, marginBottom: 6, fontSize: 12 },
  demoItem: { color: colors.textMuted, fontSize: 12, paddingVertical: 2 },
});
