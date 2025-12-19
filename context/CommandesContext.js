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

export const CommandesProvider = ({ children }) => {
  const { user, isGuest } = useAuth();
  const [commandes, setCommandes] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  // --- UTILITAIRE : lire/écrire le stock global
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

  // --- UTILITAIRE: supprimer champs undefined
  const removeUndefined = (obj) => {
    return Object.fromEntries(
      Object.entries(obj).filter(([_, v]) => v !== undefined)
    );
  };

  // --- FORMATER ARTICLES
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

  // --- CHARGER COMMANDES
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

  useEffect(() => {
    rechargerCommandes();
  }, [user, isGuest]);

  // --- PERSIST COMMANDES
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

  // --- AJOUTER COMMANDE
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

    console.log('➕ Ajout commande UNIQUE:', { id: cmd.id, statut: cmd.statut, userId: cmd.userId.slice(0,10) + '...' });

    const existeDeja = commandes.find(c => c.id === cmd.id);
    if (existeDeja) {
      console.log('⚠️ Commande déjà existante, mise à jour à la place');
      await mettreAJourCommande(cmd.id, cmd);
      return cmd;
    }

    await persistCommandes([cmd, ...commandes]);

    if (!isGuest && user?.uid) {
      const commandeRef = doc(db, "commandes", cmd.id);
      await setDoc(commandeRef, cmd);
      console.log('💾 Commande sauvegardée dans Firestore');
    }

    return cmd;
  };

  // --- METTRE À JOUR COMMANDE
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
        const dataToUpdate = removeUndefined({ ...donneesMaj, updatedAt: serverTimestamp() });
        await updateDoc(commandeRef, dataToUpdate);
        console.log(`✅ Commande ${id} mise à jour dans Firestore`);
      } else {
        console.log('⚠️ Commande NON sauvegardée dans Firestore - Raison:',
          isGuest ? 'Mode invité' : !user?.uid ? 'User non connecté' : 'Commande non trouvée');
      }
    } catch (err) {
      console.error("❌ Erreur update commande :", err);
      throw err;
    }
  };

  // --- MARQUER COMMANDE PAYÉE
  const marquerCommandePayee = async (commandeId, paymentIntentId = null, detailsPaiement = {}) => {
    try {
      console.log(`💰 Marquer commande ${commandeId} comme payée`);
      const updates = removeUndefined({
        statut: "payée",
        datePaiement: new Date().toISOString(),
        stripePaymentIntentId: paymentIntentId,
        ...detailsPaiement,
        updatedAt: serverTimestamp()
      });

      await mettreAJourCommande(commandeId, updates);

      setTimeout(() => {
        rechargerCommandes();
      }, 1500);

      console.log(`✅ Commande ${commandeId} marquée comme payée`);
      return true;
    } catch (error) {
      console.error("❌ Erreur marquage commande payée:", error);
      throw error;
    }
  };

  // --- AUTRES FONCTIONS (supprimer, récupérer commandes, statistiques)
  // Gardées telles quelles mais utilisent maintenant les fonctions corrigées

  const getCommandesEnAttente = () => {
    const enAttente = commandes.filter(c => {
      const statut = (c.statut ?? "").toString().toLowerCase().trim();
      return ["en_attente","en attente","non payé","non payee","non paye","pending","non-payé","en attente de paiement"].includes(statut);
    });
    console.log('⏳ Commandes en attente trouvées:', enAttente.length);
    return enAttente;
  };

  const getCommandesPayees = () => {
    const payees = commandes.filter(c => {
      const statut = (c.statut ?? "").toString().toLowerCase().trim();
      return ["payée","payee","payé","paye","paid"].some(s => statut.includes(s));
    });
    console.log('💰 Commandes payées trouvées:', payees.length);
    return payees;
  };

  const getStatistiquesCommandes = () => {
    console.log('📊 Calcul des statistiques pour', commandes.length, 'commandes uniques');
    const commandesEnAttente = getCommandesEnAttente();
    const commandesPayees = getCommandesPayees();
    const stats = {
      total: commandes.length,
      enAttente: commandesEnAttente.length,
      payees: commandesPayees.length
    };
    console.log('📊 Statistiques FINALES:', stats);
    return stats;
  };

  const getCommandeById = (commandeId) => commandes.find(c => c.id === commandeId);

  const getArticlesGroupesParContenance = (commandeId) => {
    const commande = getCommandeById(commandeId);
    if (!commande || !Array.isArray(commande.articles)) return {};
    const groupes = {};
    commande.articles.forEach(article => {
      const cle = `${article.nom}_${article.contenance || 'standard'}`;
      if (!groupes[cle]) {
        groupes[cle] = {
          nom: article.nom,
          contenance: article.contenance,
          nomAffichage: article.nomComplet || article.nom,
          prixUnitaire: article.prix || 0,
          quantiteTotal: 0,
          montantTotal: 0,
          articles: []
        };
      }
      const quantite = article.quantite || 1;
      const prix = article.prix || 0;
      groupes[cle].quantiteTotal += quantite;
      groupes[cle].montantTotal += prix * quantite;
      groupes[cle].articles.push(article);
    });
    return Object.values(groupes);
  };

  // --- FUSION COMMANDES INVITÉ
  const fusionnerCommandesInvité = async (nouvelUtilisateurId) => {
    try {
      const stored = await AsyncStorage.getItem(COMMANDES_KEY);
      if (!stored) return;
      const commandesInvité = JSON.parse(stored);
      if (!commandesInvité || commandesInvité.length === 0) return;

      const idsVus = new Set();
      const commandesUniques = [];
      for (const cmd of commandesInvité) {
        if (!idsVus.has(cmd.id)) {
          idsVus.add(cmd.id);
          commandesUniques.push(cmd);
        }
      }

      const commandesAvecUser = commandesUniques.map(c => ({ 
        ...c, 
        userId: nouvelUtilisateurId,
        updatedAt: serverTimestamp()
      }));

      for (const cmd of commandesAvecUser) {
        const commandeRef = doc(db, "commandes", cmd.id);
        await setDoc(commandeRef, cmd);
      }

      await AsyncStorage.removeItem(COMMANDES_KEY);
      await persistCommandes(commandesAvecUser);

      console.log(`✅ ${commandesAvecUser.length} commandes invité fusionnées pour l'utilisateur ${nouvelUtilisateurId}`);
    } catch (err) {
      console.error("❌ Erreur fusion commandes invité :", err);
    }
  };

  return (
    <CommandesContext.Provider value={{
      commandes,
      ajouterCommande,
      mettreAJourCommande,
      marquerCommandePayee,
      rechargerCommandes,
      getCommandesEnAttente,
      getCommandesPayees,
      getStatistiquesCommandes,
      getCommandeById,
      getArticlesGroupesParContenance,
      persistCommandes,
      fusionnerCommandesInvité,
      isLoading
    }}>
      {children}
    </CommandesContext.Provider>
  );
};
