import React, {
  createContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '../i18n';

export const LanguageContext = createContext(null);

const LANGUAGES = {
  fr: { code: 'fr', name: 'Français', direction: 'ltr' },
  en: { code: 'en', name: 'English', direction: 'ltr' },
  ar: { code: 'ar', name: 'العربية', direction: 'rtl' },
  de: { code: 'de', name: 'Deutsch', direction: 'ltr' },
  ru: { code: 'ru', name: 'Русский', direction: 'ltr' },
  it: { code: 'it', name: 'Italiano', direction: 'ltr' },
  es: { code: 'es', name: 'Español', direction: 'ltr' },
  pt: { code: 'pt', name: 'Português', direction: 'ltr' },
  tr: { code: 'tr', name: 'Türkçe', direction: 'ltr' },
  fa: { code: 'fa', name: 'فارسی', direction: 'rtl' },
  zh: { code: 'zh', name: '中文', direction: 'ltr' },
};

const STORAGE_KEY = 'app_language';

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState(i18n.language || 'fr'); // Utiliser i18n.language comme état initial
  const [ready, setReady] = useState(false);

  const isRTL = ['ar', 'fa'].includes(language);

  // 🔹 Chargement initial de la langue sauvegardée
  useEffect(() => {
    const initLanguage = async () => {
      try {
        const savedLanguage = await AsyncStorage.getItem(STORAGE_KEY);
        
        if (savedLanguage && LANGUAGES[savedLanguage]) {
          setLanguage(savedLanguage);
          await i18n.changeLanguage(savedLanguage);
        } else {
          setLanguage(i18n.language);
        }
      } catch (error) {
        console.error('❌ Erreur init langue:', error);
        // Fallback sur la langue d'i18n
        setLanguage(i18n.language || 'fr');
      } finally {
        setReady(true);
      }
    };

    initLanguage();
  }, []);

  // 🔹 Changement manuel de langue
  const changeLanguage = useCallback(async (langCode) => {
    if (!LANGUAGES[langCode]) {
      console.warn(`⚠️ Langue non supportée: ${langCode}`);
      return;
    }

    try {
      // 1. Mettre à jour AsyncStorage
      await AsyncStorage.setItem(STORAGE_KEY, langCode);
      
      // 2. Mettre à jour i18n (ceci déclenchera le re-render de tous les useTranslation)
      await i18n.changeLanguage(langCode);
      
      // 3. Mettre à jour le state local
      setLanguage(langCode);

      if (__DEV__) console.log(`✅ Langue changée: ${langCode}`);
    } catch (error) {
      console.error('❌ Erreur changement langue:', error);
    }
  }, []);

  const value = useMemo(
    () => ({
      language,
      isRTL,
      ready,
      changeLanguage,
      getCurrentLanguageInfo: () => LANGUAGES[language] || LANGUAGES.fr,
      availableLanguages: LANGUAGES,
    }),
    [language, isRTL, ready, changeLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};