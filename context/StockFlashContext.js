import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import { collection, getDocs, onSnapshot } from "firebase/firestore";
import { db } from "../src/firebaseConfig";

const StockFlashContext = createContext(null);

export const useStockFlash = () => {
  const contexte = useContext(StockFlashContext);
  if (!contexte) {
    throw new Error("useStockFlash doit être utilisé dans StockFlashProvider");
  }
  return contexte;
};

export function identifiantProduitFlash(article) {
  const brut = String(article?.productId || article?.id || "").trim();
  return brut.replace(/-\d+ml$/i, "");
}

export function campaignIdFlashStock(valeur) {
  if (typeof valeur !== "string") return "";
  return valeur.trim();
}

export function cleStockFlash(article) {
  const campaignId = campaignIdFlashStock(article?.campaignId);
  const productId = identifiantProduitFlash(article);
  const contenance =
    typeof article?.contenance === "string" ? article.contenance.trim() : "";
  if (!campaignId || !productId || !contenance) return "";
  return `${campaignId}::${productId}::${contenance}`;
}

export function lireQuantiteDisponible(valeur) {
  if (!Number.isSafeInteger(valeur) || valeur < 0) return null;
  return valeur;
}

function campagneEncoreOuverte(documentFlash, maintenant) {
  const campaignId = campaignIdFlashStock(documentFlash?.campaignId);
  const fin = documentFlash?.endTimestamp;
  return (
    campaignId !== "" &&
    typeof fin === "number" &&
    Number.isFinite(fin) &&
    fin > maintenant
  );
}

export function construireCarteStockFlash(documents, maintenant = Date.now()) {
  const carte = {};
  for (const documentFlash of documents || []) {
    if (!campagneEncoreOuverte(documentFlash, maintenant)) continue;
    const campaignId = campaignIdFlashStock(documentFlash.campaignId);
    const lignes = Array.isArray(documentFlash.produitsDetail)
      ? documentFlash.produitsDetail
      : [];
    for (const ligne of lignes) {
      const productId = String(ligne?.productId ?? "").trim();
      const contenance =
        typeof ligne?.contenance === "string" ? ligne.contenance.trim() : "";
      if (!productId || !contenance) continue;
      const reste = lireQuantiteDisponible(ligne?.quantiteDisponible);
      carte[`${campaignId}::${productId}::${contenance}`] = reste;
    }
  }
  return carte;
}

export function quantiteFlashDansListe(articles, article) {
  const cle = cleStockFlash(article);
  if (!cle) return 0;
  return (Array.isArray(articles) ? articles : []).reduce((total, item) => {
    if (item?.estVenteFlash !== true) return total;
    if (cleStockFlash(item) !== cle) return total;
    const quantite = Number(item.quantite ?? item.quantity ?? 1);
    return total + (Number.isSafeInteger(quantite) && quantite > 0 ? quantite : 0);
  }, 0);
}

export function messageStockInsuffisant(article, reste) {
  const nom = article?.nom || article?.nomAffichage || "ce produit";
  return `Stock insuffisant : il ne reste que ${reste} exemplaire${
    reste > 1 ? "s" : ""
  } de ${nom} en vente flash. Veuillez modifier votre quantité.`;
}

export function StockFlashProvider({ children }) {
  const [etat, setEtat] = useState("chargement");
  const [carte, setCarte] = useState({});
  const [erreur, setErreur] = useState("");
  const chargementRef = useRef(null);
  const appState = useRef(AppState.currentState);

  const rafraichir = useCallback(async () => {
    if (chargementRef.current) return chargementRef.current;

    const travail = (async () => {
      try {
        const snapshot = await getDocs(collection(db, "flash_sales"));
        const documents = snapshot.docs.map((documentFlash) => documentFlash.data());
        const suivante = construireCarteStockFlash(documents, Date.now());
        setCarte(suivante);
        setEtat("pret");
        setErreur("");
        return { ok: true, carte: suivante };
      } catch (error) {
        setCarte({});
        setEtat("erreur");
        setErreur(
          "Le stock des ventes flash n'a pas pu être vérifié. Aucun nouvel achat flash n'est possible pour le moment.",
        );
        return { ok: false, carte: {} };
      } finally {
        chargementRef.current = null;
      }
    })();

    chargementRef.current = travail;
    return travail;
  }, []);

  useEffect(() => {
    const arreter = onSnapshot(
      collection(db, "flash_sales"),
      (snapshot) => {
        const documents = snapshot.docs.map((documentFlash) => documentFlash.data());
        setCarte(construireCarteStockFlash(documents, Date.now()));
        setEtat("pret");
        setErreur("");
      },
      () => {
        setCarte({});
        setEtat("erreur");
        setErreur(
          "Le stock des ventes flash n'a pas pu être vérifié. Aucun nouvel achat flash n'est possible pour le moment.",
        );
      },
    );
    return () => arreter();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextState === "active"
      ) {
        rafraichir();
      }
      appState.current = nextState;
    });
    return () => sub.remove();
  }, [rafraichir]);

  const resteLigne = useCallback(
    (article) => {
      if (etat !== "pret") return null;
      const cle = cleStockFlash(article);
      if (!cle) return null;
      if (!Object.prototype.hasOwnProperty.call(carte, cle)) return 0;
      return carte[cle];
    },
    [carte, etat],
  );

  const value = useMemo(
    () => ({
      etat,
      carte,
      erreur,
      rafraichir,
      resteLigne,
    }),
    [etat, carte, erreur, rafraichir, resteLigne],
  );

  return (
    <StockFlashContext.Provider value={value}>
      {children}
    </StockFlashContext.Provider>
  );
}
