import React, { createContext, useContext, useState, useEffect } from "react";
import { db } from "../src/firebaseConfig";
import { doc, getDoc } from "firebase/firestore";

/* =========================
   CONTEXTE STOCK INFINI AVEC PRIX FIRESTORE
========================= */
const StockContext = createContext(null);

export const useStock = () => {
  const ctx = useContext(StockContext);
  if (!ctx) throw new Error("useStock doit être utilisé dans StockProvider");
  return ctx;
};

/* =========================
   PROVIDER
========================= */
export const StockProvider = ({ children }) => {
  const [loading, setLoading] = useState(false);

  /* =========================
     📏 CONTENANCES AVEC PRIX FIRESTORE
     Stock infini, prix depuis Firestore
  ========================= */
  const getContenancesAvecStock = async (produit) => {
    const contenances = produit.contenances || ["50ml", "100ml"];
    let prixParContenance = {};

    try {
      const docRef = doc(db, "produits", produit.id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        prixParContenance = data.prixParContenance || {};
      }
    } catch (err) {
      console.warn("❌ Erreur récupération prix Firestore:", err);
    }

    return contenances.map((c) => ({
      contenance: c,
      stock: Infinity, // Stock infini
      disponible: true,
      prix: prixParContenance[c] ?? produit.prix ?? 49.99,
    }));
  };

  /* =========================
     ➖ DIMINUER STOCK (NE FAIT RIEN)
  ========================= */
  const diminuerStock = () => Promise.resolve(true);

  /* =========================
     🛒 AJOUT PANIER (TOUJOURS AUTORISÉ)
  ========================= */
  const gererAjoutPanierAvecContenance = () => Promise.resolve(true);

  /* =========================
     ⚠️ VERIFIER RUPTURE (TOUJOURS FAUX)
  ========================= */
  const estEnRupture = () => false;

  /* =========================
     📊 STATISTIQUES (FAÇADE)
  ========================= */
  const getStockInfo = (produitId) => ({
    produitId,
    disponible: true,
    stockInfini: true,
    message: "Produit toujours disponible",
  });

  /* =========================
     🔄 RECHARGER STOCK (NE FAIT RIEN)
  ========================= */
  const rechargerStock = () => Promise.resolve();

  /* =========================
     FONCTIONS UTILITAIRES
  ========================= */
  const estContenanceDisponible = () => true;
  const getStockContenance = () => Infinity;

  /* =========================
     VALEUR DU PROVIDER
  ========================= */
  const valeur = {
    getContenancesAvecStock,
    diminuerStock,
    gererAjoutPanierAvecContenance,
    estEnRupture,
    getStockInfo,
    rechargerStock,
    estContenanceDisponible,
    getStockContenance,
    loading,
    stockInitialise: true,
    message: "✅ Tous les produits sont disponibles",
  };

  return (
    <StockContext.Provider value={valeur}>{children}</StockContext.Provider>
  );
};

/* =========================
   HOOKS UTILITAIRES
========================= */
export const useProductAvailability = (produit) => {
  const stockContext = useStock();
  return {
    disponible: true,
    contenancesDisponibles: produit
      ? stockContext.getContenancesAvecStock(produit)
      : [],
    peutAjouterAuPanier: () => true,
    messageDisponibilite: "✅ Disponible immédiatement",
    iconeDisponibilite: "✓",
  };
};

export const useAvailabilityBadge = (produitId) => ({
  badgeText: "DISPONIBLE",
  badgeColor: "#28a745",
  badgeIcon: "✓",
  showBadge: true,
});
