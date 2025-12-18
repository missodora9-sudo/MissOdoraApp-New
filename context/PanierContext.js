import React, { createContext, useContext, useState, useMemo, useCallback } from "react";

const PanierContext = createContext();
export const usePanier = () => useContext(PanierContext);

export const PanierProvider = ({ children }) => {
  const [panier, setPanier] = useState([]);

  // 🔥 MODIF 1: Fonction pour générer un ID unique basé sur id + contenance
  const genererCartItemId = (produit) => {
    return `${produit.id}-${produit.contenance || "default"}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  };

  // 🔥 MODIF 2: Ajouter un produit au panier en tenant compte de la contenance
  const ajouterAuPanier = useCallback((produit) => {
    setPanier((prevPanier) => {
      // Un produit est identifié par son ID ET sa contenance
      const existingProduct = prevPanier.find((p) => 
        p.id === produit.id && p.contenance === produit.contenance
      );
      
      if (existingProduct) {
        // Si même ID ET même contenance, on incrémente la quantité
        return prevPanier.map((p) =>
          p.id === produit.id && p.contenance === produit.contenance 
            ? { ...p, quantite: (p.quantite || 1) + 1 } 
            : p
        );
      } else {
        // Sinon, on ajoute comme nouvel article
        return [...prevPanier, { 
          ...produit, 
          quantite: 1, 
          cartItemId: genererCartItemId(produit) 
        }];
      }
    });
  }, []);

  // 🔥 MODIF 3: Incrémenter quantité avec vérification de l'unicité
  const incrementQuantity = useCallback((cartItemId) => {
    console.log("Incrementing:", cartItemId);
    setPanier((prev) => {
      const newPanier = prev.map((p) =>
        p.cartItemId === cartItemId ? { ...p, quantite: (p.quantite || 1) + 1 } : p
      );
      console.log("New panier after increment:", newPanier);
      return newPanier;
    });
  }, []);

  // 🔥 MODIF 4: Décrémenter quantité
  const decrementQuantity = useCallback((cartItemId) => {
    console.log("Decrementing:", cartItemId);
    setPanier((prev) => {
      const newPanier = prev
        .map((p) =>
          p.cartItemId === cartItemId ? { ...p, quantite: (p.quantite || 1) - 1 } : p
        )
        .filter((p) => p.quantite > 0);
      console.log("New panier after decrement:", newPanier);
      return newPanier;
    });
  }, []);

  // 🔥 MODIF 5: Supprimer un produit via cartItemId
  const supprimerDuPanier = useCallback((cartItemId) => {
    setPanier((prev) => prev.filter((p) => p.cartItemId !== cartItemId));
  }, []);

  // 🔥 MODIF 6: Vider complètement le panier
  const viderPanier = useCallback(() => setPanier([]), []);

  // 🔥 MODIF 7: Récupérer un article par ID et contenance
  const getArticle = useCallback((id, contenance) => {
    return panier.find(p => p.id === id && p.contenance === contenance);
  }, [panier]);

  // 🔥 MODIF 8: Vérifier si un produit (avec une contenance spécifique) est dans le panier
  const estDansPanier = useCallback((id, contenance) => {
    return panier.some(p => p.id === id && p.contenance === contenance);
  }, [panier]);

  // 🔥 MODIF 9: Mettre à jour un article spécifique
  const mettreAJourArticle = useCallback((cartItemId, nouvellesDonnees) => {
    setPanier((prev) =>
      prev.map((p) =>
        p.cartItemId === cartItemId ? { ...p, ...nouvellesDonnees } : p
      )
    );
  }, []);

  // 🔹 Total du panier
  const total = useMemo(() => {
    return panier.reduce((sum, p) => sum + (p.prix || 0) * (p.quantite || 1), 0);
  }, [panier]);

  // 🔹 Total des articles
  const totalItems = useMemo(() => {
    return panier.reduce((sum, p) => sum + (p.quantite || 1), 0);
  }, [panier]);

  // 🔥 MODIF 10: Résumé par contenance
  const resumeParContenance = useMemo(() => {
    const resume = {};
    panier.forEach((article) => {
      const key = `${article.nom} - ${article.contenance || "Standard"}`;
      if (!resume[key]) {
        resume[key] = {
          nom: article.nom,
          contenance: article.contenance || "Standard",
          quantiteTotal: 0,
          prixTotal: 0,
          articles: []
        };
      }
      resume[key].quantiteTotal += article.quantite || 1;
      resume[key].prixTotal += (article.prix || 0) * (article.quantite || 1);
      resume[key].articles.push(article);
    });
    return Object.values(resume);
  }, [panier]);

  const valeur = useMemo(() => ({
    panier,
    ajouterAuPanier,
    incrementQuantity,
    decrementQuantity,
    supprimerDuPanier,
    viderPanier,
    getArticle,
    estDansPanier,
    mettreAJourArticle,
    resumeParContenance,
    total,
    totalItems,
  }), [panier, total, totalItems, getArticle, estDansPanier, mettreAJourArticle, resumeParContenance]);

  return (
    <PanierContext.Provider value={valeur}>
      {children}
    </PanierContext.Provider>
  );
};