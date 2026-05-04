import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Lang = "az" | "en" | "ru";

const dict = {
  // Common UI
  search: { az: "Axtarış", en: "Search", ru: "Поиск" },
  searchFilter: { az: "Axtarış filtri", en: "Search Filter", ru: "Фильтр поиска" },
  cancel: { az: "Ləğv et", en: "Cancel", ru: "Отмена" },
  save: { az: "Saxla", en: "Save", ru: "Сохранить" },
  delete: { az: "Sil", en: "Delete", ru: "Удалить" },
  edit: { az: "Redaktə et", en: "Edit", ru: "Редактировать" },
  add: { az: "Əlavə et", en: "Add", ru: "Добавить" },
  loading: { az: "Yüklənir...", en: "Loading...", ru: "Загрузка..." },
  empty: { az: "Boşdur", en: "Empty", ru: "Пусто" },
  // Delivery
  deliveryFee: { az: "Çatdırılma haqqı", en: "Delivery Fee", ru: "Стоимость доставки" },
  estimatedTime: { az: "Təxmini vaxt", en: "Estimated Time", ru: "Примерное время" },
  orderNow: { az: "Sifariş et", en: "Order Now", ru: "Заказать" },
  // Catalog
  discount: { az: "Endirim", en: "Discount", ru: "Скидка" },
  inStock: { az: "Stokda var", en: "In Stock", ru: "В наличии" },
  outOfStock: { az: "Stokda yoxdur", en: "Out of Stock", ru: "Нет в наличии" },
  brand: { az: "Brend", en: "Brand", ru: "Бренд" },
  category: { az: "Kateqoriya", en: "Category", ru: "Категория" },
  priceRange: { az: "Qiymət aralığı", en: "Price Range", ru: "Диапазон цен" },
  // Vendor
  myProducts: { az: "Məhsullarım", en: "My Products", ru: "Мои товары" },
  addProduct: { az: "Məhsul əlavə et", en: "Add Product", ru: "Добавить товар" },
  editProduct: { az: "Məhsulu redaktə et", en: "Edit Product", ru: "Редактировать товар" },
  productName: { az: "Məhsul adı", en: "Product Name", ru: "Название товара" },
  regularPrice: { az: "Adi qiymət", en: "Regular Price", ru: "Обычная цена" },
  salePrice: { az: "Endirimli qiymət", en: "Sale Price", ru: "Цена со скидкой" },
  stock: { az: "Stok", en: "Stock", ru: "Запас" },
  description: { az: "Təsvir", en: "Description", ru: "Описание" },
  // Master
  tier: { az: "Səviyyə", en: "Tier", ru: "Уровень" },
  badges: { az: "Nişanlar", en: "Badges", ru: "Значки" },
  rating: { az: "Reytinq", en: "Rating", ru: "Рейтинг" },
  reviews: { az: "Rəylər", en: "Reviews", ru: "Отзывы" },
  projectsDone: { az: "Tamamlanmış", en: "Projects Done", ru: "Завершено проектов" },
  perks: { az: "İmtiyazlar", en: "Perks", ru: "Привилегии" },
} as const;

export type TKey = keyof typeof dict;

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: TKey) => string;
};
const C = createContext<Ctx>({ lang: "az", setLang: () => {}, t: (k) => k });

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("az");
  useEffect(() => { (async () => {
    const saved = await AsyncStorage.getItem("mu_lang");
    if (saved === "az" || saved === "en" || saved === "ru") setLangState(saved);
  })(); }, []);
  const setLang = (l: Lang) => { setLangState(l); AsyncStorage.setItem("mu_lang", l).catch(() => {}); };
  const t = (k: TKey) => dict[k]?.[lang] ?? k;
  return <C.Provider value={{ lang, setLang, t }}>{children}</C.Provider>;
}
export const useI18n = () => useContext(C);
