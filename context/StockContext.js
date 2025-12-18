import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { Alert } from 'react-native';
import { db } from '../src/firebaseConfig';
import { doc, getDoc, setDoc, onSnapshot, collection, getDocs } from 'firebase/firestore';

const StockContext = createContext();
export const useStock = () => useContext(StockContext);

export const StockProvider = ({ children }) => {
  const [stock, setStock] = useState({});
  const [loading, setLoading] = useState(true);

  // ✅ REFACTOR: Stock par contenance
  const stockRef = doc(db, 'stock_global', 'stock_data_contenance');

  // --- Initialiser le stock avec contenances ---
  const initialiserStockGlobal = useCallback(async () => {
    try {
      console.log('🔄 Initialisation du stock global par contenance...');
      
      // Structure de stock par contenance
      const stockInitial = {
        // Chanel
        "1": { "50ml": 20, "100ml": 15, "200ml": 10 },  // Chanel N°5
        "2": { "50ml": 18, "100ml": 12 },               // Coco Mademoiselle
        
        // Dior
        "3": { "50ml": 22, "100ml": 16, "150ml": 8 },   // J'adore
        "4": { "60ml": 20, "100ml": 15 },               // Sauvage
        "7": { "50ml": 19, "100ml": 14 },               // Miss Dior
        
        // Versace
        "5": { "50ml": 25, "100ml": 18 },               // Bright Crystal
        "6": { "100ml": 20 },                           // Eros
        
        // Azzaro
        "13": { "30ml": 30, "50ml": 25, "100ml": 20 },  // Pour Elle
        "15": { "50ml": 22, "100ml": 18 },              // Wanted Forever Elixir
        "16": { "100ml": 20, "200ml": 15 },             // Chrome Azure
        "17": { "50ml": 23, "100ml": 17 },              // The Most Wanted Intense
        "18": { "100ml": 25 },                          // Chrome Legend Edition 2023
        "19": { "50ml": 21, "100ml": 16 },              // Chrome Parfum
        "20": { "60ml": 24, "100ml": 19 },              // Wanted
        "21": { "50ml": 26, "100ml": 22 },              // Azzaro Sport
        "22": { "100ml": 23, "200ml": 18 },             // Azzaro Pour Homme Cologne Intense
        "23": { "30ml": 28, "50ml": 24, "100ml": 20 },  // Azzaro Wanted Girl by Night
        
        // Autres produits (ajoutez au fur et à mesure)
        "8": { "100ml": 30 },                           // Dubai Oud
        "9": { "100ml": 25 },                           // Lacoste Essential
        "10": { "100ml": 22 },                          // Boss Bottled
        "11": { "75ml": 20, "125ml": 16 },              // Acqua di Gio
        "12": { "50ml": 18, "90ml": 14 },               // Black Opium
        "14": { "100ml": 20 },                          // Balenciaga Paris
      };

      // Créer le document stock_global avec contenances
      await setDoc(stockRef, stockInitial);
      setStock(stockInitial);
      console.log('✅ Stock par contenance initialisé');
      
    } catch (error) {
      console.error('❌ Erreur initialisation stock par contenance:', error);
    }
  }, []);

  // --- CORRIGÉ : Charger le stock depuis Firestore ---
  useEffect(() => {
    let unsubscribe = null;  // ← Déclarer ici pour y accéder dans le cleanup
    
    const chargerStock = async () => {
      try {
        // Vérifier si le document existe
        const docSnap = await getDoc(stockRef);
        
        if (!docSnap.exists()) {
          // Document n'existe pas → l'initialiser
          await initialiserStockGlobal();
          setLoading(false);
        } else {
          // Document existe → écouter les changements
          // FORMAT CORRECT avec 3 paramètres
          unsubscribe = onSnapshot(
            stockRef,
            (docSnap) => {
              if (docSnap.exists()) {
                setStock(docSnap.data());
              }
              setLoading(false);
            },
            (error) => {  // ← 3ème paramètre pour les erreurs
              console.error('❌ Erreur écoute stock:', error);
              setLoading(false);
            }
          );
        }
      } catch (error) {
        console.error('❌ Erreur chargement stock:', error);
        setLoading(false);
      }
    };

    chargerStock();
    
    // Nettoyage CORRECT
    return () => {
      if (unsubscribe && typeof unsubscribe === 'function') {
        unsubscribe();  // ← Maintenant c'est bien une fonction
      }
    };
  }, [initialiserStockGlobal]);

  // --- Fonctions de gestion du stock PAR CONTENANCE ---

  // ✅ NOUVEAU: Vérifier rupture de stock pour une contenance spécifique
  const estEnRupture = useCallback((produitId, contenance = null) => {
    // Si pas de contenance spécifiée, vérifier toutes les contenances
    if (!contenance) {
      return !stock[produitId] || Object.values(stock[produitId] || {}).every(qty => qty <= 0);
    }
    
    // Vérifier la contenance spécifique
    if (!stock[produitId] || !stock[produitId][contenance]) {
      return true;
    }
    return stock[produitId][contenance] <= 0;
  }, [stock]);

  // ✅ NOUVEAU: Obtenir le stock pour une contenance spécifique
  const getStock = useCallback((produitId, contenance = null) => {
    // Si pas de contenance, retourner le stock total
    if (!contenance) {
      if (!stock[produitId]) return 0;
      return Object.values(stock[produitId]).reduce((sum, qty) => sum + qty, 0);
    }
    
    // Retourner le stock pour la contenance spécifique
    if (!stock[produitId] || !stock[produitId][contenance]) {
      return 0;
    }
    return stock[produitId][contenance];
  }, [stock]);

  // ✅ NOUVEAU: Diminuer le stock pour une contenance spécifique
  const diminuerStock = useCallback(async (produitId, contenance = "50ml", quantite = 1) => {
    if (!produitId || !contenance) {
      console.error('❌ Produit ID ou contenance manquant');
      return;
    }

    const currentStock = stock[produitId]?.[contenance] || 0;
    const nouveauStock = Math.max(currentStock - quantite, 0);

    // Mise à jour optimiste
    setStock(prev => ({
      ...prev,
      [produitId]: {
        ...prev[produitId],
        [contenance]: nouveauStock
      }
    }));

    // Mise à jour Firestore
    try {
      await setDoc(stockRef, { 
        [produitId]: {
          [contenance]: nouveauStock
        } 
      }, { merge: true });
      
      console.log(`📦 Stock diminué: ${produitId} (${contenance}), ${currentStock} → ${nouveauStock}`);
    } catch (error) {
      console.error('❌ Erreur mise à jour stock:', error);
      // Revert on error
      setStock(prev => ({
        ...prev,
        [produitId]: {
          ...prev[produitId],
          [contenance]: currentStock
        }
      }));
    }
  }, [stock]);

  // ✅ NOUVEAU: Augmenter le stock pour une contenance spécifique
  const augmenterStock = useCallback(async (produitId, contenance = "50ml", quantite = 1) => {
    if (!produitId || !contenance) {
      console.error('❌ Produit ID ou contenance manquant');
      return;
    }

    const currentStock = stock[produitId]?.[contenance] || 0;
    const nouveauStock = currentStock + quantite;

    // Mise à jour optimiste
    setStock(prev => ({
      ...prev,
      [produitId]: {
        ...prev[produitId],
        [contenance]: nouveauStock
      }
    }));

    // Mise à jour Firestore
    try {
      await setDoc(stockRef, { 
        [produitId]: {
          [contenance]: nouveauStock
        } 
      }, { merge: true });
      
      console.log(`📦 Stock augmenté: ${produitId} (${contenance}), ${currentStock} → ${nouveauStock}`);
    } catch (error) {
      console.error('❌ Erreur mise à jour stock:', error);
      // Revert on error
      setStock(prev => ({
        ...prev,
        [produitId]: {
          ...prev[produitId],
          [contenance]: currentStock
        }
      }));
    }
  }, [stock]);

  // ✅ NOUVEAU: Obtenir toutes les contenances disponibles pour un produit
  const getContenancesDisponibles = useCallback((produitId) => {
    if (!stock[produitId]) {
      return {};
    }
    
    // Filtrer les contenances avec stock > 0
    const disponibles = {};
    Object.entries(stock[produitId]).forEach(([contenance, quantite]) => {
      if (quantite > 0) {
        disponibles[contenance] = quantite;
      }
    });
    
    return disponibles;
  }, [stock]);

  // ✅ NOUVEAU: Vérifier si une contenance est disponible
  const contenanceDisponible = useCallback((produitId, contenance) => {
    return getStock(produitId, contenance) > 0;
  }, [getStock]);

  // ✅ MODIFIÉ: Gérer l'ajout au panier avec contenance
  const gererAjoutPanier = useCallback((produit, quantite = 1) => {
    const contenance = produit.contenance || "50ml";
    const stockDisponible = getStock(produit.id, contenance);

    if (stockDisponible <= 0) {
      Alert.alert('Stock épuisé', `La contenance ${contenance} n'est plus disponible.`);
      return false;
    }
    
    if (stockDisponible < quantite) {
      Alert.alert('Stock insuffisant', `Il ne reste que ${stockDisponible} unité(s) en ${contenance}.`);
      return false;
    }

    diminuerStock(produit.id, contenance, quantite);
    return true;
  }, [getStock, diminuerStock]);

  // ✅ MODIFIÉ: Vérifier si on peut ajouter au panier
  const peutAjouterAuPanier = useCallback((produitId, contenance = "50ml", quantiteDesiree = 1) => {
    const stockActuel = getStock(produitId, contenance);
    return stockActuel >= quantiteDesiree;
  }, [getStock]);

  // ✅ NOUVEAU: Mettre à jour le stock pour une commande
  const mettreAJourStockPourCommande = useCallback(async (articles) => {
    try {
      const updates = {};
      
      articles.forEach(article => {
        const produitId = article.id;
        const contenance = article.contenance || "50ml";
        const quantite = article.quantite || 1;
        
        if (!updates[produitId]) {
          updates[produitId] = {};
        }
        
        const currentStock = stock[produitId]?.[contenance] || 0;
        updates[produitId][contenance] = Math.max(currentStock - quantite, 0);
      });
      
      // Mise à jour Firestore
      await setDoc(stockRef, updates, { merge: true });
      console.log('✅ Stock mis à jour pour la commande');
      
    } catch (error) {
      console.error('❌ Erreur mise à jour stock commande:', error);
    }
  }, [stock]);

  const reinitialiserStock = useCallback(async () => {
    await initialiserStockGlobal();
  }, [initialiserStockGlobal]);

  return (
    <StockContext.Provider
      value={{
        stock,
        loading,
        estEnRupture,
        getStock,
        diminuerStock,
        augmenterStock,
        reinitialiserStock,
        peutAjouterAuPanier,
        gererAjoutPanier,
        getContenancesDisponibles,
        contenanceDisponible,
        mettreAJourStockPourCommande,
      }}
    >
      {children}
    </StockContext.Provider>
  );
};