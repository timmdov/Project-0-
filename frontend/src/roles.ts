export const ROLE_META: Record<string, { label: string; short: string; icon: string; desc: string }> = {
  customer:   { label: "Müştəri",    short: "Müştəri",  icon: "person-outline",       desc: "Sifariş ver, usta tut" },
  master:     { label: "Usta",       short: "Usta",     icon: "hammer-outline",       desc: "İş qəbul et, material al" },
  supplier:   { label: "Satıcı",     short: "Satıcı",   icon: "storefront-outline",   desc: "Aksesuar, MDF, ağac sat" },
  sex:        { label: "Sex / CNC",  short: "Sex",      icon: "cut-outline",          desc: "Kəsim və kənar yapışdırma" },
  factory:    { label: "Fabrik",     short: "Fabrik",   icon: "business-outline",     desc: "Böyük tirajlı istehsal" },
  designer:   { label: "Dizayner",   short: "Dizayner", icon: "color-palette-outline",desc: "3D render, layihə" },
  technician: { label: "Texnik",     short: "Texnik",   icon: "build-outline",        desc: "Maşın quraşdırma, təmir" },
};

export const SUPPLIER_TYPE_META: Record<string, { label: string; icon: string }> = {
  accessories:  { label: "Aksesuar (İKEL, menteşə, dəstək)", icon: "construct-outline" },
  mdf_laminate: { label: "MDF / Laminat",                     icon: "layers-outline" },
  wood_timber:  { label: "Ağac / Taxta",                      icon: "leaf-outline" },
};

export const SERVICE_LABELS: Record<string, string> = {
  cutting: "Kəsim",
  edge_banding: "Kənar yapışdırma",
  drilling: "Deşik açılması",
};

export const CAPACITY_LABELS: Record<string, string> = {
  small: "Kiçik",
  medium: "Orta",
  large: "Böyük",
};
