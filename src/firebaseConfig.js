// firebaseConfig.js (fichier unique et complet)
import { initializeApp, getApps, getApp } from "firebase/app";
import { 
  initializeAuth, 
  getAuth, 
  getReactNativePersistence, 
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut 
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { 
  getFirestore, 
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

// --- Initialisation de l'app ---
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// --- Initialisation Auth avec persistance ---
let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (e) {
  // Si Auth est déjà initialisé, alors on récupère l'existant
  auth = getAuth(app);
}

// --- Firestore ---
const db = getFirestore(app);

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

// === FONCTIONS DE GESTION DE STOCK ===

// 🔍 Voir tout le stock
const voirStockComplet = async () => {
  try {
    const snapshot = await getDocs(collection(db, "produits"));
    const stock = snapshot.docs.map(doc => ({ 
      id: doc.id, 
      ...doc.data(),
      enStock: (doc.data().stock || 0) > 0
    }));
    console.log("📦 STOCK COMPLET:", stock.length, "produits");
    return stock;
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
    const stock = snapshot.docs.map(doc => ({ 
      id: doc.id, 
      ...doc.data(),
      enStock: (doc.data().stock || 0) > 0
    }));
    console.log(`📦 STOCK ${marque}:`, stock.length, "produits");
    return stock;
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
    const ruptures = snapshot.docs.map(doc => ({ 
      id: doc.id, 
      ...doc.data() 
    }));
    console.log("⚠️  RUPTURES DE STOCK:", ruptures.length, "produits");
    return ruptures;
  } catch (error) {
    console.error("❌ Erreur lecture ruptures:", error);
    throw error;
  }
};

// 🔍 Voir un produit spécifique
const voirProduit = async (produitId) => {
  try {
    const docRef = doc(db, "produits", produitId);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      console.log("📋 PRODUIT:", docSnap.data());
      return { id: docSnap.id, ...docSnap.data() };
    } else {
      console.log("❌ Produit non trouvé");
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
    console.log(`✅ Stock ${produitId} mis à jour: ${nouveauStock}`);
    return { success: true, nouveauStock };
  } catch (error) {
    console.error("❌ Erreur mise à jour stock:", error);
    throw error;
  }
};

// ➕ Ajouter un nouveau produit
const ajouterProduit = async (produitData) => {
  try {
    const nouveauProduit = {
      ...produitData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      stock: produitData.stock || 0
    };
    
    const docRef = doc(collection(db, "produits"));
    await setDoc(docRef, nouveauProduit);
    console.log("✅ Nouveau produit ajouté:", nouveauProduit.nom);
    return { id: docRef.id, ...nouveauProduit };
  } catch (error) {
    console.error("❌ Erreur ajout produit:", error);
    throw error;
  }
};

// Objet regroupant toutes les fonctions stock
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