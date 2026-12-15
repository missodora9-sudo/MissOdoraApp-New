// firebaseConfig.js (CORRIGÉ) — PRIX PAR CONTENANCE FIRESTORE ✅
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  initializeAuth,
  getAuth,
  getReactNativePersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { USE_FIREBASE_EMULATORS } from "./runtimeConfig";
import {
  getFirestore,
  connectFirestoreEmulator,
  collection,
  getDocs,
  query,
  where,
  doc,
  getDoc,
  updateDoc,
  setDoc,
  serverTimestamp
} from "firebase/firestore";

// --- Configuration Firebase ---
const firebaseConfig = {
  apiKey: "AIzaSyD6q5cNyxqY0FeAmoj9PUJQzhkuBbuZu2o",
  authDomain: "missodora-c1ced.firebaseapp.com",
  projectId: "missodora-c1ced",
  storageBucket: "missodora-c1ced.appspot.com",
  messagingSenderId: "652011575809",
  appId: "1:652011575809:web:9e48df011b363f9741be00",
  measurementId: "G-M8G5DYBCL2",
};


// --- Initialisation isolée de Firebase ---
const TEST_APP_NAME = "MissOdora-Isolated-Test";

const testFirebaseConfig = {
  ...firebaseConfig,
  authDomain: "demo-no-project.firebaseapp.com",
  projectId: "demo-no-project",
};

const app = USE_FIREBASE_EMULATORS
  ? (
      getApps().find((item) => item.name === TEST_APP_NAME) ||
      initializeApp(testFirebaseConfig, TEST_APP_NAME)
    )
  : (
      getApps().find((item) => item.name === "[DEFAULT]") ||
      initializeApp(firebaseConfig)
    );

// --- Initialisation Auth avec persistance ---
let auth;

try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (e) {
  auth = getAuth(app);
}

// --- Firestore ---
const db = getFirestore(app);

// --- Connexion aux émulateurs uniquement en mode test ---
if (USE_FIREBASE_EMULATORS) {
  if (!globalThis.__MISSODORA_AUTH_EMULATOR_CONNECTED__) {
    connectAuthEmulator(
      auth,
      "http://192.168.1.81:9099",
      { disableWarnings: true }
    );

    globalThis.__MISSODORA_AUTH_EMULATOR_CONNECTED__ = true;
  }

  if (!globalThis.__MISSODORA_FIRESTORE_EMULATOR_CONNECTED__) {
    connectFirestoreEmulator(db, "192.168.1.81", 8080);

    globalThis.__MISSODORA_FIRESTORE_EMULATOR_CONNECTED__ = true;
  }

  console.log("🧪 MISSODORA : Firebase Auth et Firestore en mode TEST ISOLÉ");
} else {
  console.log("🔒 MISSODORA : Firebase de production");
}


// --- Fonctions d'authentification ---
const registerWithEmail = async (email, password) => {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    return userCredential.user;
  } catch (error) {
    console.error("Erreur inscription :", error);
    throw error;
  }
};

const loginWithEmail = async (email, password) => {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return userCredential.user;
  } catch (error) {
    console.error("Erreur connexion :", error);
    throw error;
  }
};

const logout = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Erreur déconnexion :", error);
  }
};

// === FONCTIONS DE GESTION DE PRODUITS ===

// 🔍 Voir tout le stock
const voirStockComplet = async () => {
  try {
    const snapshot = await getDocs(collection(db, "produits"));
    return snapshot.docs.map(doc => ({ 
      id: doc.id, 
      ...doc.data(),
      enStock: (doc.data().stock || 0) > 0
    }));
  } catch (error) {
    console.error("❌ Erreur lecture stock:", error);
    throw error;
  }
};

// 🔍 Voir stock par marque
const voirStockParMarque = async (marque) => {
  try {
    const q = query(collection(db, "produits"), where("marque", "==", marque));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ 
      id: doc.id, 
      ...doc.data(),
      enStock: (doc.data().stock || 0) > 0
    }));
  } catch (error) {
    console.error(`❌ Erreur lecture stock ${marque}:`, error);
    throw error;
  }
};

// 🔍 Voir produits en rupture de stock
const voirRuptureStock = async () => {
  try {
    const q = query(collection(db, "produits"), where("stock", "<=", 0));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ 
      id: doc.id, 
      ...doc.data() 
    }));
  } catch (error) {
    console.error("❌ Erreur lecture ruptures:", error);
    throw error;
  }
};

// 🔍 Voir un produit spécifique — PRIX PAR CONTENANCE GARANTI
const voirProduit = async (produitId) => {
  try {
    const docRef = doc(db, "produits", produitId);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      const data = docSnap.data();

      return {
        id: docSnap.id,
        nom: data.nom,
        marque: data.marque,
        type: data.type,
        description: data.description ?? "",
        imageUrl: data.imageUrl ?? "",
        stockInfini: data.stockInfini ?? true,

        // 🔥 NE JAMAIS TRANSFORMER CONTENANCES
        contenances: data.contenances
      };
    } else {
      if (__DEV__) console.log("❌ Produit non trouvé");
      return null;
    }
  } catch (error) {
    console.error("❌ Erreur lecture produit:", error);
    throw error;
  }
};

// ✏️ Mettre à jour le stock d'un produit
const mettreAJourStock = async (produitId, nouveauStock) => {
  try {
    const produitRef = doc(db, "produits", produitId);
    await updateDoc(produitRef, { 
      stock: nouveauStock,
      updatedAt: serverTimestamp() 
    });
    return { success: true, nouveauStock };
  } catch (error) {
    console.error("❌ Erreur mise à jour stock:", error);
    throw error;
  }
};

// ➕ Ajouter un nouveau produit — CONTENANCES INTACTES
const ajouterProduit = async (produitData) => {
  try {
    const docRef = doc(collection(db, "produits"));
    const nouveauProduit = {
      ...produitData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      stock: produitData.stock || 0
    };
    await setDoc(docRef, nouveauProduit);
    return { id: docRef.id, ...nouveauProduit };
  } catch (error) {
    console.error("❌ Erreur ajout produit:", error);
    throw error;
  }
};

// === OBJETS D'EXPORT ===
export const gestionStock = {
  voirStockComplet,
  voirStockParMarque,
  voirRuptureStock,
  voirProduit,
  mettreAJourStock,
  ajouterProduit
};

// Export principal
export { 
  app, 
  auth, 
  db, 
  registerWithEmail, 
  loginWithEmail, 
  logout 
};

export default app;
