import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import fr from "./assets/i18n/fr.json";
import en from "./assets/i18n/en.json";
import ar from "./assets/i18n/ar.json";
import de from "./assets/i18n/de.json";
import ru from "./assets/i18n/ru.json";
import it from "./assets/i18n/it.json";
import es from "./assets/i18n/es.json";
import pt from "./assets/i18n/pt.json";
import tr from "./assets/i18n/tr.json";
import fa from "./assets/i18n/fa.json";
import zh from "./assets/i18n/zh.json";

const resources = {
  fr: { translation: fr },
  en: { translation: en },
  ar: { translation: ar },
  de: { translation: de },
  ru: { translation: ru },
  it: { translation: it },
  es: { translation: es },
  pt: { translation: pt },
  tr: { translation: tr },
  fa: { translation: fa },
  zh: { translation: zh },
};

// --- Outils pour détecter et loguer les traductions manquantes par langue ---
const isObject = (v) => v && typeof v === "object" && !Array.isArray(v);

// { fr: Set(['welcome', 'home.title']), de: Set([...]), ... }
const missingTranslationsByLang = {};

const recordMissingKey = (lang, keyPath) => {
  if (!missingTranslationsByLang[lang]) {
    missingTranslationsByLang[lang] = new Set();
  }
  missingTranslationsByLang[lang].add(keyPath);
};

// Parcourt l'objet anglais et copie les clés manquantes dans les autres langues
// en enregistrant la liste des clés à traduire.
const fillMissingKeys = (from, to, basePath = "", lang) => {
  const target = isObject(to) ? { ...to } : {};
  Object.keys(from || {}).forEach((k) => {
    const fv = from[k];
    const tv = target[k];
    const currentPath = basePath ? `${basePath}.${k}` : k;

    if (isObject(fv)) {
      target[k] = fillMissingKeys(fv, tv, currentPath, lang);
    } else {
      if (tv === undefined) {
        // Clé manquante pour cette langue : on copie la valeur anglaise
        // et on l'enregistre pour les logs.
        target[k] = fv;
        if (lang && lang !== "en") {
          recordMissingKey(lang, currentPath);
        }
      }
    }
  });
  return target;
};

Object.keys(resources).forEach((code) => {
  if (code === "en") return;
  resources[code].translation = fillMissingKeys(
    resources.en.translation,
    resources[code].translation,
    "",
    code,
  );
});

// Log récapitulatif des clés à traduire par langue au démarrage
Object.keys(missingTranslationsByLang).forEach((lang) => {
  const keys = Array.from(missingTranslationsByLang[lang]);
  if (keys.length > 0) {
    console.log(
      `[i18n] ${keys.length} clé(s) manquante(s) pour la langue "${lang}" (valeur anglaise utilisée):`,
    );
    console.log(keys);
  }
});

i18n.use(initReactI18next).init({
  resources,
  lng: "fr",
  fallbackLng: "fr",
  supportedLngs: [
    "fr",
    "en",
    "ar",
    "de",
    "ru",
    "it",
    "es",
    "pt",
    "tr",
    "fa",
    "zh",
  ],
  compatibilityJSON: "v3",
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
  debug: false,
  nsSeparator: false,
  keySeparator: false,
  initImmediate: false,
  parseMissingKeyHandler: (key) => {
    console.warn(`[i18n] Clé manquante: "${key}"`);
    return key;
  },
});

export default i18n;
