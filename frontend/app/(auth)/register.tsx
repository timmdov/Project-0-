import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../../src/theme";
import { useAuth, Role, SupplierType } from "../../src/AuthContext";
import { ROLE_META, SUPPLIER_TYPE_META } from "../../src/roles";

const ROLE_ORDER: Role[] = ["customer", "master", "supplier", "sex", "factory", "designer", "technician"];
const CITIES = ["Bakı", "Sumqayıt", "Gəncə", "Şəki", "Mingəçevir", "Naxçıvan"];

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [supplierType, setSupplierType] = useState<SupplierType>("accessories");
  const [city, setCity] = useState("Bakı");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const { register } = useAuth();

  const onSubmit = async () => {
    setErr(null);
    if (!name.trim() || !email.trim() || password.length < 6) {
      setErr("Ad, email və ən az 6 simvollu parol daxil edin");
      return;
    }
    setLoading(true);
    try {
      const body: any = {
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        phone: phone.trim() || undefined,
        city,
      };
      if (role === "supplier") body.supplier_type = supplierType;
      await register(body);
      router.replace("/(tabs)/home");
    } catch (e: any) {
      setErr(e.message || "Qeydiyyat uğursuz");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.h1}>Qeydiyyat</Text>
        <Text style={styles.sub}>Mebel Hub Azerbaijan-a qoşulun</Text>

        <Text style={styles.label}>Kim olaraq qoşulursunuz?</Text>
        <View style={styles.rolesGrid}>
          {ROLE_ORDER.map((r) => {
            const meta = ROLE_META[r];
            const active = role === r;
            return (
              <TouchableOpacity
                key={r}
                testID={`role-${r}`}
                onPress={() => setRole(r)}
                style={[styles.roleCard, active && styles.roleCardActive]}
              >
                <Ionicons name={meta.icon as any} size={22} color={active ? "#fff" : colors.primary} />
                <Text style={[styles.roleLabel, active && { color: "#fff" }]}>{meta.label}</Text>
                <Text style={[styles.roleDesc, active && { color: "#CBD5E1" }]} numberOfLines={2}>{meta.desc}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {role === "supplier" && (
          <>
            <Text style={styles.label}>Satıcı növü</Text>
            {(Object.keys(SUPPLIER_TYPE_META) as SupplierType[]).map((t) => (
              <TouchableOpacity
                key={t}
                testID={`stype-${t}`}
                onPress={() => setSupplierType(t)}
                style={[styles.stypeRow, supplierType === t && styles.stypeRowActive]}
              >
                <Ionicons
                  name={SUPPLIER_TYPE_META[t].icon as any}
                  size={18}
                  color={supplierType === t ? "#fff" : colors.primary}
                />
                <Text style={[styles.stypeText, supplierType === t && { color: "#fff" }]}>
                  {SUPPLIER_TYPE_META[t].label}
                </Text>
              </TouchableOpacity>
            ))}
          </>
        )}

        <Text style={styles.label}>{role === "supplier" || role === "factory" ? "Şirkət / Mağaza adı" : "Ad Soyad"}</Text>
        <TextInput
          testID="reg-name"
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder={role === "supplier" ? "Məs: Bakı Mebel MMC" : "Məs: Elnur Quliyev"}
          placeholderTextColor={colors.textLight}
        />

        <Text style={styles.label}>Email</Text>
        <TextInput
          testID="reg-email"
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="sizin@email.az"
          placeholderTextColor={colors.textLight}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Parol (ən az 6 simvol)</Text>
        <TextInput
          testID="reg-password"
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          placeholderTextColor={colors.textLight}
          secureTextEntry
        />

        <Text style={styles.label}>Telefon / WhatsApp</Text>
        <TextInput
          testID="reg-phone"
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="+994 50 123 45 67"
          placeholderTextColor={colors.textLight}
          keyboardType="phone-pad"
        />

        <Text style={styles.label}>Şəhər</Text>
        <View style={styles.chipsRow}>
          {CITIES.map((c) => (
            <TouchableOpacity
              key={c}
              testID={`city-${c}`}
              onPress={() => setCity(c)}
              style={[styles.chip, city === c && styles.chipActive]}
            >
              <Text style={[styles.chipText, city === c && { color: "#fff" }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {err ? <Text style={styles.error}>{err}</Text> : null}

        <TouchableOpacity
          testID="reg-submit"
          style={styles.btn}
          onPress={onSubmit}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Qeydiyyatdan keç</Text>}
        </TouchableOpacity>

        <Link href="/(auth)/login" asChild>
          <TouchableOpacity testID="go-login">
            <Text style={styles.link}>
              Hesabınız var? <Text style={{ color: colors.primary, fontWeight: "700" }}>Daxil ol</Text>
            </Text>
          </TouchableOpacity>
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, paddingTop: 60, paddingBottom: 60 },
  h1: { fontSize: 28, fontWeight: "800", color: colors.primaryDark },
  sub: { color: colors.textMuted, marginTop: 4, marginBottom: spacing.lg },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
    marginTop: spacing.md,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  rolesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  roleCard: {
    width: "31%",
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 10,
    backgroundColor: "#fff",
    minHeight: 90,
  },
  roleCardActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  roleLabel: { fontWeight: "800", color: colors.primaryDark, fontSize: 13, marginTop: 6 },
  roleDesc: { fontSize: 10, color: colors.textMuted, marginTop: 2 },
  stypeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 6,
    backgroundColor: "#fff",
  },
  stypeRowActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  stypeText: { fontWeight: "700", color: colors.primaryDark, fontSize: 13, flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    fontSize: 15,
    color: colors.text,
    backgroundColor: "#fff",
  },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#fff",
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13, fontWeight: "600" },
  btn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: spacing.xl,
  },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  link: { textAlign: "center", marginTop: spacing.md, color: colors.textMuted },
  error: { color: colors.error, marginTop: spacing.sm, textAlign: "center" },
});
