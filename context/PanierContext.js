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
import {
  messageStockInsuffisant,
  quantiteFlashDansListe,
  useStockFlash,
} from "./StockFlashContext";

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
  const { rafraichir: rafraichirStockFlash, erreur: erreurStockFlash } =
    useStockFlash();
  const [panier, setPanier] = useState([]);
  const [hydratedUid, setHydratedUid] = useState(null);
  const panierRef = useRef([]);
  panierRef.current = panier;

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
  const controlerQuotaFlash = useCallback(
    async (article, quantiteApres) => {
      if (article?.estVenteFlash !== true) return { ok: true };
      const lecture = await rafraichirStockFlash();
      if (!lecture?.ok) {
        Alert.alert(
          "Stock flash non confirmé",
          erreurStockFlash ||
            "Le stock des ventes flash n'a pas pu être vérifié. Aucun nouvel achat flash n'est possible pour le moment.",
        );
        return { ok: false };
      }
      const cle = `${campaignIdFlash(article.campaignId) || ""}::${identifiantProduitDisponibilite(article)}::${
        typeof article.contenance === "string" ? article.contenance.trim() : ""
      }`;
      const reste = Object.prototype.hasOwnProperty.call(lecture.carte, cle)
        ? lecture.carte[cle]
        : 0;
      if (!Number.isSafeInteger(reste) || reste < 0) {
        Alert.alert(
          "Stock flash non confirmé",
          "Le stock restant de cette vente flash n'a pas pu être confirmé. Aucun nouvel achat flash n'est possible pour le moment.",
        );
        return { ok: false };
      }
      if (quantiteApres > reste) {
        Alert.alert("Stock insuffisant", messageStockInsuffisant(article, reste));
        return { ok: false };
      }
      return { ok: true, reste };
    },
    [rafraichirStockFlash, erreurStockFlash],
  );

  const ajouterAuPanier = useCallback(async (produit) => {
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

    if (estVenteFlash) {
      const quantiteAjoutee = Number(produit.quantite || 1);
      const deja = quantiteFlashDansListe(panierRef.current, {
        ...produit,
        campaignId,
      });
      const controle = await controlerQuotaFlash(
        { ...produit, campaignId },
        deja + quantiteAjoutee,
      );
      if (!controle.ok) return false;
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
  }, [peutAcheter, messageBlocage, controlerQuotaFlash]);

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
    async (id, contenance, collection, estVenteFlash, flashId, campaignId) => {
      const ligne = panierRef.current.find(
        (article) =>
          article.id === id &&
          article.contenance === contenance &&
          (article.collection || "") === (collection || "") &&
          Boolean(article.estVenteFlash) === Boolean(estVenteFlash) &&
          (estVenteFlash !== true ||
            (article.campaignId || null) === (campaignId || null)),
      );
      const productId = identifiantProduitDisponibilite(ligne || { id, productId: id });
      if (!peutAcheter(productId)) {
        Alert.alert("Produit indisponible", messageBlocage(productId));
        return;
      }
      if (estVenteFlash === true || ligne?.estVenteFlash === true) {
        const cibleFlash = ligne || {
          id,
          productId: id,
          contenance,
          campaignId,
          estVenteFlash: true,
        };
        const deja = quantiteFlashDansListe(panierRef.current, cibleFlash);
        const controle = await controlerQuotaFlash(cibleFlash, deja + 1);
        if (!controle.ok) return;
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
    [peutAcheter, messageBlocage, controlerQuotaFlash],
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
    async (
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
        const ligne = panierRef.current.find(
          (article) =>
            article.id === id &&
            article.contenance === contenance &&
            (article.collection || "") === (collection || "") &&
            Boolean(article.estVenteFlash) === Boolean(estVenteFlash) &&
            (estVenteFlash !== true ||
              (article.campaignId || null) === (campaignId || null)),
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
          if (estVenteFlash === true || ligne?.estVenteFlash === true) {
            const cibleFlash = ligne || {
              id,
              productId: id,
              contenance,
              campaignId,
              estVenteFlash: true,
            };
            const autres =
              quantiteFlashDansListe(panierRef.current, cibleFlash) -
              quantiteActuelle;
            const controle = await controlerQuotaFlash(
              cibleFlash,
              autres + Number(nouvelleQuantite),
            );
            if (!controle.ok) return;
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
    [peutAcheter, messageBlocage, controlerQuotaFlash],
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
