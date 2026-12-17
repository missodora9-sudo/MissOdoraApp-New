// hooks/useAppTranslation.js
import { useTranslation } from 'react-i18next';
import { useContext } from 'react';
import { LanguageContext } from '../context/LanguageContext';

export const useAppTranslation = () => {
  // Utiliser directement useTranslation - c'est l'essentiel
  const { t, i18n } = useTranslation();
  
  // Récupérer le contexte de langue (optionnel - pour l'UI)
  const languageContext = useContext(LanguageContext);
  
  // Déterminer la langue actuelle
  const currentLanguage = i18n?.language || languageContext?.language || 'fr';
  
  // Fonction pour changer de langue
  const changeLanguage = async (langCode) => {
    if (languageContext?.changeLanguage) {
      await languageContext.changeLanguage(langCode);
    } else if (i18n?.changeLanguage) {
      await i18n.changeLanguage(langCode);
    }
  };

  const isRTL = ['ar', 'fa'].includes(currentLanguage);

  return {
    t, // La fonction de traduction PRINCIPALE
    i18n, // L'instance i18n
    language: currentLanguage,
    changeLanguage,
    isRTL,
    rtlStyle: isRTL 
      ? { direction: 'rtl', textAlign: 'right' } 
      : { direction: 'ltr', textAlign: 'left' },
    flexDirection: isRTL ? 'row-reverse' : 'row',
    getCurrentLanguageInfo: () => ({
      code: currentLanguage,
      name: currentLanguage.toUpperCase(),
    }),
    availableLanguages: languageContext?.availableLanguages || {},
  };
};