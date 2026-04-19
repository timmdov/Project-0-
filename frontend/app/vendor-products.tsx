import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../src/theme";
import { api } from "../src/api";
import { useAuth } from "../src/AuthContext";

export default function VendorProducts() {
  const router = useRouter();
  const { user } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  // form state
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [sku, setSku] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [boxPrice, setBoxPrice] = useState("");
  const [boxQty, setBoxQty] = useState("");
  const [stock, setStock] = useState("");
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const p = await api<any[]>("/products", { params: { vendor_id: user.id, limit: 200 } });
      setList(p);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName(""); setCategory(""); setBrand(user?.vendor_name === "İKEL MT" ? "İKEL MT" : "");
    setSku(""); setUnitPrice(""); setBoxPrice(""); setBoxQty(""); setStock(""); setDesc("");
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    setName(p.name); setCategory(p.category); setBrand(p.brand); setSku(p.sku);
    setUnitPrice(String(p.unit_price));
    setBoxPrice(p.box_price ? String(p.box_price) : "");
    setBoxQty(p.box_quantity ? String(p.box_quantity) : "");
    setStock(String(p.stock)); setDesc(p.description || "");
    setModalOpen(true);
  };

  const save = async () => {
    if (!name.trim() || !brand.trim() || !category.trim() || !sku.trim() || !unitPrice) {
      Alert.alert("Xəta", "Ad, brend, kateqoriya, SKU və qiymət məcburidir");
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        category: category.trim(),
        brand: brand.trim(),
        sku: sku.trim(),
        unit_price: parseFloat(unitPrice),
        box_price: boxPrice ? parseFloat(boxPrice) : undefined,
        box_quantity: boxQty ? parseInt(boxQty) : undefined,
        stock: stock ? parseInt(stock) : 0,
        description: desc.trim() || undefined,
      };
      if (editing) {
        await api(`/products/${editing.id}`, { method: "PUT", body });
      } else {
        await api("/products", { method: "POST", body });
      }
      setModalOpen(false);
      load();
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    } finally {
      setSaving(false);
    }
  };

  const del = (p: any) => {
    Alert.alert("Silinsin?", `${p.name} silinsin?`, [
      { text: "Ləğv et", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/products/${p.id}`, { method: "DELETE" });
            load();
          } catch (e: any) {
            Alert.alert("Xəta", e.message);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.title}>Məhsullarım</Text>
        <TouchableOpacity testID="add-product-btn" onPress={openCreate}>
          <Ionicons name="add-circle" size={30} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.md, gap: 10, paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={{ alignItems: "center", padding: 40 }}>
              <Text style={{ color: colors.textMuted }}>Məhsul yoxdur</Text>
              <TouchableOpacity onPress={openCreate} style={[styles.addBig, { marginTop: 16 }]}>
                <Text style={styles.addBigText}>+ Yeni məhsul əlavə et</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.row} testID={`vp-${item.id}`}>
              {item.image ? <Image source={{ uri: item.image }} style={styles.img} /> : <View style={styles.img} />}
              <View style={{ flex: 1 }}>
                <Text style={styles.brand}>{item.brand}</Text>
                <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
                <Text style={styles.meta}>SKU: {item.sku} · Stok: {item.stock}</Text>
                <Text style={styles.price}>{AZN(item.unit_price)}</Text>
              </View>
              <View style={{ gap: 8 }}>
                <TouchableOpacity testID={`edit-${item.id}`} onPress={() => openEdit(item)} style={styles.iconBtn}>
                  <Ionicons name="create-outline" size={18} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity testID={`del-${item.id}`} onPress={() => del(item)} style={styles.iconBtn}>
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      <Modal visible={modalOpen} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalWrap}
        >
          <View style={styles.modalCard}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={styles.modalTitle}>{editing ? "Məhsulu redaktə et" : "Yeni məhsul"}</Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ marginTop: 12 }}>
              <Field label="Ad" testID="f-name" value={name} setValue={setName} />
              <Field label="Kateqoriya (məs: Menteşələr)" testID="f-cat" value={category} setValue={setCategory} />
              <Field label="Brend" testID="f-brand" value={brand} setValue={setBrand} />
              <Field label="SKU" testID="f-sku" value={sku} setValue={setSku} />
              <Field label="Ədəd qiyməti (AZN)" testID="f-price" value={unitPrice} setValue={setUnitPrice} keyboardType="numeric" />
              <Field label="Qutu qiyməti (istəyə bağlı)" testID="f-bp" value={boxPrice} setValue={setBoxPrice} keyboardType="numeric" />
              <Field label="Qutuda ədəd (istəyə bağlı)" testID="f-bq" value={boxQty} setValue={setBoxQty} keyboardType="numeric" />
              <Field label="Stok" testID="f-stock" value={stock} setValue={setStock} keyboardType="numeric" />
              <Field label="Təsvir" testID="f-desc" value={desc} setValue={setDesc} multiline />

              <TouchableOpacity testID="save-product" style={styles.saveBtn} onPress={save} disabled={saving}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Yadda saxla</Text>}
              </TouchableOpacity>
              <View style={{ height: 40 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function Field({ label, value, setValue, multiline, keyboardType, testID }: any) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        testID={testID}
        style={[styles.input, multiline && { minHeight: 70, textAlignVertical: "top" }]}
        value={value}
        onChangeText={setValue}
        multiline={multiline}
        keyboardType={keyboardType}
        placeholderTextColor={colors.textLight}
      />
    </View>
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
  row: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  img: { width: 70, height: 70, borderRadius: radius.sm, backgroundColor: colors.border },
  brand: { fontSize: 10, fontWeight: "800", color: colors.textMuted, letterSpacing: 0.5 },
  name: { fontSize: 14, fontWeight: "700", color: colors.primaryDark, marginTop: 2 },
  meta: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  price: { color: colors.primary, fontWeight: "800", marginTop: 4 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  addBig: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  addBigText: { color: "#fff", fontWeight: "700" },
  modalWrap: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  modalCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.lg,
    maxHeight: "90%",
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: colors.primaryDark },
  label: { fontSize: 11, fontWeight: "800", color: colors.textMuted, marginBottom: 5, textTransform: "uppercase", letterSpacing: 0.5 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 14,
    color: colors.text,
    backgroundColor: "#fff",
  },
  saveBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radius.md,
    alignItems: "center",
    marginTop: 12,
  },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
