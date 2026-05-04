import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Modal } from "react-native";
import { useI18n, Lang } from "../src/I18nContext";
import { colors, radius } from "../src/theme";

const FLAGS: Record<Lang, string> = { az: "🇦🇿", en: "🇬🇧", ru: "🇷🇺" };
const NAMES: Record<Lang, string> = { az: "AZ", en: "EN", ru: "RU" };

export default function LanguageSwitch({ inverse = false }: { inverse?: boolean }) {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <TouchableOpacity testID="lang-switch" style={[styles.btn, inverse && styles.btnInverse]} onPress={() => setOpen(true)}>
        <Text style={styles.flag}>{FLAGS[lang]}</Text>
        <Text style={[styles.label, inverse && { color: "#fff" }]}>{NAMES[lang]}</Text>
      </TouchableOpacity>
      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.menu}>
            {(Object.keys(FLAGS) as Lang[]).map((l) => (
              <TouchableOpacity key={l} testID={`lang-${l}`} style={[styles.menuItem, lang === l && styles.menuItemActive]} onPress={() => { setLang(l); setOpen(false); }}>
                <Text style={styles.flag}>{FLAGS[l]}</Text>
                <Text style={[styles.label, lang === l && { color: colors.primary }]}>{NAMES[l]}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  btn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: "rgba(0,0,0,0.05)", borderRadius: radius.full },
  btnInverse: { backgroundColor: "rgba(255,255,255,0.15)" },
  flag: { fontSize: 14 },
  label: { color: colors.primaryDark, fontWeight: "800", fontSize: 11, letterSpacing: 0.5 },
  backdrop: { flex: 1, justifyContent: "flex-start", alignItems: "flex-end", paddingTop: 90, paddingRight: 16, backgroundColor: "rgba(0,0,0,0.3)" },
  menu: { backgroundColor: "#fff", borderRadius: radius.lg, padding: 6, minWidth: 110, shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 },
  menuItem: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: radius.md },
  menuItemActive: { backgroundColor: "#F1F5F9" },
});
