// Configuration centralisée de MissOdora

// Backend HTTP local et Firebase mobile sont réglés séparément.
export const USE_LOCAL_BACKEND = __DEV__ && false;
export const USE_FIREBASE_EMULATORS = __DEV__ && false;

// Adresse du backend selon le mode sélectionné.
export const API_BASE_URL = USE_LOCAL_BACKEND
  ? "http://192.168.1.81:10000"
  : "https://missodora-backend-server.onrender.com";
