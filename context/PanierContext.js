import React, {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "./AuthContext";
import {
  identifiantProduitDisponibilite,
  useDisponibilite,
} from "./DisponibiliteContext";

function campaignIdFlash(valeur) {
  if (typeof valeur !== "string") return null;
  const campaignId = valeur.trim();
  return campaignId === "" ? null : campaignId;
}

function productIdCatalogue(article) {
  const renseigne = article?.productId;
  if (
    renseigne !== undefined &&
    renseigne !== null &&
    String(renseigne).trim() !== ""
  ) {
    return String(renseigne).trim();
  }
  return String(article?.id ?? "").replace(/-\d+ml$/i, "");
}

function memeLigneFusionFlash(article, cible) {
  return (
    cible.estVenteFlash === true &&
    article?.estVenteFlash === true &&
    productIdCatalogue(article) === productIdCatalogue(cible) &&
    article.contenance === cible.contenance &&
    (article.collection || "") === (cible.collection || "") &&
    (article.flashId || null) === (cible.flashId || null) &&
    campaignIdFlash(article.campaignId) === campaignIdFlash(cible.campaignId)
  );
}

function memeLignePanier(article, cible) {
  const flash = cible.estVenteFlash === true;
  const meme =
    String(article.id) === String(cible.id) &&
    article.contenance === cible.contenance &&
    (article.collection || "") === (cible.collection || "") &&
    (article.estVenteFlash === true) === flash &&
    (article.flashId || null) === (flash ? cible.flashId || null : null);
  if (!flash) return meme;
  return meme && (article.campaignId || null) === cible.campaignId;
}

function memeLigneFlashSansCampagne(article, cible) {
  return (
    cible.estVenteFlash === true &&
    !campaignIdFlash(cible.campaignId) &&
    article?.estVenteFlash === true &&
    !campaignIdFlash(article.campaignId) &&
    String(article.id) === String(cible.id) &&
    article.contenance === cible.contenance &&
    (article.collection || "") === (cible.collection || "") &&
    (article.flashId || null) === (cible.flashId || null)
  );
}

function ajouterArticlePanier(prev, produit) {
  const estVenteFlash = produit.estVenteFlash === true;
  const flashId = estVenteFlash ? produit.flashId || null : null;
  const campaignId = estVenteFlash ? campaignIdFlash(produit.campaignId) : null;
  if (estVenteFlash && !campaignId) {
    return { refuse: true, panier: prev };
  }

  const cible = {
    id: produit.id,
    productId: produit.productId,
    contenance: produit.contenance,
    collection: produit.collection,
    estVenteFlash,
    flashId,
    campaignId,
  };

  if (estVenteFlash) {
    let fusionnee = false;
    const panier = prev.map((article) => {
      if (fusionnee || !memeLigneFusionFlash(article, cible)) return article;
      fusionnee = true;
      return {
        ...article,
        quantite: (article.quantite || 1) + (produit.quantite || 1),
      };
    });
    if (fusionnee) return { refuse: false, panier };
  } else {
    const existant = prev.find((article) => memeLignePanier(article, cible));
    if (existant) {
      return {
        refuse: false,
        panier: prev.map((article) =>
          memeLignePanier(article, cible)
            ? {
                ...article,
                quantite: (article.quantite || 1) + (produit.quantite || 1),
              }
            : article,
        ),
      };
    }
  }

  const nouvelArticle = {
    ...produit,
    id: produit.id,
    productId: produit.productId || produit.id,
    nom: produit.nom,
    nomAffichage: produit.nomAffichage || produit.nom,
    image: produit.image,
    contenance: produit.contenance,
    prix: produit.prix,
    quantite: produit.quantite || 1,
    stockInfini: produit.stockInfini ?? true,
    estVenteFlash,
    flashId,
    prixFlash: produit.prixFlash ?? null,
    prixNormal: produit.prixNormal ?? produit.ancienPrix ?? null,
    ancienPrix: produit.ancienPrix ?? produit.prixNormal ?? null,
    rabais: produit.rabais,
    notes: produit.notes,
    type: produit.type,
    collection: produit.collection || "",
    reductionAppliquee: produit.reductionAppliquee || 0,
  };
  if (estVenteFlash) nouvelArticle.campaignId = campaignId;
  else delete nouvelArticle.campaignId;

  return { refuse: false, panier: [...prev, nouvelArticle] };
}

function fusionnerPanierCharge(sauvegarde, ajouts) {
  let panier = Array.isArray(sauvegarde) ? sauvegarde : [];
  if (!Array.isArray(ajouts) || ajouts.length === 0) return panier;
  for (const produit of ajouts) {
    const resultat = ajouterArticlePanier(panier, produit);
    if (!resultat.refuse) panier = resultat.panier;
  }
  return panier;
}

function modifierQuantitePanier(prev, cibleBrute, mode, nouvelleQuantite) {
  const flash = cibleBrute.estVenteFlash === true;
  const campaignId = flash ? campaignIdFlash(cibleBrute.campaignId) : null;
  if (flash && !campaignId) return { refuse: true, panier: prev };

  const cible = {
    id: cibleBrute.id,
    contenance: cibleBrute.contenance,
    collection: cibleBrute.collection,
    estVenteFlash: flash,
    flashId: flash ? cibleBrute.flashId || null : null,
    campaignId,
  };

  if (mode === "supprimer" || (mode === "fixer" && nouvelleQuantite < 1)) {
    return {
      refuse: false,
      panier: prev.filter((article) => !memeLignePanier(article, cible)),
    };
  }

  if (mode === "decrement") {
    return {
      refuse: false,
      panier: prev
        .map((article) =>
          memeLignePanier(article, cible)
            ? { ...article, quantite: (article.quantite || 1) - 1 }
            : article,
        )
        .filter((article) => (article.quantite || 0) > 0),
    };
  }

  if (mode === "fixer") {
    return {
      refuse: false,
      panier: prev.map((article) =>
        memeLignePanier(article, cible)
          ? { ...article, quantite: nouvelleQuantite }
          : article,
      ),
    };
  }

  return {
    refuse: false,
    panier: prev.map((article) =>
      memeLignePanier(article, cible)
        ? { ...article, quantite: (article.quantite || 1) + 1 }
        : article,
    ),
  };
}

const MESSAGE_CAMPAGNE_ABSENTE =
  "Cette vente flash n'a pas d'identifiant de campagne. L'article n'a pas été ajouté au panier.";

const PanierContext = createContext();
export const usePanier = () => useContext(PanierContext);

export const PanierProvider = ({ children }) => {
  const { user, isGuest } = useAuth();
  const { peutAcheter, messageBlocage } = useDisponibilite();
  const [panier, setPanier] = useState([]);
  const [hydratedUid, setHydratedUid] = useState(null);

  const realUid =
    user?.uid && !isGuest && !String(user.uid).startsWith("guest_")
      ? user.uid
      : null;
  const realUidRef = useRef(realUid);
  const hydratedUidRef = useRef(hydratedUid);
  const ajoutsHydratationRef = useRef([]);
  realUidRef.current = realUid;
  hydratedUidRef.current = hydratedUid;
  // 🔄 À chaque changement d'utilisateur : panier vide, puis rechargement
  // du panier sauvegardé de CE compte (jamais pour un invité)
  useEffect(() => {
    let cancelled = false;
    let timer = null;
    const uidDemande = realUid;
    ajoutsHydratationRef.current = [];
    setHydratedUid(null);
    setPanier([]);

    if (!uidDemande) return undefined;

    const charger = (tentative) => {
      if (cancelled || realUidRef.current !== uidDemande) return;
      AsyncStorage.getItem(`@panier_${uidDemande}`)
        .then((stored) => {
          if (cancelled || realUidRef.current !== uidDemande) return;
          let parsed = [];
          if (stored) {
            parsed = JSON.parse(stored);
            if (!Array.isArray(parsed)) {
              throw new Error("Format de panier invalide");
            }
          }
          if (cancelled || realUidRef.current !== uidDemande) return;
          const ajouts = ajoutsHydratationRef.current.slice();
          setPanier(fusionnerPanierCharge(parsed, ajouts));
          if (cancelled || realUidRef.current !== uidDemande) return;
          setHydratedUid(uidDemande);
        })
        .catch((e) => {
          if (__DEV__) console.log("Erreur chargement panier:", e);
          if (cancelled || realUidRef.current !== uidDemande) return;
          if (tentative < 3) {
            timer = setTimeout(() => charger(tentative + 1), 500);
          }
        });
    };

    charger(1);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [realUid]);

  // 💾 Sauvegarde du panier (vrai compte uniquement, une fois rechargé)
  useEffect(() => {
    if (!realUid || hydratedUid !== realUid) return;
    AsyncStorage.setItem(`@panier_${realUid}`, JSON.stringify(panier)).catch(
      (e) => {
        if (__DEV__) console.log("Erreur sauvegarde panier:", e);
      },
    );
  }, [panier, realUid, hydratedUid]);

  /* ===================== AJOUT AU PANIER ===================== */
  const ajouterAuPanier = useCallback((produit) => {
    if (!produit) return false;
    const productId = identifiantProduitDisponibilite(produit);
    if (!peutAcheter(productId)) {
      Alert.alert("Produit indisponible", messageBlocage(productId));
      return false;
    }
    const estVenteFlash = produit.estVenteFlash === true;
    const flashId = estVenteFlash ? produit.flashId || null : null;
    const campaignId = estVenteFlash
      ? campaignIdFlash(produit.campaignId)
      : null;

    if (estVenteFlash && !campaignId) {
      Alert.alert("Vente flash", MESSAGE_CAMPAGNE_ABSENTE);
      return false;
    }

    if (__DEV__)
      console.log("🛒 Ajout au panier:", {
        id: produit.id,
        productId: produit.productId || produit.id,
        nom: produit.nom,
        contenance: produit.contenance,
        estVenteFlash,
        flashId,
        campaignId,
        prix: produit.prix,
      });

    setPanier((prev) => ajouterArticlePanier(prev, produit).panier);
    if (realUidRef.current && hydratedUidRef.current !== realUidRef.current) {
      ajoutsHydratationRef.current.push(produit);
    }
    return true;
  }, [peutAcheter, messageBlocage]);

  /* ===================== QUANTITÉS ===================== */
  const cibleQuantite = (
    id,
    contenance,
    collection,
    estVenteFlash,
    flashId,
    campaignId,
  ) => ({
    id,
    contenance,
    collection,
    estVenteFlash,
    flashId,
    campaignId,
  });

  const incrementQuantity = useCallback(
    (id, contenance, collection, estVenteFlash, flashId, campaignId) => {
      const ligne = panier.find(
        (article) =>
          article.id === id &&
          article.contenance === contenance &&
          (article.collection || "") === (collection || "") &&
          Boolean(article.estVenteFlash) === Boolean(estVenteFlash),
      );
      const productId = identifiantProduitDisponibilite(ligne || { id, productId: id });
      if (!peutAcheter(productId)) {
        Alert.alert("Produit indisponible", messageBlocage(productId));
        return;
      }
      const resultat = modifierQuantitePanier(
        [],
        cibleQuantite(
          id,
          contenance,
          collection,
          estVenteFlash,
          flashId,
          campaignId,
        ),
        "increment",
      );
      if (resultat.refuse) {
        Alert.alert("Vente flash", MESSAGE_CAMPAGNE_ABSENTE);
        return;
      }
      setPanier(
        (prev) =>
          modifierQuantitePanier(
            prev,
            cibleQuantite(
              id,
              contenance,
              collection,
              estVenteFlash,
              flashId,
              campaignId,
            ),
            "increment",
          ).panier,
      );
    },
    [panier, peutAcheter, messageBlocage],
  );

  const decrementQuantity = useCallback(
    (id, contenance, collection, estVenteFlash, flashId, campaignId) => {
      const resultat = modifierQuantitePanier(
        [],
        cibleQuantite(
          id,
          contenance,
          collection,
          estVenteFlash,
          flashId,
          campaignId,
        ),
        "decrement",
      );
      if (resultat.refuse) {
        Alert.alert("Vente flash", MESSAGE_CAMPAGNE_ABSENTE);
        return;
      }
      setPanier(
        (prev) =>
          modifierQuantitePanier(
            prev,
            cibleQuantite(
              id,
              contenance,
              collection,
              estVenteFlash,
              flashId,
              campaignId,
            ),
            "decrement",
          ).panier,
      );
    },
    [],
  );

  const setQuantity = useCallback(
    (
      id,
      contenance,
      nouvelleQuantite,
      collection,
      estVenteFlash,
      flashId,
      campaignId,
    ) => {
      const mode = nouvelleQuantite < 1 ? "supprimer" : "fixer";
      if (mode === "fixer") {
        const ligne = panier.find(
          (article) =>
            article.id === id &&
            article.contenance === contenance &&
            (article.collection || "") === (collection || "") &&
            Boolean(article.estVenteFlash) === Boolean(estVenteFlash),
        );
        const quantiteActuelle = Number(ligne?.quantite || ligne?.quantity || 1);
        if (Number(nouvelleQuantite) > quantiteActuelle) {
          const productId = identifiantProduitDisponibilite(
            ligne || { id, productId: id },
          );
          if (!peutAcheter(productId)) {
            Alert.alert("Produit indisponible", messageBlocage(productId));
            return;
          }
        }
      }
      const resultat = modifierQuantitePanier(
        [],
        cibleQuantite(
          id,
          contenance,
          collection,
          estVenteFlash,
          flashId,
          campaignId,
        ),
        mode,
        nouvelleQuantite,
      );
      if (resultat.refuse) {
        Alert.alert("Vente flash", MESSAGE_CAMPAGNE_ABSENTE);
        return;
      }
      setPanier(
        (prev) =>
          modifierQuantitePanier(
            prev,
            cibleQuantite(
              id,
              contenance,
              collection,
              estVenteFlash,
              flashId,
              campaignId,
            ),
            mode,
            nouvelleQuantite,
          ).panier,
      );
    },
    [panier, peutAcheter, messageBlocage],
  );

  /* ===================== SUPPRESSION ===================== */
  const supprimerDuPanier = useCallback(
    (id, contenance, collection, estVenteFlash, flashId, campaignId) => {
      const cible = cibleQuantite(
        id,
        contenance,
        collection,
        estVenteFlash,
        flashId,
        campaignId,
      );
      if (cible.estVenteFlash === true && !campaignIdFlash(cible.campaignId)) {
        setPanier((prev) =>
          prev.filter((article) => !memeLigneFlashSansCampagne(article, cible)),
        );
        return;
      }
      const resultat = modifierQuantitePanier([], cible, "supprimer");
      if (resultat.refuse) {
        Alert.alert("Vente flash", MESSAGE_CAMPAGNE_ABSENTE);
        return;
      }
      setPanier(
        (prev) => modifierQuantitePanier(prev, cible, "supprimer").panier,
      );
    },
    [],
  );

  const viderPanier = useCallback(() => {
    setPanier([]);
  }, []);

  /* ===================== TOTAUX ===================== */
  const total = useMemo(() => {
    return panier.reduce((sum, p) => sum + p.prix * p.quantite, 0);
  }, [panier]);

  const totalItems = useMemo(() => {
    const t = panier.reduce((sum, p) => sum + p.quantite, 0);
    return t;
  }, [panier]);

  const nombreArticles = useMemo(() => {
    return panier.length; // Nombre de lignes différentes
  }, [panier]);

  /* ===================== CONTEXT VALUE ===================== */
  const value = useMemo(
    () => ({
      panier,
      ajouterAuPanier,
      incrementQuantity,
      decrementQuantity,
      setQuantity,
      supprimerDuPanier,
      viderPanier,
      total,
      totalItems,
      nombreArticles,
    }),
    [
      panier,
      total,
      totalItems,
      nombreArticles,
      ajouterAuPanier,
      incrementQuantity,
      decrementQuantity,
      setQuantity,
      supprimerDuPanier,
      viderPanier,
    ],
  );

  return (
    <PanierContext.Provider value={value}>{children}</PanierContext.Provider>
  );
};
