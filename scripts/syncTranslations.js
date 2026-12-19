const fs = require("fs");
const path = require("path");

// Langues supportées (doit rester en phase avec i18n.js)
const LANGS = [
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
];
const BASE_LANG = "en"; // Langue de référence pour les clés

const i18nDir = path.join(__dirname, "..", "assets", "i18n");

const isObject = (v) => v && typeof v === "object" && !Array.isArray(v);

// { fr: Set([...keys...]), de: Set([...]) }
const missingTranslationsByLang = {};

const recordMissingKey = (lang, keyPath) => {
  if (!missingTranslationsByLang[lang]) {
    missingTranslationsByLang[lang] = new Set();
  }
  missingTranslationsByLang[lang].add(keyPath);
};

// Reprend la même logique que dans i18n.js, mais en notant les clés manquantes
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
        target[k] = fv; // copie la valeur de base
        if (lang && lang !== BASE_LANG) {
          recordMissingKey(lang, currentPath);
        }
      }
    }
  });

  return target;
};

const loadJson = (lang) => {
  const file = path.join(i18nDir, `${lang}.json`);
  const raw = fs.readFileSync(file, "utf8");
  return JSON.parse(raw);
};

const saveJson = (lang, data) => {
  const file = path.join(i18nDir, `${lang}.json`);
  const content = JSON.stringify(data, null, 2) + "\n";
  fs.writeFileSync(file, content, "utf8");
};

const main = () => {
  console.log("🔤 Sync des fichiers de traduction...");

  // Charger toutes les langues
  const translations = {};
  LANGS.forEach((lang) => {
    translations[lang] = loadJson(lang);
  });

  const base = translations[BASE_LANG];
  if (!base) {
    console.error(
      `❌ Langue de base "${BASE_LANG}" introuvable dans ${i18nDir}`,
    );
    process.exit(1);
  }

  // Remplir les clés manquantes pour chaque langue par rapport à la base
  LANGS.forEach((lang) => {
    if (lang === BASE_LANG) return;
    translations[lang] = fillMissingKeys(base, translations[lang], "", lang);
  });

  // Sauvegarder tous les fichiers (y compris la base, au cas où elle ait bougé)
  LANGS.forEach((lang) => {
    saveJson(lang, translations[lang]);
  });

  // Récapitulatif
  console.log("✅ Fichiers de traductions synchronisés.");
  Object.keys(missingTranslationsByLang).forEach((lang) => {
    const keys = Array.from(missingTranslationsByLang[lang] || []);
    if (keys.length > 0) {
      console.log(
        `🌐 ${keys.length} clé(s) manquante(s) ajoutée(s) dans "${lang}.json" (valeur copiée depuis "${BASE_LANG}"):`,
      );
      console.log(keys);
    }
  });

  if (Object.keys(missingTranslationsByLang).length === 0) {
    console.log(
      "✨ Aucune clé manquante détectée : tous les fichiers sont déjà complets.",
    );
  }
};

main();
