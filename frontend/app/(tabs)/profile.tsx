import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../../src/theme";
import { useAuth } from "../../src/AuthContext";
import { useCart } from "../../src/CartContext";

export default function Profile() {
  const { user, logout } = useAuth();
  const { clear } = useCart();
  const router = useRouter();

  const performLogout = async () => {
    await logout();
    clear();
    router.replace("/(auth)/gateway");
  };

  const onLogout = () => {
    if (Platform.OS === "web") {
      // Some embedded webviews don't surface window.confirm; skip dialog and rely on the
      // visual destructive style of the button itself.
      let confirmed = true;
      try {
        if (typeof window !== "undefined" && typeof window.confirm === "function") {
          confirmed = window.confirm("Hesabdan çıxmaq istədiyinizdən əminsiniz?");
        }
      } catch {}
      if (confirmed) performLogout();
      return;
    }
    Alert.alert("Çıxış", "Hesabdan çıxmaq istədiyinizdən əminsiniz?", [
      { text: "Ləğv et", style: "cancel" },
      { text: "Çıxış", style: "destructive", onPress: performLogout },
    ]);
  };

  if (!user) return null;

  const role = user.role;
  const roleLabel =
    role === "customer" ? "Müştəri" :
    role === "master" ? "Usta" :
    role === "vendor" || role === "supplier" ? "Satıcı" :
    role === "sex" ? "Sex / CNC" :
    role === "factory" ? "Fabrik" :
    role === "designer" ? "Dizayner" :
    role === "technician" ? "Texnik" : "Admin";

  // Workshop mode — XL buttons for dusty environments (sex + factory)
  const workshop = role === "sex" || role === "factory";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.header}>
          <View style={styles.avatarWrap}>
            {user.avatar ? (
              <Image source={{ uri: user.avatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { alignItems: "center", justifyContent: "center" }]}>
                <Text style={{ color: "#fff", fontSize: 32, fontWeight: "800" }}>
                  {user.name.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            {user.verified ? (
              <View style={styles.verifiedDot}>
                <Ionicons name="checkmark" size={14} color="#fff" />
              </View>
            ) : null}
          </View>
          <Text style={styles.name}>{user.name}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>{roleLabel}</Text>
          </View>
          <Text style={styles.email}>{user.email}</Text>
          {user.city ? <Text style={styles.city}>📍 {user.city}</Text> : null}
        </View>

        {/* Role-specific dashboard cards */}
        {(role === "vendor" || role === "supplier") && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Satıcı paneli</Text>
            <MenuItem
              testID="vendor-products"
              icon="cube-outline"
              label="Məhsullarım (CRUD ⚡)"
              desc="Əlavə · Redaktə · Sil · Endirim faizi"
              onPress={() => router.push("/vendor/products")}
            />
            <MenuItem
              testID="vendor-orders"
              icon="receipt-outline"
              label="Gələn sifarişlər"
              desc="Ödənişi və çatdırılmanı izlə"
              onPress={() => router.push("/orders")}
            />
          </View>
        )}

        {(role === "master" || role === "designer") && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{role === "designer" ? "Dizayner paneli" : "Usta paneli"}</Text>
            <MenuItem
              testID="master-portfolio"
              icon="images-outline"
              label="Portfoliom"
              desc="İş şəkillərini yüklə"
              onPress={() => router.push("/master-portfolio")}
            />
            <MenuItem
              testID="master-quotes"
              icon="chatbubbles-outline"
              label="Gələn sorğular"
              desc="Müştəri sitat istəkləri"
              onPress={() => router.push("/quotes")}
            />
            <MenuItem
              testID="master-b2b"
              icon="construct-outline"
              label="B2B Mağaza"
              desc="Aksesuarları endirimlə al"
              onPress={() => router.push("/(tabs)/catalog")}
            />
            <MenuItem
              testID="easy-apply-tpl"
              icon="flash-outline"
              label="Easy Apply ⚡ Şablonu"
              desc="Bir toxunuşla tender təklifləri üçün şablon"
              onPress={() => router.push("/easy-apply-template")}
            />
            <MenuItem
              testID="configurator-link"
              icon="cube-outline"
              label="Master-Tech Configurator"
              desc="Kabinet → BOM + Cut-list + Çertyoj"
              onPress={() => router.push("/configurator")}
            />
            <MenuItem
              testID="blum-tools-link"
              icon="library-outline"
              label="Blum Master Tools"
              desc="Texniki şablonlar və quraşdırma videoları"
              onPress={() => router.push("/blum-tools")}
            />
          </View>
        )}

        {workshop && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{role === "sex" ? "Sex paneli" : "Fabrik paneli"} — İri düymələr</Text>
            <WorkshopBtn
              testID="ws-orders"
              icon="receipt-outline"
              label="GƏLƏN SİFARİŞLƏR"
              onPress={() => router.push("/orders")}
            />
            <WorkshopBtn
              testID="ws-profile"
              icon="person-outline"
              label="PROFİLİMİ REDAKTƏ ET"
              onPress={() => router.push("/master-portfolio")}
            />
            <WorkshopBtn
              testID="ws-catalog"
              icon="storefront-outline"
              label="MATERİAL AL"
              onPress={() => router.push("/(tabs)/catalog")}
            />
          </View>
        )}

        {role === "technician" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Texnik paneli</Text>
            <MenuItem testID="tech-profile" icon="person-outline" label="Profilim"
              desc="İxtisas, qiymət, şəhər" onPress={() => router.push("/master-portfolio")} />
            <MenuItem testID="tech-requests" icon="chatbubbles-outline" label="Sorğular"
              desc="Gələn iş müraciətləri" onPress={() => router.push("/quotes")} />
          </View>
        )}

        {role === "customer" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Hesabım</Text>
            <MenuItem
              testID="my-orders"
              icon="receipt-outline"
              label="Sifarişlərim"
              desc="Keçmiş və aktiv sifarişlər"
              onPress={() => router.push("/orders")}
            />
            <MenuItem
              testID="my-quotes"
              icon="chatbubbles-outline"
              label="Sitat istəklərim"
              desc="Ustalara göndərilmiş sorğular"
              onPress={() => router.push("/quotes")}
            />
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mobilio Hub</Text>
          <MenuItem testID="hub-all-sex" icon="cut-outline" label="Sex / CNC tap"
            desc="Kəsim və kənar yapışdırma sexləri" onPress={() => router.push("/directory/sex")} />
          <MenuItem testID="hub-all-factory" icon="business-outline" label="Fabrik tap"
            desc="Böyük tirajlı istehsalçılar" onPress={() => router.push("/directory/factory")} />
          <MenuItem testID="hub-all-technician" icon="build-outline" label="Texnik tap"
            desc="Maşın təmir və quraşdırma" onPress={() => router.push("/directory/technician")} />
          <MenuItem testID="hub-all-designer" icon="color-palette-outline" label="Dizayner tap"
            desc="3D render və layihələndirmə" onPress={() => router.push("/directory/designer")} />
        </View>

        <View style={styles.section}>
          <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mobilio</Text>
          <MenuItem
            testID="loyalty-link"
            icon="ribbon-outline"
            label="Mobilio Xalları"
            desc="Sadiq Usta proqramı + referal"
            onPress={() => router.push("/loyalty")}
          />
          <MenuItem
            testID="notifications-link"
            icon="notifications-outline"
            label="Bildirişlər"
            desc="Tender, çatdırılma, xatırlatmalar"
            onPress={() => router.push("/notifications")}
          />
          <MenuItem
            testID="help-link"
            icon="help-circle-outline"
            label="Mobilio Bələdçisi"
            desc="Yardım, FAQ, 24/7 dəstək"
            onPress={() => router.push("/help")}
          />
        </View>

        <TouchableOpacity testID="logout-btn" style={styles.logoutBtn} onPress={onLogout}>
            <Ionicons name="log-out-outline" size={20} color={colors.error} />
            <Text style={styles.logoutText}>Çıxış</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function MenuItem({ testID, icon, label, desc, onPress }: any) {
  return (
    <TouchableOpacity testID={testID} style={styles.menuItem} onPress={onPress}>
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuLabel}>{label}</Text>
        <Text style={styles.menuDesc}>{desc}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textLight} />
    </TouchableOpacity>
  );
}

function WorkshopBtn({ testID, icon, label, onPress }: any) {
  return (
    <TouchableOpacity testID={testID} style={styles.workshopBtn} onPress={onPress}>
      <Ionicons name={icon} size={32} color="#fff" />
      <Text style={styles.workshopBtnText}>{label}</Text>
      <Ionicons name="chevron-forward" size={28} color="#fff" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    alignItems: "center",
    paddingVertical: spacing.xl,
    backgroundColor: colors.primaryDark,
  },
  avatarWrap: { position: "relative" },
  avatar: { width: 90, height: 90, borderRadius: 45, backgroundColor: colors.primaryLight },
  verifiedDot: {
    position: "absolute",
    bottom: 2,
    right: 2,
    backgroundColor: colors.success,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.primaryDark,
  },
  name: { color: "#fff", fontSize: 20, fontWeight: "800", marginTop: 12 },
  roleBadge: {
    backgroundColor: colors.silver,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.full,
    marginTop: 6,
  },
  roleBadgeText: { color: colors.primaryDark, fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  email: { color: colors.silverLight, marginTop: 8, fontSize: 13 },
  city: { color: colors.silverLight, fontSize: 12, marginTop: 2 },
  section: { padding: spacing.md },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#fff",
    borderRadius: radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { fontWeight: "700", color: colors.primaryDark, fontSize: 14 },
  menuDesc: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logoutText: { color: colors.error, fontWeight: "700" },
  workshopBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    backgroundColor: colors.primary,
    paddingVertical: 22,
    paddingHorizontal: 18,
    borderRadius: 16,
    marginBottom: 12,
  },
  workshopBtnText: {
    flex: 1,
    color: "#fff",
    fontWeight: "900",
    fontSize: 17,
    letterSpacing: 0.5,
  },
});
