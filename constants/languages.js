// constants/languages.js
export const LANGUAGES = {
  fr: {
    code: "fr",
    name: "Français",
    direction: "ltr",
    icon: "🇫🇷",
  },
  en: {
    code: "en",
    name: "English",
    direction: "ltr",
    icon: "🇬🇧",
  },
  ar: {
    code: "ar",
    name: "العربية",
    direction: "rtl",
    icon: "🇸🇦",
  },
  de: {
    code: "de",
    name: "Deutsch",
    direction: "ltr",
    icon: "🇩🇪",
  },
  ru: {
    code: "ru",
    name: "Русский",
    direction: "ltr",
    icon: "🇷🇺",
  },
  it: {
    code: "it",
    name: "Italiano",
    direction: "ltr",
    icon: "🇮🇹",
  },
  es: {
    code: "es",
    name: "Español",
    direction: "ltr",
    icon: "🇪🇸",
  },
  pt: {
    code: "pt",
    name: "Português",
    direction: "ltr",
    icon: "🇵🇹",
  },
  tr: {
    code: "tr",
    name: "Türkçe",
    direction: "ltr",
    icon: "🇹🇷",
  },

  zh: {
    code: "zh",
    name: "中文",
    direction: "ltr",
    icon: "🇨🇳",
  },

  fa: {
    code: "fa",
    name: "فارسی",
    direction: "rtl",
    icon: "🇮🇷",
  },
};

// Liste des langues disponibles (pour les sélecteurs)
export const LANGUAGE_LIST = Object.values(LANGUAGES);

// Langues RTL (pour les styles)
export const RTL_LANGUAGES = ["ar", "fa"];
