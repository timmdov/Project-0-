import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../src/AuthContext";
import { CartProvider } from "../src/CartContext";
import { I18nProvider } from "../src/I18nContext";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AuthProvider>
          <CartProvider>
            <StatusBar style="light" />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="product/[id]" options={{ presentation: "card" }} />
              <Stack.Screen name="master/[id]" options={{ presentation: "card" }} />
              <Stack.Screen name="directory/[role]" options={{ presentation: "card" }} />
              <Stack.Screen name="checkout" />
              <Stack.Screen name="orders" />
              <Stack.Screen name="vendor-products" />
              <Stack.Screen name="master-portfolio" />
              <Stack.Screen name="quotes" />
              <Stack.Screen name="blum-tools" options={{ presentation: "card" }} />
              <Stack.Screen name="easy-apply-template" options={{ presentation: "card" }} />
              <Stack.Screen name="configurator" options={{ presentation: "card" }} />
              <Stack.Screen name="notifications" options={{ presentation: "card" }} />
              <Stack.Screen name="loyalty" options={{ presentation: "card" }} />
              <Stack.Screen name="help" options={{ presentation: "card" }} />
              <Stack.Screen name="vendor/products" options={{ presentation: "card" }} />
            </Stack>
          </CartProvider>
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
