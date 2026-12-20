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
import { API_BASE_URL } from "../src/runtimeConfig";

const DisponibiliteContext = createContext(null);

export const useDisponibilite = () => {
  const contexte = useContext(DisponibiliteContext);
  if (!contexte) {
    throw new Error("useDisponibilite doit être utilisé dans DisponibiliteProvider");
  }
  return contexte;
};

export function identifiantProduitDisponibilite(article) {
  const brut = String(article?.productId || article?.id || "").trim();
  return brut.replace(/-\d+ml$/i, "");
}

export function DisponibiliteProvider({ children }) {
  const [etat, setEtat] = useState("chargement");
  const [carte, setCarte] = useState({});
  const [erreur, setErreur] = useState("");
  const chargementRef = useRef(null);

  const rafraichir = useCallback(async () => {
    if (chargementRef.current) return chargementRef.current;

    const travail = (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/products/availability`);
        const texte = await response.text();
        let data = null;
        try {
          data = JSON.parse(texte);
        } catch {
          data = null;
        }

        if (!response.ok || !Array.isArray(data?.products)) {
          setCarte({});
          setEtat("erreur");
          setErreur(
            data?.message ||
              "La disponibilité des produits n'a pas pu être vérifiée.",
          );
          return { ok: false, carte: {} };
        }

        const suivante = {};
        for (const item of data.products) {
          const productId = String(item?.productId || "").trim();
          if (!productId) continue;
          suivante[productId] = item.disponible === true;
        }
        setCarte(suivante);
        setEtat("pret");
        setErreur("");
        return { ok: true, carte: suivante };
      } catch {
        setCarte({});
        setEtat("erreur");
        setErreur("La disponibilité des produits n'a pas pu être vérifiée.");
        return { ok: false, carte: {} };
      } finally {
        chargementRef.current = null;
      }
    })();

    chargementRef.current = travail;
    return travail;
  }, []);

  useEffect(() => {
    rafraichir();
  }, [rafraichir]);

  useEffect(() => {
    const abonnement = AppState.addEventListener("change", (etatApp) => {
      if (etatApp === "active") rafraichir();
    });
    return () => abonnement.remove();
  }, [rafraichir]);

  const statutProduit = useCallback(
    (productId) => {
      const id = String(productId || "").trim();
      if (!id) return "inconnu";
      if (etat !== "pret") return "inconnu";
      if (!Object.prototype.hasOwnProperty.call(carte, id)) return "inconnu";
      return carte[id] ? "disponible" : "indisponible";
    },
    [carte, etat],
  );

  const peutAcheter = useCallback(
    (productId) => statutProduit(productId) === "disponible",
    [statutProduit],
  );

  const messageBlocage = useCallback(
    (productId) => {
      const statut = statutProduit(productId);
      if (statut === "indisponible") {
        return "Ce produit est actuellement indisponible. Il ne peut pas être acheté.";
      }
      if (statut === "inconnu") {
        return (
          erreur ||
          "La disponibilité de ce produit n'a pas pu être confirmée. L'achat est bloqué pour le moment."
        );
      }
      return "";
    },
    [erreur, statutProduit],
  );

  const value = useMemo(
    () => ({
      etat,
      erreur,
      rafraichir,
      statutProduit,
      peutAcheter,
      messageBlocage,
    }),
    [etat, erreur, rafraichir, statutProduit, peutAcheter, messageBlocage],
  );

  return (
    <DisponibiliteContext.Provider value={value}>
      {children}
    </DisponibiliteContext.Provider>
  );
}
