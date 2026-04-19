import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../src/theme";
import { api } from "../src/api";
import { useAuth } from "../src/AuthContext";

export default function MasterPortfolio() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const [bio, setBio] = useState(user?.bio || "");
  const [specInput, setSpecInput] = useState("");
  const [specialties, setSpecialties] = useState<string[]>(user?.specialties || []);
  const [portfolio, setPortfolio] = useState<string[]>(user?.portfolio || []);
  const [avatarUrl, setAvatarUrl] = useState<string>(user?.avatar || "");
  const [newUrl, setNewUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await api("/masters/me", {
        method: "PUT",
        body: { bio, specialties, portfolio, avatar: avatarUrl || undefined },
      });
      await refresh();
      Alert.alert("Yadda saxlanıldı", "Profil uğurla yeniləndi");
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    } finally {
      setSaving(false);
    }
  };

  const addSpec = () => {
    if (!specInput.trim()) return;
    if (specialties.includes(specInput.trim())) return;
    setSpecialties([...specialties, specInput.trim()]);
    setSpecInput("");
  };

  const removeSpec = (s: string) => setSpecialties(specialties.filter((x) => x !== s));

  const addPhoto = () => {
    if (!newUrl.trim()) return;
    if (portfolio.length >= 20) {
      Alert.alert("Limit", "Maksimum 20 şəkil");
      return;
    }
    setPortfolio([...portfolio, newUrl.trim()]);
    setNewUrl("");
  };

  const removePhoto = (i: number) => setPortfolio(portfolio.filter((_, idx) => idx !== i));

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.title}>Portfolio</Text>
        <View style={{ width: 24 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 40 }}>
          <Text style={styles.label}>Avatar URL</Text>
          <TextInput testID="avatar-url" style={styles.input} value={avatarUrl} onChangeText={setAvatarUrl} placeholder="https://..." placeholderTextColor={colors.textLight} />

          <Text style={styles.label}>Haqqımda</Text>
          <TextInput
            testID="bio-input"
            style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]}
            value={bio}
            onChangeText={setBio}
            placeholder="Təcrübəniz, ixtisaslaşma..."
            placeholderTextColor={colors.textLight}
            multiline
          />

          <Text style={styles.label}>İxtisaslar</Text>
          <View style={styles.chipsWrap}>
            {specialties.map((s) => (
              <TouchableOpacity key={s} onPress={() => removeSpec(s)} style={styles.chip}>
                <Text style={styles.chipText}>{s}</Text>
                <Ionicons name="close" size={12} color={colors.primary} />
              </TouchableOpacity>
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput
              testID="spec-input"
              style={[styles.input, { flex: 1 }]}
              value={specInput}
              onChangeText={setSpecInput}
              placeholder="Məs: Mətbəx"
              placeholderTextColor={colors.textLight}
              onSubmitEditing={addSpec}
            />
            <TouchableOpacity testID="add-spec" style={styles.smallBtn} onPress={addSpec}>
              <Ionicons name="add" size={18} color="#fff" />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Portfolio şəkilləri ({portfolio.length}/20)</Text>
          <View style={styles.gallery}>
            {portfolio.map((url, i) => (
              <View key={i} style={styles.galleryItem}>
                <Image source={{ uri: url }} style={styles.galleryImg} />
                <TouchableOpacity style={styles.removePhoto} onPress={() => removePhoto(i)}>
                  <Ionicons name="close-circle" size={22} color={colors.error} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput
              testID="photo-url"
              style={[styles.input, { flex: 1 }]}
              value={newUrl}
              onChangeText={setNewUrl}
              placeholder="Şəkil URL-i yapışdırın"
              placeholderTextColor={colors.textLight}
              onSubmitEditing={addPhoto}
            />
            <TouchableOpacity testID="add-photo" style={styles.smallBtn} onPress={addPhoto}>
              <Ionicons name="add" size={18} color="#fff" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity testID="save-portfolio" style={styles.saveBtn} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Yadda saxla</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
  },
  title: { fontSize: 18, fontWeight: "800", color: colors.primaryDark },
  label: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    marginTop: 14,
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
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#E2E8F0",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  chipText: { fontSize: 12, fontWeight: "700", color: colors.primary },
  smallBtn: {
    width: 46,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  gallery: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 },
  galleryItem: { width: "31%", aspectRatio: 1, position: "relative" },
  galleryImg: { width: "100%", height: "100%", borderRadius: radius.sm, backgroundColor: colors.border },
  removePhoto: { position: "absolute", top: -6, right: -6, backgroundColor: "#fff", borderRadius: 11 },
  saveBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radius.md,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
