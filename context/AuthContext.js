// context/AuthContext.js
import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth, db } from "../src/firebaseConfig";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail as firebaseSendPasswordResetEmail,
} from "firebase/auth";
import { doc, setDoc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";

const AuthContext = createContext();
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  // 🔹 Sauvegarde utilisateur réel dans AsyncStorage
  const saveUserToStorage = async (userData) => {
    try {
      await AsyncStorage.setItem("@user_data", JSON.stringify(userData));
    } catch (error) {
      console.log("Erreur sauvegarde user AsyncStorage:", error);
    }
  };

  // 🔹 Nettoyer toutes les commandes invité
  const clearGuestCommands = async () => {
    try {
      await AsyncStorage.removeItem("@app_commandes");
      console.log("🧹 Toutes les commandes invité effacées");
      return { success: true };
    } catch (error) {
      console.log("Erreur nettoyage commandes invité:", error);
      return { success: false, error };
    }
  };

  // 🔹 Retirer une commande spécifique après paiement
  const removeGuestOrder = async (orderId) => {
    if (!isGuest) return { success: false, error: "Utilisateur non invité" };
    try {
      const storedCommands = await AsyncStorage.getItem("@app_commandes");
      if (!storedCommands) return { success: true, message: "Aucune commande à nettoyer" };
      let commands = JSON.parse(storedCommands);
      const initialLength = commands.length;
      commands = commands.filter(cmd => cmd.id !== orderId);
      if (commands.length < initialLength) {
        await AsyncStorage.setItem("@app_commandes", JSON.stringify(commands));
        console.log(`✅ Commande ${orderId} retirée après paiement`);
        return { success: true, message: `Commande ${orderId} retirée`, remainingOrders: commands.length };
      }
      return { success: true, message: "Commande non trouvée", remainingOrders: commands.length };
    } catch (error) {
      console.log("Erreur lors du retrait de la commande payée:", error);
      return { success: false, error };
    }
  };

  const markGuestOrderAsPaid = async (orderId) => removeGuestOrder(orderId);

  // 🔹 Charger dernier utilisateur réel depuis AsyncStorage
  useEffect(() => {
    const bootstrapAsync = async () => {
      try {
        const storedUser = await AsyncStorage.getItem("@user_data");
        if (storedUser) {
          const parsedUser = JSON.parse(storedUser);
          setUser(parsedUser);
          setIsGuest(parsedUser.isGuest || false);
        }
      } catch (e) {
        console.log("Erreur récupération user depuis AsyncStorage:", e);
      } finally {
        setLoading(false);
      }
    };
    bootstrapAsync();
  }, []);

  // 🔹 Écoute Firebase Auth
  useEffect(() => {
    if (!auth) {
      console.log("⚠️ Firebase Auth n'est pas initialisé !");
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
          let userData;
          if (userDoc.exists()) {
            userData = { uid: firebaseUser.uid, ...userDoc.data(), isGuest: false };
          } else {
            const names = firebaseUser.displayName ? firebaseUser.displayName.split(" ") : ["", ""];
            const newUser = {
              email: firebaseUser.email,
              prenom: names[0] || "",
              nom: names[1] || "",
              telephone: "",
              adresse: { adresse: "", ville: "", codePostal: "" },
              avatar: null,
              createdAt: serverTimestamp(),
              isGuest: false,
            };
            await setDoc(doc(db, "users", firebaseUser.uid), newUser);
            userData = { uid: firebaseUser.uid, ...newUser };
          }
          setUser(userData);
          setIsGuest(false);
          saveUserToStorage(userData);
        } catch (error) {
          console.log("Erreur récupération utilisateur Firebase:", error);
          setUser(null);
          setIsGuest(false);
        }
      } else {
        // Pas d'utilisateur Firebase → ne pas créer un invité ici
        setUser(null);
        setIsGuest(false);
      }
      setLoading(false);
    });

    // 🔹 Gérer unsubscribe pour toutes les versions Firebase
    return () => {
      if (!unsubscribe) return;
      if (typeof unsubscribe === "function") unsubscribe();
      else if (typeof unsubscribe.unsubscribe === "function") unsubscribe.unsubscribe();
    };
  }, []);

  // 🔹 Inscription
  const register = async (email, password, prenom, nom, telephone, adresseObj) => {
    if (!auth) throw new Error("Firebase Auth n'est pas initialisé !");
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: `${prenom} ${nom}` });
      const newUser = {
        email,
        prenom,
        nom,
        telephone,
        adresse: adresseObj || { adresse: "", ville: "", codePostal: "" },
        avatar: null,
        createdAt: serverTimestamp(),
        isGuest: false,
      };
      await setDoc(doc(db, "users", cred.user.uid), newUser);
      const userData = { uid: cred.user.uid, ...newUser };
      setUser(userData);
      setIsGuest(false);
      saveUserToStorage(userData);
      return { success: true, user: userData };
    } catch (error) {
      console.log("Erreur inscription:", error);
      throw new Error("Impossible de créer le compte.");
    }
  };

  // 🔹 Connexion
  const login = async (email, password) => {
    if (!auth) throw new Error("Firebase Auth n'est pas initialisé !");
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const userDoc = await getDoc(doc(db, "users", cred.user.uid));
      if (!userDoc.exists()) throw new Error("Utilisateur introuvable.");
      const userData = { uid: cred.user.uid, ...userDoc.data(), isGuest: false };
      setUser(userData);
      setIsGuest(false);
      saveUserToStorage(userData);
      return { success: true, user: userData };
    } catch (error) {
      console.log("Erreur connexion:", error);
      throw new Error("Impossible de se connecter. Vérifiez vos identifiants.");
    }
  };

  // 🔹 Déconnexion
  const logout = async () => {
    if (isGuest) {
      await clearGuestCommands();
      setUser(null);
      setIsGuest(false);
      await AsyncStorage.removeItem("@user_data");
      return;
    }
    if (!auth) return;
    try {
      await signOut(auth);
    } catch (error) {
      console.log("Erreur déconnexion Firebase:", error);
    }
    setUser(null);
    setIsGuest(false);
    await AsyncStorage.removeItem("@user_data");
  };

  // 🔹 Mot de passe oublié
  const sendPasswordResetEmail = async (email) => {
    if (!auth) throw new Error("Firebase Auth n'est pas initialisé !");
    try {
      await firebaseSendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (error) {
      console.log("Erreur reset password:", error);
      throw new Error(error.message || "Impossible d'envoyer le lien de réinitialisation.");
    }
  };

  // 🔹 Entrer en invité volontaire
  const enterAppAsGuest = async (navigation) => {
    await clearGuestCommands();
    const guestUser = {
      uid: `guest_${Date.now()}`,
      prenom: "Invité",
      email: null,
      adresse: { adresse: "", ville: "", codePostal: "" },
      isGuest: true,
    };
    setUser(guestUser);
    setIsGuest(true);
    if (navigation) navigation.reset({ index: 0, routes: [{ name: "Accueil" }] });
    return { success: true, user: guestUser };
  };

  // 🔹 Mise à jour profil utilisateur
  const updateUserProfile = async (userId, newData) => {
    if (!userId || userId.startsWith("guest_")) return;
    try {
      const cleanData = {};
      for (const key in newData) if (newData[key] !== undefined) cleanData[key] = newData[key];
      await updateDoc(doc(db, "users", userId), cleanData);
      setUser(prev => prev ? { ...prev, ...cleanData } : { uid: userId, ...cleanData });
      saveUserToStorage({ ...user, ...cleanData });
      return { success: true };
    } catch (error) {
      console.log("Erreur mise à jour profil:", error);
      throw new Error("Impossible de sauvegarder vos informations.");
    }
  };

  const updateUserAddress = async (userId, newAddress) => updateUserProfile(userId, { adresse: newAddress });

  return (
    <AuthContext.Provider
      value={{
        user,
        isGuest,
        loading,
        register,
        login,
        logout,
        enterAppAsGuest,
        updateUserProfile,
        updateUserAddress,
        sendPasswordResetEmail,
        clearGuestCommands,
        removeGuestOrder,
        markGuestOrderAsPaid,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
