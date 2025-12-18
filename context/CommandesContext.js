// context/CommandesContext.js
import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "./AuthContext";
import { db } from "../src/firebaseConfig";
import { 
  doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, 
  collection, query, where, serverTimestamp 
} from "firebase/firestore";

const COMMANDES_KEY = "@app_commandes";

const CommandesContext = createContext();
export const useCommandes = () => useContext(CommandesContext);

// 🔹 Utilitaire pour nettoyer tous les champs undefined
const cleanUndefined = (obj) => {
  if (Array.isArray(obj)) {
    return obj.map(cleanUndefined);
  } else if (obj !== null && typeof obj === "object") {
    return Object.fromEntries(
      Object.entries(obj)
        .filter(([_, v]) => v !== undefined)
        .map(([k, v]) => [k, cleanUndefined(v)])
    );
  }
  return obj;
};

export const CommandesProvider = ({ children }) => {
  const { user, isGuest } = useAuth();
  const [commandes, setCommandes] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const stockRef = doc(db, "stock_global", "stock_data");

  const _readStockGlobal = async () => {
    const snap = await getDoc(stockRef);
    return snap.exists() ? snap.data() : {};
  };

  const augmenterStockProduit = async (produitId, quantite = 1) => {
    try {
      const stockActuel = await _readStockGlobal();
      const actuel = stockActuel[produitId] || 0;
      const nouveau = actuel + quantite;
      await setDoc(stockRef, { [produitId]: nouveau }, { merge: true });
      console.log(`📦 Stock augmenté: Produit ${produitId}, ${actuel} → ${nouveau}`);
    } catch (err) {
      console.error("Erreur augmentation stock:", err);
    }
  };

  const formaterArticlesAvecContenance = (articles) => {
    if (!Array.isArray(articles)) return [];
    return articles.map(article => ({
      id: article.id,
      cartItemId: article.cartItemId,
      nom: article.nom,
      nomComplet: article.nomComplet || (article.contenance ? `${article.nom} - ${article.contenance}` : article.nom),
      contenance: article.contenance,
      prix: article.prix,
      quantite: article.quantite || 1,
      type: article.type,
      description: article.description,
      image: article.image,
      productId: article.id,
      price: article.prix,
      quantity: article.quantite || 1,
      name: article.nomComplet || article.nom
    }));
  };

  const rechargerCommandes = async () => {
    if (isLoading) return;

    try {
      setIsLoading(true);
      console.log('🔄 DEBUT rechargerCommandes');

      if (isGuest || !user?.uid) {
        const stored = await AsyncStorage.getItem(COMMANDES_KEY);
        const parsed = stored ? JSON.parse(stored) : [];

        const commandesUniques = [];
        const idsVus = new Set();
        for (const cmd of parsed) {
          if (!idsVus.has(cmd.id)) {
            idsVus.add(cmd.id);
            commandesUniques.push(cmd);
          }
        }
        console.log('📦 Commandes invité chargées (uniques):', commandesUniques.length);
        setCommandes(commandesUniques);
        setIsLoading(false);
        return;
      }

      console.log('🔍 Début requête Firestore pour user:', user.uid);
      const commandesCol = collection(db, "commandes");
      const q = query(commandesCol, where("userId", "==", user.uid));
      const snapshot = await getDocs(q);

      const data = [];
      const idsVusFirestore = new Set();
      snapshot.docs.forEach(d => {
        const cmdData = { 
          id: d.id, 
          ...d.data(),
          articles: formaterArticlesAvecContenance(d.data().articles)
        };
        if (!idsVusFirestore.has(cmdData.id)) {
          idsVusFirestore.add(cmdData.id);
          data.push(cmdData);
        }
      });

      console.log('📦 Commandes Firestore uniques:', data.length);
      setCommandes(data);
      await AsyncStorage.setItem(`${COMMANDES_KEY}_${user.uid}`, JSON.stringify(data));
      console.log('✅ ID des commandes uniques:', data.map(c => c.id));
    } catch (err) {
      console.warn("❌ Erreur rechargement commandes :", err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const persistCommandes = async (nextCommandes) => {
    const commandesUniques = [];
    const idsVus = new Set();
    for (const cmd of nextCommandes) {
      if (cmd.id && !idsVus.has(cmd.id)) {
        idsVus.add(cmd.id);
        commandesUniques.push(cmd);
      }
    }

    setCommandes(commandesUniques);
    try {
      if (isGuest) {
        await AsyncStorage.setItem(COMMANDES_KEY, JSON.stringify(commandesUniques));
      } else if (user?.uid) {
        await AsyncStorage.setItem(`${COMMANDES_KEY}_${user.uid}`, JSON.stringify(commandesUniques));
      }
    } catch (err) {
      console.warn("Erreur sauvegarde commandes :", err);
    }
  };

  const ajouterCommande = async (commande, userIdOverride = null) => {
    const targetUserId = userIdOverride || (isGuest ? "guest" : user?.uid);
    if (!targetUserId) return;

    const uniqueId = `CMD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const articlesFormates = formaterArticlesAvecContenance(commande.articles);

    const cmd = {
      id: commande.id || uniqueId,
      date: commande.date || new Date().toISOString(),
      articles: articlesFormates,
      total: commande.total || 0,
      statut: commande.statut || "en_attente",
      adresseLivraison: commande.adresseLivraison || { adresse: "", ville: "", codePostal: "" },
      paiement: commande.paiement || {},
      userId: targetUserId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    console.log('➕ Ajout commande UNIQUE:', { id: cmd.id, statut: cmd.statut, userId: cmd.userId.slice(0, 10) + '...' });

    const existeDeja = commandes.find(c => c.id === cmd.id);
    if (existeDeja) {
      console.log('⚠️ Commande déjà existante, mise à jour à la place');
      await mettreAJourCommande(cmd.id, cmd);
      return cmd;
    }

    await persistCommandes([cmd, ...commandes]);

    if (!isGuest && user?.uid) {
      const commandeRef = doc(db, "commandes", cmd.id);
      const cmdToSave = cleanUndefined(cmd);
      await setDoc(commandeRef, cmdToSave);
      console.log('💾 Commande sauvegardée dans Firestore');
    }
    return cmd;
  };

  const mettreAJourCommande = async (id, donneesMaj) => {
    try {
      console.log(`🔄 Mise à jour commande ${id}:`, donneesMaj);
      console.log(`👤 User actuel:`, user?.uid, 'isGuest:', isGuest);

      if (donneesMaj.articles) {
        donneesMaj.articles = formaterArticlesAvecContenance(donneesMaj.articles);
      }

      const updated = commandes.map(cmd => 
        cmd.id === id ? { ...cmd, ...donneesMaj, updatedAt: serverTimestamp() } : cmd
      );
      await persistCommandes(updated);

      const commande = commandes.find(c => c.id === id);

      if (!isGuest && user?.uid && commande) {
        const commandeRef = doc(db, "commandes", id);
        const dataToUpdate = cleanUndefined({ ...donneesMaj, updatedAt: serverTimestamp() });
        await updateDoc(commandeRef, dataToUpdate);
        console.log(`✅ Commande ${id} mise à jour dans Firestore`);
      } else {
        console.log('⚠️ Commande NON sauvegardée dans Firestore - Raison:', isGuest ? 'Mode invité' : !user?.uid ? 'User non connecté' : 'Commande non trouvée');
      }
    } catch (err) {
      console.error("❌ Erreur update commande :", err);
      throw err;
    }
  };

  const marquerCommandePayee = async (commandeId, paymentIntentId = null, detailsPaiement = {}) => {
    try {
      console.log(`💰 Marquer commande ${commandeId} comme payée`);
      const updates = {
        statut: "payée",
        datePaiement: new Date().toISOString(),
        stripePaymentIntentId: paymentIntentId,
        ...detailsPaiement,
        updatedAt: serverTimestamp()
      };
      await mettreAJourCommande(commandeId, updates);
      console.log(`✅ Commande ${commandeId} marquée comme payée`);
      setTimeout(() => { rechargerCommandes(); }, 1500);
      return true;
    } catch (error) {
      console.error("❌ Erreur marquage commande payée:", error);
      throw error;
    }
  };

  const supprimerCommandes = async (idsASupprimer = []) => {
    try {
      if (!idsASupprimer || idsASupprimer.length === 0) return;

      const commandesASupprimer = commandes.filter(cmd => idsASupprimer.includes(cmd.id));
      const nouvellesCommandes = commandes.filter(cmd => !idsASupprimer.includes(cmd.id));

      const restorePromises = [];
      for (const cmd of commandesASupprimer) {
        if (!Array.isArray(cmd.articles)) continue;
        for (const art of cmd.articles) {
          const produitId = art.id ?? art.productId ?? art.sku ?? null;
          const quantite = art.quantite ?? art.quantity ?? 1;
          if (!produitId) continue;
          restorePromises.push(augmenterStockProduit(produitId.toString(), quantite));
        }
      }

      await Promise.all(restorePromises);
      await persistCommandes(nouvellesCommandes);

      if (!isGuest && user?.uid) {
        for (const cmd of commandesASupprimer) {
          try {
            const commandeRef = doc(db, "commandes", cmd.id);
            await deleteDoc(commandeRef);
          } catch (err) {
            console.warn("Erreur suppression Firestore commande:", cmd.id, err);
          }
        }
      }

      console.log(`🗑️ ${commandesASupprimer.length} commande(s) supprimée(s)`);
    } catch (err) {
      console.error("❌ Erreur suppression commandes:", err);
      throw err;
    }
  };

  const getCommandesEnAttente = () => {
    return commandes.filter(c => {
      const statut = (c.statut ?? "").toString().toLowerCase().trim();
      return ['en_attente','non payé','non payee','non paye'].includes(statut) || statut.includes('pending') || statut.includes('attente');
    });
  };

  const getCommandesPayees = () => {
    return commandes.filter(c => {
      const statut = (c.statut ?? "").toString().toLowerCase().trim();
      return statut.includes('pay') || statut.includes('paid') || statut.includes('paiement');
    });
  };

  const getStatistiquesCommandes = () => {
    const commandesEnAttente = getCommandesEnAttente();
    const commandesPayees = getCommandesPayees();
    const stats = {
      total: commandes.length,
      enAttente: commandesEnAttente.length,
      payees: commandesPayees.length
    };
    return stats;
  };

  return (
    <CommandesContext.Provider value={{
      commandes,
      ajouterCommande,
      mettreAJourCommande,
      marquerCommandePayee,
      supprimerCommandes,
      rechargerCommandes,
      getCommandesEnAttente,
      getCommandesPayees,
      getStatistiquesCommandes,
      isLoading
    }}>
      {children}
    </CommandesContext.Provider>
  );
};
