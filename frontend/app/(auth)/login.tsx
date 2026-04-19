import React, { useState } from "react";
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
import { Link, useRouter } from "expo-router";
import { colors, radius, spacing, LOGO_URL } from "../../src/theme";
import { useAuth } from "../../src/AuthContext";

export default function Login() {
  const [email, setEmail] = useState("customer@mebelustasi.az");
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
        <View style={styles.logoWrap}>
          <Image source={{ uri: LOGO_URL }} style={styles.logo} />
          <Text style={styles.tagline}>Mebel aksesuarları və ustalar bazarı</Text>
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
            style={styles.btn}
            onPress={onLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Daxil ol</Text>
            )}
          </TouchableOpacity>

          <Link href="/(auth)/register" asChild>
            <TouchableOpacity testID="go-register">
              <Text style={styles.link}>
                Hesabınız yoxdur? <Text style={{ color: colors.primary, fontWeight: "700" }}>Qeydiyyat</Text>
              </Text>
            </TouchableOpacity>
          </Link>

          <View style={styles.demoBox}>
            <Text style={styles.demoTitle}>Demo hesablar (parol: Demo123!)</Text>
            <TouchableOpacity testID="demo-customer" onPress={() => fillDemo("customer@mebelustasi.az")}>
              <Text style={styles.demoItem}>• Müştəri: customer@mebelustasi.az</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="demo-master" onPress={() => fillDemo("elmar@mebelustasi.az")}>
              <Text style={styles.demoItem}>• Usta: elmar@mebelustasi.az</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="demo-vendor" onPress={() => fillDemo("ikel@mebelustasi.az")}>
              <Text style={styles.demoItem}>• Mağaza (İKEL MT): ikel@mebelustasi.az</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: "center", padding: spacing.lg, paddingTop: 60 },
  logoWrap: { alignItems: "center", marginBottom: spacing.lg },
  logo: { width: 120, height: 120, resizeMode: "contain" },
  tagline: { color: colors.silverLight, marginTop: 4, fontSize: 13 },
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
