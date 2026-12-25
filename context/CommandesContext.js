// context/CommandesContext.js
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "./AuthContext";
import { db } from "../src/firebaseConfig";
import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";

const COMMANDES_KEY = "@app_commandes";
const TEMP_COMMANDES_KEY = "@app_commandes_temp";
const COMMANDES_MASQUEES_KEY = (uid) => `@commandes_masquees_${uid}`;

const STATUTS_COMMANDE_PAYEE = ["payée", "payee", "paid"];
const STATUTS_PAIEMENT_EN_COURS = [
  "processing",
  "requires_action",
  "requires_confirmation",
  "requires_capture",
];
const STATUTS_TENTATIVE_PROTEGEE = [
  "creating",
  "created",
  "uncertain",
  "succeeded",
];
const STATUTS_TENTATIVE_TERMINEE = ["canceled", "refused"];
const STATUTS_COMMANDE_SUPPRIMABLES = [
  "en_attente",
  "pending",
  "en attente",
  "non payé",
];

function normaliserStatutCommande(valeur) {
  return String(valeur || "")
    .trim()
    .toLowerCase();
}

function commandeProtegeeFinancierement(commande) {
  if (!commande || typeof commande !== "object") return false;

  const statut = normaliserStatutCommande(commande.statut);
  const statutPaiement = normaliserStatutCommande(commande.stripePaymentStatus);
  const statutTentative = normaliserStatutCommande(
    commande.paymentCreationAttempt?.status,
  );

  const estPayee = STATUTS_COMMANDE_PAYEE.includes(statut);
  const paiementConfirme = statutPaiement === "succeeded";
  const paiementEnCours = STATUTS_PAIEMENT_EN_COURS.includes(statutPaiement);
  const tentativeProtegee = STATUTS_TENTATIVE_PROTEGEE.includes(statutTentative);
  const tentativeNonTerminee =
    statutTentative !== "" &&
    !STATUTS_TENTATIVE_TERMINEE.includes(statutTentative);

  return Boolean(
    estPayee ||
      paiementConfirme ||
      paiementEnCours ||
      commande.stripePaymentIntentId ||
      tentativeProtegee ||
      tentativeNonTerminee,
  );
}

function commandeTemporaireAppartientAuCompte(cmd, uid, firebaseCommandes) {
  if (!cmd || cmd.temp !== true || !cmd.id || !uid) return false;

  const proprietaire = String(cmd.userId || "");
  if (proprietaire && proprietaire !== String(uid)) return false;
  if (proprietaire === String(uid)) return true;

  return (firebaseCommandes || []).some(
    (commandeFirebase) =>
      String(commandeFirebase?.guestOrderId || "") === String(cmd.id),
  );
}

function commandeTemporaireDejaMigree(cmd, firebaseCommandes) {
  if (!cmd?.id) return false;
  return (firebaseCommandes || []).some(
    (commandeFirebase) =>
      String(commandeFirebase?.guestOrderId || "") === String(cmd.id),
  );
}

function selectionnerTemporairesDuCompte(tempList, uid, firebaseCommandes) {
  return (Array.isArray(tempList) ? tempList : []).filter((cmd) => {
    if (!commandeTemporaireAppartientAuCompte(cmd, uid, firebaseCommandes)) {
      return false;
    }
    return !commandeTemporaireDejaMigree(cmd, firebaseCommandes);
  });
}

function campaignIdArticle(article) {
  if (typeof article?.campaignId !== "string") return null;
  const campaignId = article.campaignId.trim();
  return campaignId === "" ? null : campaignId;
}

function genererCleUniqueArticle(article) {
  const productId = article.productId || article.id || "";
  const contenance = article.contenance || "std";
  const collection = article.collection || "";
  const estVenteFlash = article.estVenteFlash ? "flash" : "normal";
  const flashId = article.estVenteFlash
    ? article.flashId || "flash-sans-id"
    : "";
  const reductionAppliquee = article.reductionAppliquee || 0;
  const base = `${productId}_${contenance}_${collection}_${estVenteFlash}_${flashId}_${reductionAppliquee}`;
  if (article.estVenteFlash !== true) return base;
  const campaignId = campaignIdArticle(article) || "flash-sans-campagne";
  return `${base}_${campaignId}`;
}

function formaterArticlesAvecContenance(articles) {
  if (!Array.isArray(articles)) return [];
  return articles.map((article) => {
    const venteFlash = article?.estVenteFlash === true;
    const cleUnique = venteFlash
      ? genererCleUniqueArticle(article)
      : article.cleUnique || genererCleUniqueArticle(article);

    const formate = {
      id: article.id ?? article.productId ?? `tmp-${Date.now()}`,
      nom: article.nom ?? article.name ?? "Produit sans nom",
      nomComplet:
        article.nomComplet ??
        (article.contenance
          ? `${article.nom ?? article.name} - ${article.contenance}`
          : (article.nom ?? article.name)),
      contenance: article.contenance ?? "100ml",
      prix: article.prix ?? article.price ?? 0,
      quantite: article.quantite ?? article.quantity ?? 1,
      image: article.image ?? "",
      productId: article.productId ?? article.id ?? "",
      cartItemId: venteFlash ? cleUnique : article.cartItemId || cleUnique,
      nomAffichage: article.nomAffichage ?? article.nomComplet ?? article.nom,
      estVenteFlash: article.estVenteFlash ?? false,
      flashId: article.flashId ?? null,
      prixFlash: article.prixFlash ?? null,
      prixNormal: article.prixNormal ?? article.ancienPrix ?? null,
      ancienPrix: article.ancienPrix ?? article.prixNormal ?? null,
      collection: article.collection ?? "",
      reductionAppliquee: article.reductionAppliquee ?? 0,
      cleUnique,
    };
    if (venteFlash) formate.campaignId = campaignIdArticle(article);
    return formate;
  });
}

function controlerArticlesFlash(articles) {
  if (!Array.isArray(articles)) return;
  for (const article of articles) {
    if (!article || article.estVenteFlash !== true) continue;
    const campaignId = campaignIdArticle(article);
    if (!campaignId) {
      const erreur = new Error(
        "Cette vente flash n'a pas d'identifiant de campagne. La commande n'a pas été enregistrée.",
      );
      erreur.code = "CAMPAGNE_FLASH_REQUISE";
      throw erreur;
    }
  }
}

function fingerprintArticles(articles = []) {
  if (!Array.isArray(articles)) return "";
  return articles
    .map((article) => {
      const base = `${article.productId || article.id}|${article.contenance || ""}|${Number(article.prix || 0).toFixed(2)}|${article.quantite || 1}|${article.estVenteFlash ? 1 : 0}`;
      if (article.estVenteFlash !== true) return base;
      return `${base}|${campaignIdArticle(article) || ""}|${typeof article.flashId === "string" ? article.flashId : ""}`;
    })
    .sort()
    .join("||");
}

function fusionnerArticlesIdentiques(articlesExistants, nouvelArticle) {
  const articlesFusionnes = [...articlesExistants];
  const cleNouvelArticle =
    nouvelArticle.cleUnique || genererCleUniqueArticle(nouvelArticle);

  const indexExistant = articlesFusionnes.findIndex((article) => {
    const cleExistante = article.cleUnique || genererCleUniqueArticle(article);
    return cleExistante === cleNouvelArticle;
  });

  if (indexExistant !== -1) {
    articlesFusionnes[indexExistant] = {
      ...articlesFusionnes[indexExistant],
      quantite:
        (articlesFusionnes[indexExistant].quantite || 1) +
        (nouvelArticle.quantite || 1),
      cartItemId: articlesFusionnes[indexExistant].cartItemId,
    };
    return { articles: articlesFusionnes, fusionne: true };
  }

  const cleUnique = genererCleUniqueArticle(nouvelArticle);
  articlesFusionnes.push({
    ...nouvelArticle,
    cartItemId: cleUnique,
    cleUnique,
    quantite: nouvelArticle.quantite || 1,
  });
  return { articles: articlesFusionnes, fusionne: false };
}

const CommandesContext = createContext();
export const useCommandes = () => useContext(CommandesContext);

export const CommandesProvider = ({ children }) => {
  const { user, isGuest } = useAuth();
  const [commandes, setCommandes] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const isFetchingRef = useRef(false);
  const lastFetchRef = useRef(0);

  /* ============================
     UTILITAIRES
  ============================ */

  const sanitizeForFirestore = (obj) => {
    const cleanObj = {};
    for (const key in obj) {
      if (obj[key] !== undefined) cleanObj[key] = obj[key];
    }
    return cleanObj;
  };

  // Construit une commande propre pour les migrations Firestore.
  // Aucun champ Stripe ou champ serveur provenant du cache n'est recopié.
  const construireCommandePourMigration = (
    commande,
    { id, userId, guestOrderId },
  ) => {
    controlerArticlesFlash(commande?.articles);
    const articles = formaterArticlesAvecContenance(commande?.articles || []);
    controlerArticlesFlash(articles);

    const totalSource =
      commande?.total !== undefined && commande?.total !== null
        ? Number(commande.total)
        : NaN;

    const total = Number.isFinite(totalSource)
      ? totalSource
      : articles.reduce(
          (sum, article) =>
            sum + (Number(article.prix) || 0) * (Number(article.quantite) || 1),
          0,
        );

    const statut = String(commande?.statut || "en_attente").toLowerCase();

    if (!["en_attente", "pending", "en attente", "non payé"].includes(statut)) {
      throw new Error(`Migration refusée : statut non autorisé (${statut})`);
    }

    return sanitizeForFirestore({
      id,
      userId,
      guestOrderId,
      temp: false,
      date: commande?.date,
      articles,
      total,
      statut,

      adresseLivraison: commande?.adresseLivraison || {},

      clientSnapshot: {
        prenom: commande?.clientSnapshot?.prenom || user?.prenom || "",
        nom: commande?.clientSnapshot?.nom || user?.nom || "",
        email: commande?.clientSnapshot?.email || user?.email || "",
        telephone: commande?.clientSnapshot?.telephone || user?.telephone || "",
      },

      provenance: commande?.provenance,

      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      reductionAppliquee: commande?.reductionAppliquee ?? 0,
      montantReduction: commande?.montantReduction ?? 0,
      codePromo: commande?.codePromo,
    });
  };

  const getNomAffichageArticle = useCallback((article) => {
    if (!article) return "Produit inconnu";
    const nom =
      article.nomAffichage ?? article.nomComplet ?? article.nom ?? article.name;
    const contenance = article.contenance;
    if (contenance && nom && !nom.includes(contenance)) {
      return `${nom} - ${contenance}`;
    }
    return nom || "Produit";
  }, []);

  /* ============================
     TEMP COMMANDES HELPERS
  ============================ */

  // ✅ Rend la suppression temp robuste (supprime aussi si on lui passe un commandeId “normal”)
  const supprimerCommandeTemp = useCallback(async (tempIdOrCommandeId) => {
    try {
      const tempStored = await AsyncStorage.getItem(TEMP_COMMANDES_KEY);
      const tempList = tempStored ? JSON.parse(tempStored) : [];
      const updatedTemp = Array.isArray(tempList)
        ? tempList.filter((c) => c.id !== tempIdOrCommandeId)
        : [];
      await AsyncStorage.setItem(
        TEMP_COMMANDES_KEY,
        JSON.stringify(updatedTemp),
      );

      setCommandes((prev) => prev.filter((c) => c.id !== tempIdOrCommandeId));
      return true;
    } catch (e) {
      console.warn("❌ supprimerCommandeTemp error:", e);
      return false;
    }
  }, []);

  /* ============================
     RECHARGER COMMANDES
  ============================ */

  const rechargerCommandes = useCallback(async (forcer = false, propagerErreur = false) => {
    if (forcer) {
      while (isFetchingRef.current) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    } else if (isFetchingRef.current || isLoading) {
      return;
    }
    const now = Date.now();
    if (!forcer && now - lastFetchRef.current < 2000) return;

    try {
      isFetchingRef.current = true;
      setIsLoading(true);
      lastFetchRef.current = now;

      const tempStored = await AsyncStorage.getItem(TEMP_COMMANDES_KEY);
      const tempList = tempStored ? JSON.parse(tempStored) : [];

      if (isGuest || !user?.uid) {
        const stored = await AsyncStorage.getItem(COMMANDES_KEY);
        const saved = stored ? JSON.parse(stored) : [];
        setCommandes([...(tempList || []), ...(saved || [])]);
        return;
      }

      const commandesCol = collection(db, "commandes");
      const q = query(commandesCol, where("userId", "==", user.uid));
      const snapshot = await getDocs(q);

      const firebaseCommandes = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        articles: formaterArticlesAvecContenance(d.data().articles || []),
      }));

      // Récupérer les commandes masquées sur ce téléphone
      const masquéesStored = await AsyncStorage.getItem(
        COMMANDES_MASQUEES_KEY(user.uid),
      );

      const listeMasquees = masquéesStored ? JSON.parse(masquéesStored) : [];

      const commandesMasquees = new Set(
        Array.isArray(listeMasquees) ? listeMasquees.map(String) : [],
      );

      const temporairesDuCompte = selectionnerTemporairesDuCompte(
        tempList,
        user.uid,
        firebaseCommandes,
      );

      const commandesFusionnees = [
        ...temporairesDuCompte,
        ...firebaseCommandes,
      ].filter((cmd) => !commandesMasquees.has(String(cmd.id)));

      setCommandes(commandesFusionnees);
      await AsyncStorage.setItem(
        `${COMMANDES_KEY}_${user.uid}`,
        JSON.stringify(commandesFusionnees),
      );

      // Migration sécurisée des commandes temporaires vers Firestore
      for (const cmd of tempList || []) {
        if (!user?.uid || !cmd?.temp || !cmd?.id) continue;
        if (
          !commandeTemporaireAppartientAuCompte(
            cmd,
            user.uid,
            firebaseCommandes,
          )
        ) {
          continue;
        }

        try {
          const commandesCol = collection(db, "commandes");

          // Vérifier si cette commande a déjà été migrée
          const recherche = query(
            commandesCol,
            where("userId", "==", user.uid),
            where("guestOrderId", "==", cmd.id),
          );

          const existante = await getDocs(recherche);

          let commandeFirestoreId;

          if (!existante.empty) {
            commandeFirestoreId = existante.docs[0].id;
          } else {
            commandeFirestoreId = `CMD-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 9)}`;

            const commandePropre = construireCommandePourMigration(cmd, {
              id: commandeFirestoreId,
              userId: user.uid,
              guestOrderId: cmd.id,
            });

            await setDoc(
              doc(db, "commandes", commandeFirestoreId),
              commandePropre,
            );
          }

          // Vérifier que la commande existe bien avant de supprimer la copie locale
          const verification = await getDoc(
            doc(db, "commandes", commandeFirestoreId),
          );

          if (!verification.exists()) {
            throw new Error("Commande non retrouvée après migration");
          }

          await supprimerCommandeTemp(cmd.id);

          if (__DEV__)
            console.log("✅ Commande temporaire migrée :", commandeFirestoreId);
        } catch (migrationError) {
          console.warn(
            "❌ Migration temporaire impossible :",
            cmd.id,
            migrationError,
          );
        }
      }

      const tempApresMigration = await AsyncStorage.getItem(TEMP_COMMANDES_KEY);
      const tempListApresMigration = tempApresMigration
        ? JSON.parse(tempApresMigration)
        : [];
      const temporairesRestantes = selectionnerTemporairesDuCompte(
        tempListApresMigration,
        user.uid,
        firebaseCommandes,
      );
      const commandesAlignees = [
        ...temporairesRestantes,
        ...firebaseCommandes,
      ].filter((cmd) => !commandesMasquees.has(String(cmd.id)));

      setCommandes(commandesAlignees);
      await AsyncStorage.setItem(
        `${COMMANDES_KEY}_${user.uid}`,
        JSON.stringify(commandesAlignees),
      );
    } catch (err) {
      console.warn("❌ Erreur rechargement commandes :", err);
      if (propagerErreur) throw err;
    } finally {
      setIsLoading(false);
      isFetchingRef.current = false;
    }
  }, [user?.uid, isGuest, isLoading, supprimerCommandeTemp]);

  useEffect(() => {
    rechargerCommandes();
  }, [rechargerCommandes]);

  /* ============================
     FUSION COMMANDES INVITÉ -> FIRESTORE
  ============================ */

  const fusionnerCommandesInvité = useCallback(
    async (userId, guestUid, isCurrentSession) => {
      try {
        if (!userId || !guestUid || typeof isCurrentSession !== "function") {
          throw new Error("Autorisation de migration invalide");
        }

        if (!isCurrentSession()) {
          throw new Error("Session invalide avant migration");
        }

        const stored = await AsyncStorage.getItem(COMMANDES_KEY);

        if (!isCurrentSession()) {
          throw new Error("Session modifiee apres lecture locale");
        }

        const locales = stored ? JSON.parse(stored) : [];

        if (!Array.isArray(locales)) {
          throw new Error("Stockage local invalide");
        }


        const commandesInvitees = locales.filter(
          (cmd) => cmd && cmd.userId === guestUid,
        );

        const idsInvites = new Set();
        for (const cmd of commandesInvitees) {
          const id = String(cmd.id || "").trim();

          if (!id) {
            throw new Error(
              "Commande invitee sans identifiant : migration interrompue.",
            );
          }

          if (idsInvites.has(id)) {
            throw new Error(
              `Identifiant de commande invite duplique : ${id}`,
            );
          }

          idsInvites.add(id);
        }

        const aMigrer = commandesInvitees;

        const idsVerifies = new Set();
        const commandesFusionnees = [];

        for (const commandeInvite of aMigrer) {
          if (!isCurrentSession()) {
            throw new Error("Session modifiee pendant la migration");
          }

          const q = query(
            collection(db, "commandes"),
            where("userId", "==", userId),
            where("guestOrderId", "==", commandeInvite.id)
          );

          let snapshot = await getDocs(q);

          if (!isCurrentSession()) {
            throw new Error("Session modifiee apres verification Firestore");
          }

          if (snapshot.empty) {
            const newId = "CMD-" + Date.now() + "-" + Math.random().toString(36).slice(2, 11);

            const cmdFirestore = construireCommandePourMigration(
              commandeInvite,
              {
                id: newId,
                userId,
                guestOrderId: commandeInvite.id,
              }
            );

            if (!isCurrentSession()) {
              throw new Error("Session modifiee avant enregistrement");
            }

            await setDoc(doc(db, "commandes", newId), cmdFirestore);

            if (!isCurrentSession()) {
              throw new Error("Session modifiee apres enregistrement");
            }

            snapshot = await getDocs(q);

            if (!isCurrentSession()) {
              throw new Error("Session modifiee apres verification");
            }
          }

          if (snapshot.empty) {
            throw new Error(
              "Verification Firestore echouee : " + commandeInvite.id
            );
          }

          const document = snapshot.docs[0];
          idsVerifies.add(String(commandeInvite.id));

          commandesFusionnees.push({
            id: document.id,
            ...document.data(),
            articles: formaterArticlesAvecContenance(
              document.data().articles || []
            ),
          });
        }

        if (!isCurrentSession()) {
          throw new Error("Session modifiee avant nettoyage local");
        }

        if (idsVerifies.size > 0) {
          const latestStored = await AsyncStorage.getItem(COMMANDES_KEY);

          if (!isCurrentSession()) {
            throw new Error("Session modifiee apres lecture avant nettoyage");
          }

          const latest = latestStored ? JSON.parse(latestStored) : [];

          if (!Array.isArray(latest)) {
            throw new Error("Stockage local invalide avant nettoyage");
          }


          const restantes = latest.filter(
            (cmd) =>
              !(
                cmd &&
                cmd.userId === guestUid &&
                idsVerifies.has(String(cmd.id))
              )
          );

          if (!isCurrentSession()) {
            throw new Error("Session modifiee juste avant nettoyage local");
          }

          if (restantes.length) {
            await AsyncStorage.setItem(
              COMMANDES_KEY,
              JSON.stringify(restantes)
            );
          } else {
            await AsyncStorage.removeItem(COMMANDES_KEY);
          }
        }

        return {
          success: true,
          count: idsVerifies.size,
          commandesFusionnees,
        };
      } catch (error) {
        console.error("Erreur fusion commandes invite :", error);
        return {
          success: false,
          error: error.message,
          commandesFusionnees: [],
        };
      }
    },
    [construireCommandePourMigration, user]
  );
  const migratedUidRef = useRef(null);
  const migrationLockRef = useRef(null);
  const migrationMountedRef = useRef(false);
  const migrationCallbacksRef = useRef(null);
  const migrationSessionRef = useRef(null);
  const [migrationRetryTick, setMigrationRetryTick] = useState(0);

  migrationCallbacksRef.current = {
    fusionner: fusionnerCommandesInvité,
    recharger: rechargerCommandes,
  };

  migrationSessionRef.current = {
    uid: user?.uid ? String(user.uid) : null,
    isGuest: !!isGuest,
  };

  useEffect(() => {
    migrationMountedRef.current = true;

    return () => {
      migrationMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const cleanup = () => {
      cancelled = true;
    };

    if (isGuest || !user?.uid) {
      migratedUidRef.current = null;
      return cleanup;
    }

    const uid = String(user.uid);

    if (migratedUidRef.current === uid) return cleanup;

    // Un verrou existant doit être libéré par son propriétaire.
    // On ne l'écrase jamais, même si l'UID a changé.
    if (migrationLockRef.current !== null) return cleanup;

    const token = Symbol("migration-commandes-invite");
    migrationLockRef.current = { uid, token };

    const isCurrentSession = () => {
      const current = migrationSessionRef.current;

      return (
        !cancelled &&
        !!current &&
        !current.isGuest &&
        current.uid === uid &&
        migrationLockRef.current?.token === token
      );
    };

    const migrateGuestOrders = async () => {
      try {
        const marker = await AsyncStorage.getItem(
          "@guest_order_migration"
        );

        if (!isCurrentSession()) return;

        if (!marker) {
          migratedUidRef.current = uid;
          return;
        }

        let authorization;

        try {
          authorization = JSON.parse(marker);
        } catch (parseError) {
          throw new Error(
            "Marqueur de migration invité invalide : conservation pour intervention.",
            { cause: parseError },
          );
        }

        const guestUid = authorization?.guestUid;
        const targetUid = authorization?.targetUid;

        if (
          typeof guestUid !== "string" ||
          !guestUid.startsWith("guest_") ||
          targetUid !== uid
        ) {
          throw new Error(
            "Autorisation de migration invitée invalide ou destinée à un autre compte.",
          );
        }

        const callbacks = migrationCallbacksRef.current;

        if (!callbacks?.fusionner || !callbacks?.recharger) {
          throw new Error("Fonctions de migration indisponibles");
        }

        const result = await callbacks.fusionner(
          uid,
          guestUid,
          isCurrentSession
        );

        if (!isCurrentSession()) return;

        if (!result?.success) {
          throw new Error(
            result?.error || "Echec de la migration"
          );
        }

        if (!isCurrentSession()) return;

        await migrationCallbacksRef.current.recharger(true, true);

        if (!isCurrentSession()) return;

        await AsyncStorage.removeItem("@guest_order_migration");

        if (isCurrentSession()) {
          migratedUidRef.current = uid;

          if (__DEV__) {
            console.log("Migration invite terminee :", result.count);
          }
        }
      } catch (error) {
        if (isCurrentSession()) {
          console.warn("Erreur migration commandes invite :", error);
          migratedUidRef.current = null;
        }
      } finally {
        const ownsLock = migrationLockRef.current?.token === token;

        if (ownsLock) {
          migrationLockRef.current = null;
        }

        const current = migrationSessionRef.current;

        // Si cette exécution a été annulée par un changement de session,
        // relancer l'effet pour la session désormais active.
        if (
          ownsLock &&
          cancelled &&
          migrationMountedRef.current &&
          current &&
          !current.isGuest &&
          current.uid
        ) {
          setMigrationRetryTick((tick) => tick + 1);
        }
      }
    };

    migrateGuestOrders();

    return cleanup;
  }, [isGuest, user?.uid, migrationRetryTick]);
  const getCommandeByGuestOrderId = useCallback(
    async (guestOrderId) => {
      if (!guestOrderId) return null;

      // 1) Mémoire
      const local = commandes.find(
        (c) => c.guestOrderId === guestOrderId && c.userId === user?.uid,
      );
      if (local) return local;

      // 2) Firestore
      if (isGuest || !user?.uid) return null;

      try {
        const commandesCol = collection(db, "commandes");
        const q = query(
          commandesCol,
          where("userId", "==", user.uid),
          where("guestOrderId", "==", guestOrderId),
        );

        const snapshot = await getDocs(q);
        if (snapshot.empty) return null;

        const d = snapshot.docs[0];
        return {
          id: d.id,
          ...d.data(),
          articles: formaterArticlesAvecContenance(d.data().articles || []),
        };
      } catch (e) {
        console.warn("❌ getCommandeByGuestOrderId error:", e);
        return null;
      }
    },
    [commandes, isGuest, user?.uid],
  );
  // Vérifie la contenance des nouveaux articles avant leur enregistrement
  const validerContenancesNouveauxArticles = (articles) => {
    for (const article of articles || []) {
      const contenance =
        typeof article?.contenance === "string"
          ? article.contenance.trim()
          : "";

      if (!contenance) {
        const erreur = new Error(
          `Contenance manquante pour le produit ${article?.productId || article?.id || "inconnu"}`,
        );
        erreur.code = "CONTENANCE_MANQUANTE";
        throw erreur;
      }
    }
  };
  /* ============================
     AJOUTER COMMANDE
  ============================ */

  const ajouterCommande = async (commande, specificUserId = null) => {
    validerContenancesNouveauxArticles(commande?.articles);
    controlerArticlesFlash(commande?.articles);

    const userIdActuel = specificUserId || user?.uid;

    const commandeExistante = commandes.find((c) => {
      const memeUtilisateur = isGuest ? c.temp : c.userId === userIdActuel;
      const estEnAttente = [
        "en_attente",
        "pending",
        "en attente",
        "non payé",
      ].includes((c.statut || "").toLowerCase());
      return memeUtilisateur && estEnAttente;
    });

    let id;
    let cmd;

    if (commandeExistante && commande.articles?.length > 0) {
      controlerArticlesFlash([
        ...(commandeExistante.articles || []),
        ...commande.articles,
      ]);
      let articlesFusionnes = formaterArticlesAvecContenance(
        commandeExistante.articles,
      );

      for (const nouvelArticle of commande.articles) {
        const articleFormate = formaterArticlesAvecContenance([
          nouvelArticle,
        ])[0];
        const result = fusionnerArticlesIdentiques(
          articlesFusionnes,
          articleFormate,
        );
        articlesFusionnes = result.articles;
      }

      controlerArticlesFlash(articlesFusionnes);
      id = commandeExistante.id;
      const nouveauTotal = articlesFusionnes.reduce(
        (sum, a) => sum + (a.prix || 0) * (a.quantite || 1),
        0,
      );

      cmd = {
        ...commandeExistante,
        articles: articlesFusionnes,
        total: nouveauTotal,
        updatedAt: serverTimestamp(),
      };

      setCommandes((prev) => prev.map((c) => (c.id === id ? cmd : c)));

      if (commandeExistante.temp) {
        const tempStored = await AsyncStorage.getItem(TEMP_COMMANDES_KEY);
        const tempList = tempStored ? JSON.parse(tempStored) : [];
        const updatedTemp = (tempList || []).map((c) =>
          c.id === id ? cmd : c,
        );
        await AsyncStorage.setItem(
          TEMP_COMMANDES_KEY,
          JSON.stringify(updatedTemp),
        );
      } else if (!isGuest && user?.uid) {
        await updateDoc(
          doc(db, "commandes", id),
          sanitizeForFirestore({
            articles: cmd.articles,
            total: nouveauTotal,
            updatedAt: serverTimestamp(),
          }),
        );
      } else {
        const storageKey =
          isGuest || !user?.uid
            ? COMMANDES_KEY
            : `${COMMANDES_KEY}_${user.uid}`;
        const stored = await AsyncStorage.getItem(storageKey);
        const saved = stored ? JSON.parse(stored) : [];
        const updatedSaved = (saved || []).map((c) => (c.id === id ? cmd : c));
        await AsyncStorage.setItem(storageKey, JSON.stringify(updatedSaved));
      }

      return cmd;
    }

    id = commande.id || `CMD-${Date.now()}`;

    let articlesFusionnes = [];
    for (const article of commande.articles || []) {
      const articleFormate = formaterArticlesAvecContenance([article])[0];
      const result = fusionnerArticlesIdentiques(
        articlesFusionnes,
        articleFormate,
      );
      articlesFusionnes = result.articles;
    }

    controlerArticlesFlash(articlesFusionnes);

    const estCommandeInvite = isGuest && !specificUserId && !user?.uid;

    cmd = {
      id,
      userId: userIdActuel || null,
      temp: estCommandeInvite || undefined,
      date: commande.date,
      articles: articlesFusionnes,
      total: articlesFusionnes.reduce(
        (sum, a) => sum + (a.prix || 0) * (a.quantite || 1),
        0,
      ),

      statut: commande.statut ?? "en_attente",
      adresseLivraison: commande.adresseLivraison || {},

      // Copie des coordonnées client conservée avec la commande
      clientSnapshot: {
        prenom: commande.clientSnapshot?.prenom || user?.prenom || "",
        nom: commande.clientSnapshot?.nom || user?.nom || "",
        email: commande.clientSnapshot?.email || user?.email || "",
        telephone: commande.clientSnapshot?.telephone || user?.telephone || "",
      },

      provenance: commande.provenance,

      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      reductionAppliquee: commande.reductionAppliquee ?? 0,
      montantReduction: commande.montantReduction ?? 0,
      codePromo: commande.codePromo,
    };

    setCommandes((prev) => [cmd, ...prev]);

    if (specificUserId || (!isGuest && user?.uid)) {
      await setDoc(
        doc(db, "commandes", id),
        sanitizeForFirestore({ ...cmd, temp: false }),
      );
    } else {
      const stored = await AsyncStorage.getItem(COMMANDES_KEY);
      const saved = stored ? JSON.parse(stored) : [];
      await AsyncStorage.setItem(
        COMMANDES_KEY,
        JSON.stringify([cmd, ...(saved || [])]),
      );
    }

    return cmd;
  };

  const ajouterCommandeTemp = async (commande) => {
    validerContenancesNouveauxArticles(commande?.articles);
    controlerArticlesFlash(commande?.articles);

    const id = commande.id || `CMD-TMP-${Date.now()}`;

    let articlesFusionnes = [];
    for (const article of commande.articles || []) {
      const articleFormate = formaterArticlesAvecContenance([article])[0];
      const result = fusionnerArticlesIdentiques(
        articlesFusionnes,
        articleFormate,
      );
      articlesFusionnes = result.articles;
    }

    controlerArticlesFlash(articlesFusionnes);

    const cmd = {
      ...commande,
      id,
      articles: articlesFusionnes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      statut: "en_attente",
      temp: true,
      adresseLivraison: commande.adresseLivraison || {},
      total: articlesFusionnes.reduce(
        (sum, a) => sum + (a.prix || 0) * (a.quantite || 1),
        0,
      ),
      reductionAppliquee: commande.reductionAppliquee ?? 0,
      montantReduction: commande.montantReduction ?? 0,
    };

    const tempStored = await AsyncStorage.getItem(TEMP_COMMANDES_KEY);
    const tempList = tempStored ? JSON.parse(tempStored) : [];
    await AsyncStorage.setItem(
      TEMP_COMMANDES_KEY,
      JSON.stringify([cmd, ...(tempList || [])]),
    );

    setCommandes((prev) => [cmd, ...prev]);
    return cmd;
  };

  /* ============================
     METTRE À JOUR COMMANDE
  ============================ */

  const mettreAJourCommande = async (id, updates) => {
    if (!id) return false;

    try {
      const commandeLocale = commandes.find((c) => c.id === id);

      const updatesAvecFormat = {
        ...updates,
        updatedAt: serverTimestamp(),
      };

      if (updates.articles) {
        controlerArticlesFlash(updates.articles);
        updatesAvecFormat.articles = formaterArticlesAvecContenance(
          updates.articles,
        );
        controlerArticlesFlash(updatesAvecFormat.articles);
      }

      // 1. Commande temporaire : stockage local uniquement
      if (commandeLocale?.temp) {
        const tempStored = await AsyncStorage.getItem(TEMP_COMMANDES_KEY);
        const tempList = tempStored ? JSON.parse(tempStored) : [];

        const updatedTemp = (tempList || []).map((c) =>
          c.id === id ? { ...c, ...updatesAvecFormat } : c,
        );

        await AsyncStorage.setItem(
          TEMP_COMMANDES_KEY,
          JSON.stringify(updatedTemp),
        );

        setCommandes((prev) =>
          prev.map((c) => (c.id === id ? { ...c, ...updatesAvecFormat } : c)),
        );

        return true;
      }

      // 2. Client connecté : Firestore doit confirmer la mise à jour
      if (!isGuest && user?.uid) {
        await updateDoc(
          doc(db, "commandes", id),
          sanitizeForFirestore(updatesAvecFormat),
        );

        // Mise à jour de l'état local seulement après succès Firestore
        setCommandes((prev) =>
          prev.map((c) => (c.id === id ? { ...c, ...updatesAvecFormat } : c)),
        );

        // Le cache local est secondaire : son échec ne doit pas
        // transformer une mise à jour Firestore réussie en échec.
        try {
          const storageKey = `${COMMANDES_KEY}_${user.uid}`;
          const stored = await AsyncStorage.getItem(storageKey);

          if (stored) {
            const saved = JSON.parse(stored);
            const updatedSaved = (saved || []).map((c) =>
              c.id === id ? { ...c, ...updatesAvecFormat } : c,
            );

            await AsyncStorage.setItem(
              storageKey,
              JSON.stringify(updatedSaved),
            );
          }
        } catch (cacheError) {
          console.warn(
            "⚠️ Mise à jour du cache local impossible :",
            cacheError,
          );
        }

        return true;
      }

      // 3. Client invité : stockage local
      if (isGuest) {
        const stored = await AsyncStorage.getItem(COMMANDES_KEY);
        const saved = stored ? JSON.parse(stored) : [];

        const updatedSaved = (saved || []).map((c) =>
          c.id === id ? { ...c, ...updatesAvecFormat } : c,
        );

        await AsyncStorage.setItem(COMMANDES_KEY, JSON.stringify(updatedSaved));

        setCommandes((prev) =>
          prev.map((c) => (c.id === id ? { ...c, ...updatesAvecFormat } : c)),
        );

        return true;
      }

      console.error("❌ Mise à jour impossible : utilisateur non identifié.");
      return false;
    } catch (error) {
      console.error("❌ Erreur mise à jour commande :", error);
      return false;
    }
  };

  /* ============================
     SUPPRIMER COMMANDE
  ============================ */

  const retirerCommandeDuCacheCompte = async (uid, commandeId) => {
    const stored = await AsyncStorage.getItem(`${COMMANDES_KEY}_${uid}`);
    const saved = stored ? JSON.parse(stored) : [];

    await AsyncStorage.setItem(
      `${COMMANDES_KEY}_${uid}`,
      JSON.stringify(
        (saved || []).filter((c) => String(c.id) !== String(commandeId)),
      ),
    );
  };

  const masquerCommandeProtegee = async (uid, commandeId) => {
    const cleMasque = COMMANDES_MASQUEES_KEY(uid);
    const storedMasque = await AsyncStorage.getItem(cleMasque);
    const listeMasquees = storedMasque ? JSON.parse(storedMasque) : [];
    const idsMasques = Array.isArray(listeMasquees) ? listeMasquees : [];

    if (!idsMasques.map(String).includes(String(commandeId))) {
      idsMasques.push(String(commandeId));
    }

    await AsyncStorage.setItem(cleMasque, JSON.stringify(idsMasques));

    setCommandes((prev) =>
      prev.filter((c) => String(c.id) !== String(commandeId)),
    );

    try {
      await retirerCommandeDuCacheCompte(uid, commandeId);
    } catch (cacheError) {
      console.warn("Erreur nettoyage cache commandes :", cacheError);
    }
  };

  const lireCopieLocaleCommande = async (uid, commandeId) => {
    const copieMemoire = commandes.find(
      (c) => String(c.id) === String(commandeId),
    );
    if (copieMemoire) return copieMemoire;

    const stored = await AsyncStorage.getItem(`${COMMANDES_KEY}_${uid}`);
    const saved = stored ? JSON.parse(stored) : [];
    return (saved || []).find((c) => String(c.id) === String(commandeId)) || null;
  };

  const supprimerCommande = async (commandeId) => {
    const cmd = commandes.find((c) => c.id === commandeId);

    // Commandes temporaires
    if (cmd?.temp) {
      return await supprimerCommandeTemp(commandeId);
    }

    try {
      // Commandes invité : stockage local uniquement
      if (isGuest) {
        const stored = await AsyncStorage.getItem(COMMANDES_KEY);
        const saved = stored ? JSON.parse(stored) : [];

        await AsyncStorage.setItem(
          COMMANDES_KEY,
          JSON.stringify((saved || []).filter((c) => c.id !== commandeId)),
        );

        setCommandes((prev) => prev.filter((c) => c.id !== commandeId));
        return true;
      }

      if (!user?.uid) return false;

      // Relire la commande directement dans Firestore
      const commandeRef = doc(db, "commandes", String(commandeId));
      const commandeSnap = await getDoc(commandeRef);

      if (!commandeSnap.exists()) {
        const copieLocale = await lireCopieLocaleCommande(
          user.uid,
          commandeId,
        );

        if (copieLocale) {
          const proprietaireLocal = String(copieLocale.userId || "");
          if (proprietaireLocal && proprietaireLocal !== String(user.uid)) {
            console.warn("Suppression refusée : propriétaire incorrect.");
            return false;
          }

          if (commandeProtegeeFinancierement(copieLocale)) {
            await masquerCommandeProtegee(user.uid, commandeId);
            if (__DEV__)
              console.log(
                "Commande masquée, données Stripe conservées :",
                commandeId,
              );
            return true;
          }

          const statutLocal = normaliserStatutCommande(copieLocale.statut);
          if (!STATUTS_COMMANDE_SUPPRIMABLES.includes(statutLocal)) {
            console.warn(
              "Suppression refusée : statut inconnu ou non autorisé.",
              statutLocal,
            );
            return false;
          }
        }

        setCommandes((prev) =>
          prev.filter((c) => String(c.id) !== String(commandeId)),
        );

        try {
          await retirerCommandeDuCacheCompte(user.uid, commandeId);
        } catch (cacheError) {
          console.warn("Erreur nettoyage cache commandes :", cacheError);
        }

        return true;
      }

      const commandeFirestore = commandeSnap.data();

      // Vérifier le propriétaire
      if (String(commandeFirestore.userId || "") !== String(user.uid)) {
        console.warn("Suppression refusée : propriétaire incorrect.");
        return false;
      }

      const statut = normaliserStatutCommande(commandeFirestore.statut);

      // Commandes Stripe : masquer uniquement, ne jamais supprimer
      if (commandeProtegeeFinancierement(commandeFirestore)) {
        await masquerCommandeProtegee(user.uid, commandeId);

        if (__DEV__)
          console.log(
            "Commande masquée, données Stripe conservées :",
            commandeId,
          );
        return true;
      }

      // Suppression définitive : uniquement commandes en attente
      if (!STATUTS_COMMANDE_SUPPRIMABLES.includes(statut)) {
        console.warn(
          "Suppression refusée : statut inconnu ou non autorisé.",
          statut,
        );
        return false;
      }

      await deleteDoc(commandeRef);

      setCommandes((prev) =>
        prev.filter((c) => String(c.id) !== String(commandeId)),
      );

      try {
        await retirerCommandeDuCacheCompte(user.uid, commandeId);
      } catch (cacheError) {
        console.warn("Erreur nettoyage cache commandes :", cacheError);
      }

      return true;
    } catch (error) {
      console.warn("Erreur suppression commande :", error);
      return false;
    }
  };

  /* ============================
     ✅ DÉDOUBLONNAGE APRÈS PAIEMENT (résout Register manuel)
  ============================ */

  const supprimerDoublonsEnAttenteApresPaiement = useCallback(
    async (paidCommandeId) => {
      if (!paidCommandeId) return;

      // Sécurité : aucune commande Firestore n'est supprimée automatiquement.
      // Les doublons éventuels restent conservés pour vérification.
      if (__DEV__)
        console.log(
          "🔒 Nettoyage automatique désactivé : commandes conservées.",
          paidCommandeId,
        );

      return true;
    },
    [],
  );

  /* ============================
     GETTERS
  ============================ */

  const getCommandesEnAttente = useCallback(() => {
    return commandes.filter((c) =>
      ["en_attente", "pending", "en attente", "non payé"].includes(
        (c.statut ?? "").toLowerCase(),
      ),
    );
  }, [commandes]);

  const getCommandesPayees = useCallback(() => {
    return commandes.filter((c) =>
      ["payée", "paid", "payee"].includes((c.statut ?? "").toLowerCase()),
    );
  }, [commandes]);

  const getStatistiquesCommandes = useCallback(
    () => ({
      total: commandes.length,
      enAttente: getCommandesEnAttente().length,
      payees: getCommandesPayees().length,
    }),
    [commandes, getCommandesEnAttente, getCommandesPayees],
  );

  const getCommandeById = useCallback(
    async (id) => {
      if (!id) return null;

      const commandeLocale = commandes.find((c) => c.id === id);
      if (commandeLocale) return commandeLocale;

      if (!isGuest && user?.uid) {
        try {
          const docRef = doc(db, "commandes", id);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            return {
              id: docSnap.id,
              ...docSnap.data(),
              articles: formaterArticlesAvecContenance(
                docSnap.data().articles || [],
              ),
            };
          }
        } catch (error) {
          console.error("❌ Erreur getCommandeById:", error);
        }
      }

      return null;
    },
    [commandes, isGuest, user?.uid],
  );

  const lireCommandeCanonique = useCallback(
    async (id) => {
      if (!id) return { ok: false, raison: "identifiant" };

      if (!isGuest && user?.uid) {
        try {
          const docRef = doc(db, "commandes", id);
          const docSnap = await getDoc(docRef);
          if (!docSnap.exists()) {
            return { ok: false, raison: "introuvable" };
          }
          const data = docSnap.data() || {};
          if (String(data.userId || "") !== String(user.uid)) {
            return { ok: false, raison: "non_autorisee" };
          }
          return {
            ok: true,
            commande: {
              id: docSnap.id,
              ...data,
              articles: formaterArticlesAvecContenance(data.articles || []),
            },
          };
        } catch (error) {
          console.error("❌ Erreur lecture canonique commande:", error);
          return { ok: false, raison: "lecture" };
        }
      }

      const commandeLocale = commandes.find((c) => c.id === id);
      if (!commandeLocale) return { ok: false, raison: "introuvable" };
      return { ok: true, commande: commandeLocale, source: "locale" };
    },
    [commandes, isGuest, user?.uid],
  );

  const marquerCommandePayee = async (id) => {
    await mettreAJourCommande(id, {
      statut: "payée",
      datePaiement: new Date().toISOString(),
    });
  };

  const annulerCommande = async (commandeId) => {
    try {
      const cmd = commandes.find((c) => c.id === commandeId);
      if (!cmd) return false;

      const isEnAttente = [
        "en_attente",
        "pending",
        "en attente",
        "non payé",
      ].includes((cmd.statut || "").toLowerCase());
      if (!isEnAttente) return false;

      return await supprimerCommande(commandeId);
    } catch (error) {
      console.error("❌ Erreur annulation:", error);
      return false;
    }
  };

  const supprimerArticleDeCommande = useCallback(
    async (commandeId, articleId) => {
      if (!commandeId || !articleId) return false;

      try {
        const commandeLocale = commandes.find(
          (c) => String(c.id) === String(commandeId),
        );

        if (!commandeLocale) {
          console.warn("Suppression article : commande introuvable.");
          return false;
        }

        const statut = String(commandeLocale.statut || "").toLowerCase();
        const estEnAttente = [
          "en_attente",
          "pending",
          "en attente",
          "non payé",
        ].includes(statut);

        if (!estEnAttente) {
          console.warn(
            "Suppression article refusée : commande non en attente.",
          );
          return false;
        }

        if (
          commandeLocale.stripePaymentIntentId ||
          commandeLocale.stripePaymentStatus ||
          commandeLocale.datePaiement
        ) {
          console.warn("Suppression article refusée : paiement déjà associé.");
          return false;
        }

        const articles = Array.isArray(commandeLocale.articles)
          ? commandeLocale.articles
          : [];

        if (articles.length <= 1) {
          console.warn(
            "Suppression article refusée : il faut au moins un article.",
          );
          return false;
        }

        const nouveauxArticles = articles.filter((a) => {
          const id =
            a.cartItemId || a.id || a.productId || `${a.nom}_${a.contenance}`;
          return String(id) !== String(articleId);
        });

        if (nouveauxArticles.length === articles.length) {
          console.warn("Suppression article : article non trouvé.");
          return false;
        }

        const nouveauTotal = nouveauxArticles.reduce(
          (sum, a) =>
            sum +
            (Number(a.prix || a.price || 0) || 0) *
              (Number(a.quantite || a.quantity || 1) || 1),
          0,
        );

        const success = await mettreAJourCommande(commandeId, {
          articles: nouveauxArticles,
          total: nouveauTotal,
        });

        return success;
      } catch (error) {
        console.warn("Erreur suppression article :", error);
        return false;
      }
    },
    [commandes, mettreAJourCommande],
  );

  /* ============================
     PROVIDER
  ============================ */

  return (
    <CommandesContext.Provider
      value={{
        commandes,
        ajouterCommande,
        ajouterCommandeTemp,
        mettreAJourCommande,
        annulerCommande,
        marquerCommandePayee,
        supprimerCommande,
        supprimerArticleDeCommande,
        rechargerCommandes,
        getCommandesEnAttente,
        getCommandesPayees,
        getStatistiquesCommandes,
        getCommandeById,
        lireCommandeCanonique,
        getNomAffichageArticle,
        fusionnerCommandesInvité,
        getCommandeByGuestOrderId,
        supprimerDoublonsEnAttenteApresPaiement, // ✅ NOUVEAU
        isLoading,
      }}
    >
      {children}
    </CommandesContext.Provider>
  );
};
