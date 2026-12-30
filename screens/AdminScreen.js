import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  RefreshControl,
  ScrollView,
  Modal,
} from "react-native";
import {
  adminFetch,
  adminFetchOrThrow,
  adminTelechargerFichier,
  clearAdminTokenCache,
  getAdminToken as getAdminTokenCached,
} from "../src/api/adminApi";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { getAllProduits } from "../data/produitsData";
import { getPrixParContenance } from "../data/prixParContenance";
import { auth } from "../src/firebaseConfig";
import { API_BASE_URL } from "../src/runtimeConfig";
import { useIsFocused } from "@react-navigation/native";
import { styles } from "./admin/styles";
import StatsTab from "./admin/tabs/StatsTab";
import OrdersTab from "./admin/tabs/OrdersTab";
import PromosTab from "./admin/tabs/PromosTab";
import ProduitsTab from "./admin/tabs/ProduitsTab";
import ClientsTab from "./admin/tabs/ClientsTab";
import ClientDetailModal from "./admin/modals/ClientDetailModal";
import OrderStatusModal from "./admin/modals/OrderStatusModal";
import FlashStocksBlock from "./admin/tabs/FlashStocksBlock";
import FlashCampagnesBlock from "./admin/tabs/FlashCampagnesBlock";
import FlashProduitsDispoBlock from "./admin/tabs/FlashProduitsDispoBlock";
import FlashCreateForm from "./admin/tabs/FlashCreateForm";
import HistoriqueTab from "./admin/tabs/HistoriqueTab";
import Toast from "./admin/Toast";
import {
  contenancesTarifees,
  fusionnerCommandesClient,
  quantiteDisponibleFlash,
  instantCampagne,
  formaterDateCampagne,
  trierCampagnesHistorique,
  libelleMotifCloture,
  brouillonFerme,
  avertissementReconciliationPartielle,
  doitChargerCampagnesFlash,
  appliquerPageCommandesClient,
  reserverChargementPage,
  libererChargementPage,
  prixOfficielContenance,
  entierStrict,
  nombrePrix,
  prixFlashAcceptable,
  messageReponseApi,
  nombreResultatSync,
  formaterResultatSyncProjections,
  campagneBrouillonNonPubliee,
  estGenerationOrdersActive,
  deciderEffetsChargementStats,
  estVerrouPageOrdersActif,
  validerResumeCommercial,
  statutFactureAdminTelechargeable,
  demarrerOperationRefresh,
  operationRefreshEncoreActive,
  terminerOperationRefresh,
  libererRefreshHorsZone,
  refreshVisiblePourOnglet,
} from "./admin/utils";

const API_URL = API_BASE_URL;


const STATUTS_FILTRES = [
  { key: "all", label: "Toutes" },
  { key: "en_attente", label: "En attente" },
  { key: "payée", label: "Payées" },
  { key: "expédiée", label: "Expédiées" },
  { key: "livrée", label: "Livrées" },
  { key: "annulée", label: "Annulées" },
];

const STATUTS_DISPONIBLES = [
  { key: "payée", label: "Payée" },
  { key: "expédiée", label: "Expédiée" },
  { key: "livrée", label: "Livrée" },
  { key: "annulée", label: "Annulée" },
];

function estRefusAccesAdmin(err) {
  const message = String(err?.message || "");
  return (
    err?.code === "SESSION_EXPIRED" ||
    err?.code === "ACCESS_DENIED" ||
    message.includes("non administrateur") ||
    message.includes("Aucun compte Firebase connecté")
  );
}

function factureAdminEligibleTelechargement(commande) {
  if (typeof commande?.id !== "string" || commande.id.trim() === "") {
    return false;
  }
  if (!statutFactureAdminTelechargeable(commande.statut)) return false;
  if (typeof commande?.stripePaymentIntentId !== "string") return false;
  return commande.stripePaymentIntentId.trim() !== "";
}

function messageErreurFactureAdmin(error) {
  const status = Number(error?.status);
  const code = error?.code;
  if (status === 401 || code === "SESSION_EXPIRED") {
    return "Session administrateur expirée. Reconnectez-vous.";
  }
  if (status === 403 || code === "ACCESS_DENIED") {
    return "Accès administrateur refusé.";
  }
  if (status === 404) {
    return "Facture indisponible.";
  }
  if (code === "FACTURE_EN_COURS") {
    return "La facture est toujours en cours de génération. Réessayez dans quelques instants.";
  }
  if (status === 409) {
    const message = String(error?.message || "").trim();
    return message || "Facture indisponible pour cette commande.";
  }
  if (status === 503) {
    return "Audit ou service indisponible, action refusée.";
  }
  const message = String(error?.message || "").trim();
  return message || "Impossible de télécharger la facture.";
}

let sequenceUriFactureAdmin = 0;

function uriCacheFactureAdmin(idSanitise) {
  sequenceUriFactureAdmin += 1;
  return (
    FileSystem.cacheDirectory +
    "MissOdora-Facture-Admin-" +
    idSanitise +
    "-" +
    Date.now() +
    "-" +
    sequenceUriFactureAdmin +
    ".pdf"
  );
}

export default function AdminScreen({ navigation }) {
  const ecranAuPremierPlan = useIsFocused();
  const [tab, setTab] = useState("stats");
  const [loading, setLoading] = useState(true);
  const refreshSeqRef = useRef(0);
  const refreshActifRef = useRef({ proprietaire: null, identifiant: 0 });
  const [refreshActif, setRefreshActif] = useState({
    proprietaire: null,
    identifiant: 0,
  });
  const [authorized, setAuthorized] = useState(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ visible: false, message: "" });

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [searchUsers, setSearchUsers] = useState("");
  const [clientSelectionne, setClientSelectionne] = useState(null);
  const [commandesClient, setCommandesClient] = useState([]);
  const [commandesClientLoading, setCommandesClientLoading] = useState(false);
  const [chargementPageCommandes, setChargementPageCommandes] = useState(false);
  const [curseurCommandesClient, setCurseurCommandesClient] = useState(null);
  const [erreurCommandesClient, setErreurCommandesClient] = useState("");
  const [erreurPageCommandes, setErreurPageCommandes] = useState("");
  const commandesClientRef = useRef([]);
  const generationCommandesRef = useRef(0);
  const verrouPageCommandes = useRef({ enCours: false });
  const verrouFacturesRef = useRef(new Set());
  const adminMonteRef = useRef(true);
  const [idsFacturesEnCours, setIdsFacturesEnCours] = useState(() => new Set());
  const [resumeCommercial, setResumeCommercial] = useState(null);
  const [resumeCommercialLoading, setResumeCommercialLoading] = useState(false);
  const [erreurResumeCommercial, setErreurResumeCommercial] = useState("");
  const generationResumeRef = useRef(0);
  const [usersChargesUneFois, setUsersChargesUneFois] = useState(false);
  const chargementUsersRef = useRef({
    enCours: false,
    relancer: false,
    promesse: null,
  });
  const [echecChargementUsers, setEchecChargementUsers] = useState(false);
  const [erreurListeUsers, setErreurListeUsers] = useState("");
  const userMutationRef = useRef("");
  const userConfirmationRef = useRef("");
  const [userMutationUid, setUserMutationUid] = useState("");
  const [userConfirmationUid, setUserConfirmationUid] = useState("");

    const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [searchOrders, setSearchOrders] = useState("");
  const [statutFilter, setStatutFilter] = useState("all");
  const [curseurOrders, setCurseurOrders] = useState(null);
  const [chargementPageOrders, setChargementPageOrders] = useState(false);
  const [erreurListeOrders, setErreurListeOrders] = useState("");
  const [erreurPageOrders, setErreurPageOrders] = useState("");
  const generationOrdersRef = useRef(0);
  const generationListeOrdersRef = useRef(0);
  const statutListeOrdersRef = useRef("all");
  const rechercheListeOrdersRef = useRef("");
  const verrouPageOrdersRef = useRef(null);

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsErreur, setStatsErreur] = useState("");
  const generationStatsRef = useRef(0);

  const [promos, setPromos] = useState([]);
  const [promosLoading, setPromosLoading] = useState(false);
  const [erreurListePromos, setErreurListePromos] = useState("");
  const [promosDejaChargees, setPromosDejaChargees] = useState(false);
  const [newPromoCode, setNewPromoCode] = useState("");
  const [newPromoReduction, setNewPromoReduction] = useState("");
  const [promoCreationEnCours, setPromoCreationEnCours] = useState(false);
  const [promoMutationCode, setPromoMutationCode] = useState("");
  const [promoMutationType, setPromoMutationType] = useState("");
  const promoCreationRef = useRef(false);
  const promoMutationRef = useRef("");
  const promoConfirmationRef = useRef("");
  const generationPromosRef = useRef(0);

  const [flashCampagnes, setFlashCampagnes] = useState([]);
  const [flashCampagnesLoading, setFlashCampagnesLoading] = useState(false);
  const [erreurListeFlash, setErreurListeFlash] = useState("");
  const [flashDejaChargees, setFlashDejaChargees] = useState(false);
  const [flashFermetureId, setFlashFermetureId] = useState("");
  const [flashFermeturePhase, setFlashFermeturePhase] = useState("");
  const [flashPublicationId, setFlashPublicationId] = useState("");
  const [flashPublicationPhase, setFlashPublicationPhase] = useState("");
  const [flashArchiveHistoriqueId, setFlashArchiveHistoriqueId] = useState("");
  const verrouPublicationFlash = useRef("");
  const verrouFermetureFlash = useRef("");
  const verrouArchiveHistoriqueFlash = useRef("");
  const chargementFlashRef = useRef({
    enCours: false,
    relancer: false,
    promesse: null,
  });
  const ongletFlashPrecedentRef = useRef("");
  const [avertissementReconciliation, setAvertissementReconciliation] =
    useState("");
  const [flashCreationEnCours, setFlashCreationEnCours] = useState(false);
  const flashCreationRef = useRef(false);
  const [flashSyncProjectionsEnCours, setFlashSyncProjectionsEnCours] =
    useState(false);
  const [flashSyncProjectionsPhase, setFlashSyncProjectionsPhase] =
    useState("");
  const [flashSyncProjectionsResultat, setFlashSyncProjectionsResultat] =
    useState("");
  const verrouSyncProjectionsFlash = useRef(false);
  const [flashDuree, setFlashDuree] = useState("24");
  const [flashProductId, setFlashProductId] = useState("");
  const [flashContenance, setFlashContenance] = useState("");
  const [flashPrixFlash, setFlashPrixFlash] = useState("");
  const [flashQuota, setFlashQuota] = useState("");
  const [flashProduits, setFlashProduits] = useState([]);
  const [catalogueProduits, setCatalogueProduits] = useState([]);
  const [searchCatalogue, setSearchCatalogue] = useState("");
  const [produitsAdmin, setProduitsAdmin] = useState([]);
  const [produitsAdminLoading, setProduitsAdminLoading] = useState(false);
  const [produitsAdminErreur, setProduitsAdminErreur] = useState("");
  const [produitsDejaCharges, setProduitsDejaCharges] = useState(false);
  const generationProduitsRef = useRef(0);
  const [searchProduitsAdmin, setSearchProduitsAdmin] = useState("");
  const [produitEnCours, setProduitEnCours] = useState("");
  const produitEnCoursRef = useRef("");
  const [orderToChange, setOrderToChange] = useState(null);
  const [changingStatus, setChangingStatus] = useState(false);

  useEffect(() => {
    try {
      const produits = getAllProduits();
      setCatalogueProduits(produits);
    } catch (e) {
      console.log("Erreur chargement catalogue:", e);
    }
  }, []);

  useEffect(() => {
    const produit = catalogueProduits.find(
      (item) => String(item.id) === flashProductId.trim(),
    );
    const options = contenancesTarifees(produit);
    if (options.includes(flashContenance)) return;
    setFlashContenance(options.length === 1 ? options[0] : "");
  }, [catalogueProduits, flashProductId, flashContenance]);
    const showToast = (message) => {
    setToast({ visible: true, message });
  };

  const appliquerEtatRefresh = (suivant) => {
    refreshActifRef.current = suivant;
    setRefreshActif(suivant);
  };

  const demarrerRafraichissementAdmin = (proprietaire) => {
    const identifiant = refreshSeqRef.current + 1;
    refreshSeqRef.current = identifiant;
    appliquerEtatRefresh(demarrerOperationRefresh(identifiant, proprietaire));
    return identifiant;
  };

  const terminerRafraichissementAdmin = (identifiant) => {
    const actuel = refreshActifRef.current;
    if (!operationRefreshEncoreActive(actuel, identifiant)) {
      return;
    }
    appliquerEtatRefresh(terminerOperationRefresh(actuel, identifiant));
  };

  const lancerRafraichissementAdmin = (proprietaire, charger) => {
    const identifiant = demarrerRafraichissementAdmin(proprietaire);
    Promise.resolve()
      .then(() => charger())
      .catch(() => {
        showToast(
          "Une erreur inattendue est survenue pendant le rafraîchissement.",
        );
      })
      .finally(() => {
        terminerRafraichissementAdmin(identifiant);
      });
  };

  const getAdminToken = useCallback(async () => {
  try {
    const token = await getAdminTokenCached();
    setAuthorized(true);
    return token;
  } catch (err) {
    if (estRefusAccesAdmin(err)) {
      setAuthorized(false);
    }
    throw err;
  }
}, []);

  const loadUsers = useCallback(async () => {
    if (chargementUsersRef.current.enCours) {
      chargementUsersRef.current.relancer = true;
      return chargementUsersRef.current.promesse;
    }
    chargementUsersRef.current.enCours = true;
    const travail = (async () => {
      try {
        do {
          chargementUsersRef.current.relancer = false;
          try {
            setErreurListeUsers("");
            setEchecChargementUsers(false);
            setUsersLoading(true);
            const data = await adminFetchOrThrow("/admin/users");
            setAuthorized(true);
            setUsers(data.users || []);
            setUsersChargesUneFois(true);
            setErreurListeUsers("");
            setEchecChargementUsers(false);
          } catch (err) {
            const message = err.message || "Une erreur est survenue.";
            setErreurListeUsers(message);
            setEchecChargementUsers(true);
            if (estRefusAccesAdmin(err)) {
              setError(message);
              setAuthorized(false);
            }
          }
        } while (chargementUsersRef.current.relancer);
      } finally {
        chargementUsersRef.current.enCours = false;
        chargementUsersRef.current.promesse = null;
        setUsersLoading(false);
      }
    })();
    chargementUsersRef.current.promesse = travail;
    return travail;
  }, []);

  const verifierAccesAdmin = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await getAdminToken();
      setAuthorized(true);
    } catch (err) {
      setError(err?.message || "Une erreur est survenue.");
      if (estRefusAccesAdmin(err)) {
        setAuthorized(false);
      } else {
        setAuthorized(null);
      }
    } finally {
      setLoading(false);
    }
  }, [getAdminToken]);

  const loadOrders = useCallback(async (rechercheForcee) => {
    const generation = ++generationOrdersRef.current;
    verrouPageOrdersRef.current = null;
    const recherche =
      typeof rechercheForcee === "string"
        ? rechercheForcee.trim()
        : searchOrders.trim();
    setError("");
    setErreurListeOrders("");
    setErreurPageOrders("");
    setOrdersLoading(true);
    setChargementPageOrders(false);

    try {
      const params = new URLSearchParams();
      params.set("limit", "100");
      if (statutFilter !== "all") params.set("statut", statutFilter);
      if (recherche) params.set("search", recherche);

      const data = await adminFetchOrThrow(`/admin/orders?${params.toString()}`);
      if (!estGenerationOrdersActive(generation, generationOrdersRef.current)) return;

      statutListeOrdersRef.current = statutFilter;
      rechercheListeOrdersRef.current = recherche;
      generationListeOrdersRef.current = generation;
      setErreurListeOrders("");
      setErreurPageOrders("");
      setOrders(data.orders || []);
      setCurseurOrders(data.nextCursor || null);
    } catch (err) {
      if (estGenerationOrdersActive(generation, generationOrdersRef.current)) {
        setErreurListeOrders(err.message || "Une erreur est survenue.");
        const dejaChargee = generationListeOrdersRef.current > 0;
        const memeFiltres =
          statutListeOrdersRef.current === statutFilter &&
          rechercheListeOrdersRef.current === recherche;
        if (dejaChargee && memeFiltres) {
          generationListeOrdersRef.current = generation;
        }
      }
    } finally {
      if (estGenerationOrdersActive(generation, generationOrdersRef.current)) {
        setOrdersLoading(false);
      }
    }
  }, [statutFilter, searchOrders]);

  const loadMoreOrders = useCallback(async () => {
    const generation = generationOrdersRef.current;
    if (!estGenerationOrdersActive(generation, generationListeOrdersRef.current)) return;

    const curseur = curseurOrders;
    if (!curseur || verrouPageOrdersRef.current?.generation === generation) return;

    const verrou = { generation };
    verrouPageOrdersRef.current = verrou;

    try {
      setChargementPageOrders(true);
      setErreurPageOrders("");

      const params = new URLSearchParams();
      params.set("limit", "100");
      params.set("cursor", curseur);
      if (statutListeOrdersRef.current !== "all") {
        params.set("statut", statutListeOrdersRef.current);
      }
      if (rechercheListeOrdersRef.current) {
        params.set("search", rechercheListeOrdersRef.current);
      }

      const data = await adminFetchOrThrow(`/admin/orders?${params.toString()}`);
      if (
        !estVerrouPageOrdersActif(
          generation,
          generationOrdersRef.current,
          verrouPageOrdersRef.current,
          verrou,
        )
      ) {
        return;
      }

      setErreurPageOrders("");
      setOrders((precedentes) => {
        const connus = new Set(precedentes.map((o) => o.id));
        const nouvelles = (data.orders || []).filter((o) => !connus.has(o.id));
        return precedentes.concat(nouvelles);
      });
      setCurseurOrders(data.nextCursor || null);
    } catch (err) {
      if (
        estVerrouPageOrdersActif(
          generation,
          generationOrdersRef.current,
          verrouPageOrdersRef.current,
          verrou,
        )
      ) {
        setErreurPageOrders(err.message || "Une erreur est survenue.");
      }
    } finally {
      if (
        estVerrouPageOrdersActif(
          generation,
          generationOrdersRef.current,
          verrouPageOrdersRef.current,
          verrou,
        )
      ) {
        verrouPageOrdersRef.current = null;
        setChargementPageOrders(false);
      }
    }
  }, [curseurOrders]);
  const loadStats = useCallback(async () => {
  const generation = ++generationStatsRef.current;
  try {
    setStatsErreur("");
    setStatsLoading(true);
    const data = await adminFetchOrThrow("/admin/stats");
    const effets = deciderEffetsChargementStats(
      generation,
      generationStatsRef.current,
      "succes",
    );
    if (!effets.appliquer) return;
    if (effets.ecrireStats) {
      setStats(data.stats || null);
    }
    if (effets.ecrireErreur) {
      setStatsErreur("");
    }
  } catch (err) {
    const effets = deciderEffetsChargementStats(
      generation,
      generationStatsRef.current,
      "erreur",
    );
    if (!effets.appliquer) return;
    if (effets.ecrireErreur) {
      const message = String(err?.message || "");
      setStatsErreur(
        /network|failed to fetch|network request failed|réseau/i.test(message)
          ? "Erreur réseau. Impossible de charger le dashboard."
          : message || "Une erreur est survenue.",
      );
    }
  } finally {
    const effets = deciderEffetsChargementStats(
      generation,
      generationStatsRef.current,
      "finally",
    );
    if (effets.ecrireLoadingFalse) {
      setStatsLoading(false);
    }
  }
}, []);

  const loadPromos = useCallback(async () => {
  const generation = ++generationPromosRef.current;
  try {
    setErreurListePromos("");
    setPromosLoading(true);
    const data = await adminFetchOrThrow("/admin/promos");
    if (generation !== generationPromosRef.current) return;
    setPromos(data.promos || []);
    setErreurListePromos("");
    setPromosDejaChargees(true);
  } catch (err) {
    if (generation !== generationPromosRef.current) return;
    setErreurListePromos(err.message || "Une erreur est survenue.");
  } finally {
    if (generation === generationPromosRef.current) {
      setPromosLoading(false);
    }
  }
}, []);

  const loadProduitsAdmin = useCallback(async (options = {}) => {
  const silencieux = options?.silencieux === true;
  const generation = ++generationProduitsRef.current;
  try {
    if (!silencieux) {
      setProduitsAdminErreur("");
      setProduitsAdminLoading(true);
    }
    const data = await adminFetchOrThrow("/admin/products");
    if (generation !== generationProduitsRef.current) return;
    if (!Array.isArray(data?.products)) {
      throw new Error("Réponse serveur invalide.");
    }
    setProduitsAdmin(data.products);
    setProduitsAdminErreur("");
    setProduitsDejaCharges(true);
  } catch (err) {
    if (generation !== generationProduitsRef.current) return;
    const message = String(err?.message || "");
    setProduitsAdminErreur(
      /network|failed to fetch|network request failed/i.test(message)
        ? "Erreur réseau. Impossible de charger les produits."
        : message || "Erreur serveur inattendue.",
    );
  } finally {
    if (generation === generationProduitsRef.current) {
      setProduitsAdminLoading(false);
    }
  }
}, []);

  const changerDisponibiliteProduit = useCallback(
  async (productId, disponible) => {
    if (produitEnCoursRef.current) return;
    produitEnCoursRef.current = productId;
    setProduitEnCours(productId);
    try {
      const data = await adminFetchOrThrow(
        `/admin/products/${encodeURIComponent(productId)}/availability`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ disponible }),
        },
      );
      if (data?.disponible !== disponible) {
        throw new Error(
          data?.error || "La disponibilité n'a pas été confirmée.",
        );
      }
      setProduitsAdmin((precedents) =>
        precedents.map((produit) =>
          String(produit.productId) === String(productId)
            ? {
                ...produit,
                nom: data.nom || produit.nom,
                disponible: data.disponible === true,
              }
            : produit,
        ),
      );
      loadProduitsAdmin({ silencieux: true });
      showToast(
        disponible
          ? "Le produit est de nouveau disponible."
          : "Le produit est maintenant indisponible.",
      );
    } catch (err) {
      const message = String(err?.message || "");
      Alert.alert(
        "Disponibilité",
        /network|failed to fetch|network request failed/i.test(message)
          ? "Erreur réseau. La modification n'a pas pu être enregistrée."
          : message || "Erreur serveur inattendue.",
      );
    } finally {
      produitEnCoursRef.current = "";
      setProduitEnCours("");
    }
  },
  [loadProduitsAdmin, showToast],
);

  const loadFlashCampaigns = useCallback(() => {
    if (chargementFlashRef.current.enCours) {
      chargementFlashRef.current.relancer = true;
      return chargementFlashRef.current.promesse;
    }

    chargementFlashRef.current.enCours = true;
    let terminerChargement = () => {};
    const travail = new Promise((resolve) => {
      terminerChargement = resolve;
    });
    chargementFlashRef.current.promesse = travail;

    const executerPasse = async () => {
      const token = await getAdminToken();
      let avertissement = "";

      try {
        const reconciliation = await fetch(
          `${API_URL}/admin/flash-campaigns/reconcile-expired`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        const corps = await reconciliation.json().catch(() => ({}));
        if (reconciliation.status === 200) {
          avertissement = "";
        } else if (reconciliation.status === 207) {
          avertissement = avertissementReconciliationPartielle(corps);
        } else {
          avertissement = messageReponseApi(
            reconciliation,
            corps,
            "La réconciliation des campagnes expirées a échoué.",
          );
        }
      } catch (err) {
        avertissement =
          err?.message || "La réconciliation des campagnes expirées a échoué.";
      }

      setAvertissementReconciliation(avertissement);

      const response = await fetch(`${API_URL}/admin/flash-campaigns`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          messageReponseApi(
            response,
            data,
            "Impossible de charger les campagnes flash.",
          ),
        );
      }
      setFlashCampagnes(Array.isArray(data.campagnes) ? data.campagnes : []);
      setErreurListeFlash("");
      setFlashDejaChargees(true);
    };

    (async () => {
      setFlashCampagnesLoading(true);
      try {
        do {
          chargementFlashRef.current.relancer = false;
          try {
            await executerPasse();
          } catch (err) {
            setErreurListeFlash(err?.message || "Une erreur est survenue.");
          }
        } while (chargementFlashRef.current.relancer);
      } finally {
        chargementFlashRef.current.enCours = false;
        chargementFlashRef.current.promesse = null;
        setFlashCampagnesLoading(false);
        terminerChargement();
      }
    })();

    return travail;
  }, [getAdminToken]);

  useEffect(() => {
    let actif = true;
    (async () => {
      try {
        await getAdminToken();
        if (!actif) return;
        setAuthorized(true);
      } catch (err) {
        if (!actif) return;
        setError(err?.message || "Une erreur est survenue.");
        if (estRefusAccesAdmin(err)) {
          setAuthorized(false);
        } else {
          setAuthorized(null);
        }
      } finally {
        if (actif) setLoading(false);
      }
    })();
    return () => {
      actif = false;
    };
  }, [getAdminToken]);

  useEffect(() => {
    if (tab === "clients" && !usersChargesUneFois) {
      loadUsers();
    }
  }, [tab, loadUsers, usersChargesUneFois]);

  useEffect(() => {
    if (tab === "orders") loadOrders();
  }, [tab, statutFilter]);

  useEffect(() => {
    if (tab === "stats") loadStats();
  }, [tab, loadStats]);

  useEffect(() => {
    if (tab === "promos") loadPromos();
  }, [tab, loadPromos]);

  useEffect(() => {
    if (tab === "produits") loadProduitsAdmin();
  }, [tab, loadProduitsAdmin]);

  useEffect(() => {
    const actuel = refreshActifRef.current;
    const identifiantInvalide = refreshSeqRef.current + 1;
    const suivant = libererRefreshHorsZone(actuel, tab, identifiantInvalide);
    if (suivant === actuel) return;
    refreshSeqRef.current = identifiantInvalide;
    appliquerEtatRefresh(suivant);
  }, [tab]);

  useEffect(() => {
    const precedent = ongletFlashPrecedentRef.current;
    ongletFlashPrecedentRef.current = tab;
    if (doitChargerCampagnesFlash(precedent, tab)) {
      loadFlashCampaigns();
    }
  }, [tab, loadFlashCampaigns]);

  const filteredUsers = users.filter((item) => {
    const q = searchUsers.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.displayName || "").toLowerCase().includes(q) ||
      (item.email || "").toLowerCase().includes(q) ||
      (item.uid || "").toLowerCase().includes(q)
    );
  });

  const formatDate = (iso) => {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  const statutCouleur = (statut) => {
    const s = String(statut || "").toLowerCase();
    if (s.includes("pay") || s.includes("paid")) return "#246b45";
    if (s.includes("attente") || s.includes("pending")) return "#8b6b25";
    if (s.includes("expédi")) return "#2a5b8b";
    if (s.includes("livr")) return "#246b45";
    if (s.includes("annul")) return "#8b2525";
    return "#4b4329";
  };

  const libererMutationUtilisateur = (uid) => {
    if (userMutationRef.current !== uid) return;
    userMutationRef.current = "";
    setUserMutationUid("");
  };

  const libererConfirmationUtilisateur = (uid) => {
    if (userConfirmationRef.current !== uid) return;
    userConfirmationRef.current = "";
    setUserConfirmationUid("");
  };

  const transfererConfirmationVersMutationUtilisateur = (uid) => {
    if (userConfirmationRef.current !== uid) return false;
    if (userMutationRef.current) {
      libererConfirmationUtilisateur(uid);
      return false;
    }
    userMutationRef.current = uid;
    userConfirmationRef.current = "";
    setUserMutationUid(uid);
    setUserConfirmationUid("");
    return true;
  };

  const changeUserStatus = async (item) => {
  if (item.isAdmin) {
    Alert.alert(
      "Protection",
      "Un compte administrateur ne peut pas être bloqué ici.",
    );
    return;
  }
  const uid = typeof item?.uid === "string" ? item.uid.trim() : "";
  if (!uid || userMutationRef.current || userConfirmationRef.current) return;

  userConfirmationRef.current = uid;
  setUserConfirmationUid(uid);
  let demandeLancee = false;

  const action = item.disabled ? "unblock" : "block";
  const message = item.disabled
    ? "Voulez-vous réactiver ce compte ?"
    : "Voulez-vous bloquer ce client ?";

  Alert.alert(item.disabled ? "Débloquer" : "Bloquer", message, [
    {
      text: "Annuler",
      style: "cancel",
      onPress: () => libererConfirmationUtilisateur(uid),
    },
    {
      text: item.disabled ? "Débloquer" : "Bloquer",
      style: item.disabled ? "default" : "destructive",
      onPress: async () => {
        demandeLancee = true;
        if (!transfererConfirmationVersMutationUtilisateur(uid)) return;
        try {
          const data = await adminFetchOrThrow(
            `/admin/users/${encodeURIComponent(item.uid)}/${action}`,
            { method: "POST" },
          );
          showToast(data.message || "Modification effectuée.");
          setClientSelectionne((prev) =>
            prev && prev.uid === item.uid
              ? { ...prev, disabled: !item.disabled }
              : prev,
          );
          await loadUsers();
        } catch (err) {
          Alert.alert("Erreur", err.message);
        } finally {
          libererMutationUtilisateur(uid);
        }
      },
    },
  ], {
    cancelable: true,
    onDismiss: () => {
      if (!demandeLancee) libererConfirmationUtilisateur(uid);
    },
  });
};

  const changeOrderStatus = (item) => {
    // Ouvre le modal avec la commande sélectionnée
    setOrderToChange(item);
  };

  const confirmChangeStatus = async (newStatut) => {
  if (!orderToChange) return;
  setChangingStatus(true);
  try {
    await adminFetchOrThrow(
      `/admin/orders/${encodeURIComponent(orderToChange.id)}/status`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statut: newStatut.key }),
      },
    );
    showToast(`Statut mis à jour : ${newStatut.label}`);
    setOrderToChange(null);
    await loadOrders();
  } catch (err) {
    Alert.alert("Erreur", err.message);
  } finally {
    setChangingStatus(false);
  }
};
  const createPromo = async () => {
  const code = newPromoCode.trim().toUpperCase();
  const reduction = Number(newPromoReduction);

  if (!code || code.length < 3) {
    Alert.alert("Erreur", "Le code doit contenir au moins 3 caractères.");
    return;
  }
  if (!Number.isFinite(reduction) || reduction <= 0 || reduction >= 100) {
    Alert.alert("Erreur", "La réduction doit être entre 1 et 99.");
    return;
  }
  if (promoCreationRef.current) return;

  promoCreationRef.current = true;
  setPromoCreationEnCours(true);
  try {
    await adminFetchOrThrow("/admin/promos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, reduction }),
    });
    showToast(`Code ${code} créé (${reduction}%)`);
    setNewPromoCode("");
    setNewPromoReduction("");
    await loadPromos();
  } catch (err) {
    Alert.alert("Erreur", err.message);
  } finally {
    promoCreationRef.current = false;
    setPromoCreationEnCours(false);
  }
};

  const libererMutationPromo = (code) => {
    if (promoMutationRef.current !== code) return;
    promoMutationRef.current = "";
    setPromoMutationCode("");
    setPromoMutationType("");
  };

  const libererConfirmationPromo = (code) => {
    if (promoConfirmationRef.current === code) {
      promoConfirmationRef.current = "";
    }
  };

  const transfererConfirmationVersMutation = (code, type) => {
    if (promoConfirmationRef.current !== code) return false;
    if (promoMutationRef.current) {
      libererConfirmationPromo(code);
      return false;
    }
    promoMutationRef.current = code;
    promoConfirmationRef.current = "";
    setPromoMutationCode(code);
    setPromoMutationType(type);
    return true;
  };

  const disablePromo = (promo) => {
  const code = String(promo.code || "");
  if (!code || promoMutationRef.current || promoConfirmationRef.current) return;
  promoConfirmationRef.current = code;
  let demandeLancee = false;

  Alert.alert("Désactiver", `Désactiver le code ${promo.code} ?`, [
    {
      text: "Annuler",
      style: "cancel",
      onPress: () => libererConfirmationPromo(code),
    },
    {
      text: "Désactiver",
      style: "destructive",
      onPress: async () => {
        demandeLancee = true;
        if (!transfererConfirmationVersMutation(code, "disable")) return;
        try {
          await adminFetchOrThrow(
            `/admin/promos/${encodeURIComponent(promo.code)}/disable`,
            { method: "POST" },
          );
          showToast(`Code ${promo.code} désactivé`);
          await loadPromos();
        } catch (err) {
          Alert.alert("Erreur", err.message);
        } finally {
          libererMutationPromo(code);
        }
      },
    },
  ], {
    cancelable: true,
    onDismiss: () => {
      if (!demandeLancee) libererConfirmationPromo(code);
    },
  });
};

  const deletePromo = (promo) => {
  const code = String(promo.code || "");
  if (!code || promoMutationRef.current || promoConfirmationRef.current) return;
  promoConfirmationRef.current = code;
  let demandeLancee = false;

  Alert.alert(
    "Supprimer définitivement",
    `Supprimer le code ${promo.code} ? Cette action est irréversible.`,
    [
      {
        text: "Annuler",
        style: "cancel",
        onPress: () => libererConfirmationPromo(code),
      },
      {
        text: "Supprimer",
        style: "destructive",
        onPress: async () => {
          demandeLancee = true;
          if (!transfererConfirmationVersMutation(code, "delete")) return;
          try {
            await adminFetchOrThrow(
              `/admin/promos/${encodeURIComponent(promo.code)}`,
              { method: "DELETE" },
            );
            showToast(`Code ${promo.code} supprimé définitivement`);
            await loadPromos();
          } catch (err) {
            Alert.alert("Erreur", err.message);
          } finally {
            libererMutationPromo(code);
          }
        },
      },
    ],
    {
      cancelable: true,
      onDismiss: () => {
        if (!demandeLancee) libererConfirmationPromo(code);
      },
    },
  );
};
  const addFlashProduct = () => {
    if (flashCreationRef.current) return;
    const productId = flashProductId.trim();
    const produit = catalogueProduits.find(
      (item) => String(item.id) === productId,
    );
    const contenance = flashContenance.trim();
    const prixNormal = prixOfficielContenance(produit, contenance);
    const prixFlash = nombrePrix(flashPrixFlash);
    const quota = entierStrict(flashQuota);

    if (!produit) {
      Alert.alert("Erreur", "Choisissez un produit du catalogue.");
      return;
    }
    if (!contenance || prixNormal === null) {
      Alert.alert(
        "Erreur",
        "Choisissez une contenance qui possède un prix officiel.",
      );
      return;
    }
    if (!prixFlashAcceptable(prixFlash, prixNormal)) {
      Alert.alert(
        "Erreur",
        "Le prix flash doit être un montant positif, au centime près, strictement inférieur au prix officiel.",
      );
      return;
    }
    if (quota === null || quota < 0) {
      Alert.alert(
        "Erreur",
        "Le quota doit être un nombre entier supérieur ou égal à zéro.",
      );
      return;
    }
    if (
      flashProduits.some(
        (ligne) =>
          ligne.productId === productId && ligne.contenance === contenance,
      )
    ) {
      Alert.alert(
        "Erreur",
        `Le produit ${productId} (${contenance}) est déjà dans la campagne.`,
      );
      return;
    }

    setFlashProduits([
      ...flashProduits,
      {
        productId,
        nom: produit.nom,
        contenance,
        prixNormal,
        prixFlash,
        quota,
      },
    ]);
    setFlashProductId("");
    setFlashContenance("");
    setFlashPrixFlash("");
    setFlashQuota("");
  };

  const createFlashCampaign = async () => {
    const dureeHeures = entierStrict(flashDuree);

    if (flashProduits.length === 0) {
      Alert.alert("Erreur", "Ajoutez au moins un produit.");
      return;
    }
    if (dureeHeures === null || dureeHeures < 1 || dureeHeures > 168) {
      Alert.alert(
        "Erreur",
        "La durée doit être un nombre entier d'heures, entre 1 et 168.",
      );
      return;
    }

    const produitsDetail = flashProduits.map((ligne) => ({
      productId: ligne.productId,
      contenance: ligne.contenance,
      prixFlash: ligne.prixFlash,
      quota: ligne.quota,
    }));

    if (flashCreationRef.current) return;
    flashCreationRef.current = true;
    setFlashCreationEnCours(true);

    try {
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/admin/flash-campaigns`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ produitsDetail, dureeHeures }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          messageReponseApi(response, data, "Opération impossible."),
        );
      }
      if (!campagneBrouillonNonPubliee(data)) {
        throw new Error(
          "Le serveur n'a pas confirmé une campagne en brouillon non publiée.",
        );
      }

      showToast(
        `Campagne brouillon créée (${data.campagne.campaignId}). Elle n'est pas publiée.`,
      );
      setFlashProduits([]);
      await loadFlashCampaigns();
    } catch (err) {
      Alert.alert("Erreur", err.message);
    } finally {
      flashCreationRef.current = false;
      setFlashCreationEnCours(false);
    }
  };

  const synchroniserStocksFlash = () => {
  if (verrouSyncProjectionsFlash.current) return;
  verrouSyncProjectionsFlash.current = true;
  setFlashSyncProjectionsEnCours(true);
  setFlashSyncProjectionsPhase("confirmation");

  const libererVerrou = () => {
    verrouSyncProjectionsFlash.current = false;
    setFlashSyncProjectionsEnCours(false);
    setFlashSyncProjectionsPhase("");
  };
  let demandeLancee = false;

  Alert.alert(
    "Synchroniser les stocks flash",
    "Cette action met à jour les projections publiques du stock flash à partir des campagnes canoniques. Les réservations, commandes et paiements restent inchangés. Continuer ?",
    [
      { text: "Annuler", style: "cancel", onPress: libererVerrou },
      {
        text: "Synchroniser",
        onPress: async () => {
          demandeLancee = true;
          setFlashSyncProjectionsPhase("requete");
          try {
            const { status, data } = await adminFetch(
              "/admin/flash-campaigns/reconcile-projections",
              { method: "POST" },
              { retryOn5xx: false },
            );

            const resume = formaterResultatSyncProjections(data);

            if (status === 200 && data?.success === true && data?.complete === true) {
              setFlashSyncProjectionsResultat(resume);
              showToast(resume || "Synchronisation terminée");
              return;
            }

            if (
              status === 207 &&
              data?.success === false &&
              data?.complete === false &&
              Array.isArray(data?.erreurs) &&
              data.erreurs.length > 0
            ) {
              setFlashSyncProjectionsResultat(resume);
              Alert.alert("Synchronisation partielle", resume);
              return;
            }

            setFlashSyncProjectionsResultat("");

            throw new Error(
              data?.error ||
                data?.message ||
                "La synchronisation des stocks flash a échoué.",
            );
          } catch (err) {
            Alert.alert(
              "Erreur",
              err?.message || "La synchronisation des stocks flash a échoué.",
            );
          } finally {
            libererVerrou();
          }
        },
      },
    ],
    {
      cancelable: true,
      onDismiss: () => {
        if (!demandeLancee) libererVerrou();
      },
    },
  );
};

  const closeFlashCampaign = (campagne) => {
  const campaignId = String(campagne?.campaignId || "").trim();
  if (
    !campaignId ||
    campagne?.status !== "draft" ||
    campagne?.published !== false
  ) {
    Alert.alert(
      "Erreur",
      "Seule une campagne en brouillon peut être fermée.",
    );
    return;
  }
  if (verrouPublicationFlash.current || verrouFermetureFlash.current) {
    return;
  }
  verrouFermetureFlash.current = campaignId;
  setFlashFermetureId(campaignId);
  setFlashFermeturePhase("confirmation");

  const libererVerrou = () => {
    if (verrouFermetureFlash.current === campaignId) {
      verrouFermetureFlash.current = "";
    }
    setFlashFermetureId((actuel) => (actuel === campaignId ? "" : actuel));
    setFlashFermeturePhase("");
  };
  let demandeLancee = false;

  Alert.alert(
    "Fermer le brouillon",
    `Fermer la campagne ${campaignId} ? Elle restera non publiée.`,
    [
      { text: "Annuler", style: "cancel", onPress: libererVerrou },
      {
        text: "Fermer",
        style: "destructive",
        onPress: async () => {
          demandeLancee = true;
          setFlashFermeturePhase("requete");
          try {
            const data = await adminFetchOrThrow(
              `/admin/flash-campaigns/${encodeURIComponent(campaignId)}/close`,
              { method: "POST" },
            );
            if (
              data.published !== false ||
              data.campagne?.status !== "closed" ||
              data.campagne?.published !== false
            ) {
              throw new Error(
                "Le serveur n'a pas confirmé la fermeture sans publication.",
              );
            }
            showToast(
              data.dejaFermee === true
                ? "Cette campagne était déjà fermée."
                : "Campagne fermée. Elle n'est pas publiée.",
            );
            await loadFlashCampaigns();
          } catch (err) {
            Alert.alert("Erreur", err.message);
          } finally {
            libererVerrou();
            setFlashFermetureId("");
          }
        },
      },
    ],
    {
      cancelable: true,
      onDismiss: () => {
        if (!demandeLancee) libererVerrou();
      },
    },
  );
};

  const supprimerCampagneHistorique = (campagne) => {
  const campaignId = String(campagne?.campaignId || "").trim();
  if (!campaignId) {
    Alert.alert("Erreur", "Identifiant de campagne manquant.");
    return;
  }
  if (
    verrouPublicationFlash.current ||
    verrouFermetureFlash.current ||
    verrouArchiveHistoriqueFlash.current
  ) {
    return;
  }
  verrouArchiveHistoriqueFlash.current = campaignId;
  setFlashArchiveHistoriqueId(campaignId);

  const libererVerrou = () => {
    if (verrouArchiveHistoriqueFlash.current === campaignId) {
      verrouArchiveHistoriqueFlash.current = "";
    }
    setFlashArchiveHistoriqueId((actuel) =>
      actuel === campaignId ? "" : actuel,
    );
  };
  let demandeLancee = false;

  Alert.alert(
    "Supprimer de l'historique",
    `Retirer la campagne ${campaignId} de l'historique ? Les commandes, paiements, factures et réservations seront conservés.`,
    [
      { text: "Annuler", style: "cancel", onPress: libererVerrou },
      {
        text: "Supprimer",
        style: "destructive",
        onPress: async () => {
          demandeLancee = true;
          try {
            const data = await adminFetchOrThrow(
              `/admin/flash-campaigns/${encodeURIComponent(campaignId)}/archive-historique`,
              { method: "POST" },
            );
            if (
              data.success !== true ||
              data.historyArchived !== true ||
              data.campagne?.historyArchived !== true
            ) {
              throw new Error(
                "Le serveur n'a pas confirmé le retrait de l'historique.",
              );
            }
            setFlashCampagnes((precedentes) =>
              precedentes.filter(
                (item) => String(item?.campaignId || "") !== campaignId,
              ),
            );
            showToast(
              data.dejaArchivee === true
                ? "Cette campagne était déjà retirée de l'historique."
                : "Campagne retirée de l'historique. Les données associées sont conservées.",
            );
            await loadFlashCampaigns();
          } catch (err) {
            Alert.alert("Erreur", err.message);
          } finally {
            libererVerrou();
          }
        },
      },
    ],
    {
      cancelable: true,
      onDismiss: () => {
        if (!demandeLancee) libererVerrou();
      },
    },
  );
};

  const publishFlashCampaign = (campagne) => {
  const campaignId = String(campagne?.campaignId || "").trim();
  if (
    !campaignId ||
    campagne?.status !== "draft" ||
    campagne?.published !== false
  ) {
    Alert.alert(
      "Erreur",
      "Seule une campagne en brouillon peut être publiée.",
    );
    return;
  }
  if (verrouPublicationFlash.current || verrouFermetureFlash.current) {
    return;
  }
  verrouPublicationFlash.current = campaignId;
  setFlashPublicationId(campaignId);
  setFlashPublicationPhase("confirmation");

  const lignes = Array.isArray(campagne.produitsDetail)
    ? campagne.produitsDetail
    : [];
  const detailProduits =
    lignes.length > 0
      ? lignes
          .map(
            (ligne) =>
              `${ligne.nom || ligne.productId || "Produit"} — ${ligne.contenance || "—"}\n` +
              `Prix normal : ${ligne.prixNormal ?? "—"} €\n` +
              `Prix flash : ${ligne.prixFlash ?? "—"} €\n` +
              `Quota initial : ${ligne.quotaInitial ?? "—"}\n` +
              `Réservées : ${ligne.quantiteReservee ?? 0}\n` +
              `Consommées : ${ligne.quantiteConsommee ?? 0}\n` +
              `Disponibles : ${quantiteDisponibleFlash(ligne)}`,
          )
          .join("\n\n")
      : "Aucun produit indiqué.";
  const duree = campagne.dureeHeures ?? "—";

  const libererVerrou = () => {
    if (verrouPublicationFlash.current === campaignId) {
      verrouPublicationFlash.current = "";
    }
    setFlashPublicationId((actuel) => (actuel === campaignId ? "" : actuel));
    setFlashPublicationPhase("");
  };
  let demandeLancee = false;

  Alert.alert(
    "Publier la campagne",
    `${detailProduits}\n\nDurée prévue : ${duree} h\n\nLa publication rendra cette vente flash accessible aux clients.`,
    [
      {
        text: "Annuler",
        style: "cancel",
        onPress: libererVerrou,
      },
      {
        text: "Publier",
        onPress: async () => {
          demandeLancee = true;
          setFlashPublicationPhase("requete");
          try {
            const data = await adminFetchOrThrow(
              `/admin/flash-campaigns/${encodeURIComponent(campaignId)}/publish`,
              { method: "POST" },
            );
            if (data.published !== true || data.status !== "active") {
              throw new Error(
                "Le serveur n'a pas confirmé la publication de la campagne.",
              );
            }
            showToast(
              "Campagne publiée. La vente flash est accessible aux clients.",
            );
            await loadFlashCampaigns();
          } catch (err) {
            Alert.alert("Erreur", err.message);
          } finally {
            libererVerrou();
            setFlashPublicationId("");
            setFlashPublicationPhase("");
          }
        },
      },
    ],
    {
      cancelable: true,
      onDismiss: () => {
        if (!demandeLancee) libererVerrou();
      },
    },
  );
};

  const appliquerEtatCommandesClient = (etat) => {
    commandesClientRef.current = etat.commandes;
    setCommandesClient(etat.commandes);
    setCurseurCommandesClient(etat.curseur);
    setErreurCommandesClient(etat.erreurListe);
    setErreurPageCommandes(etat.erreurPage);
  };

  const chargerCommandesClient = async (item, cursor) => {
  const uid = String(item?.uid || "").trim();
  if (
    !uid ||
    uid.includes("@") ||
    /\s/.test(uid) ||
    uid.startsWith("guest_")
  ) {
    Alert.alert("Client", "Identifiant client invalide.");
    return;
  }
  const suite = Boolean(cursor);
  if (suite) {
    if (!reserverChargementPage(verrouPageCommandes.current)) return;
    setChargementPageCommandes(true);
  } else {
    generationCommandesRef.current += 1;
    libererChargementPage(verrouPageCommandes.current);
    setClientSelectionne(item);
    commandesClientRef.current = [];
    setCommandesClient([]);
    setCurseurCommandesClient(null);
    setErreurCommandesClient("");
    setErreurPageCommandes("");
    setCommandesClientLoading(true);
  }
  const generation = generationCommandesRef.current;
  try {
    const chemin = `/admin/users/${encodeURIComponent(uid)}/orders${
      cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""
    }`;
    const data = await adminFetchOrThrow(chemin);
    if (generationCommandesRef.current !== generation) return;
    const commandes = Array.isArray(data.orders)
      ? data.orders.filter((commande) => commande?.userId === uid)
      : [];
    appliquerEtatCommandesClient(
      appliquerPageCommandesClient({
        suite,
        precedentes: commandesClientRef.current,
        curseurActuel: cursor,
        ok: true,
        commandes,
        nextCursor: data.nextCursor,
        message: "",
      }),
    );
  } catch (err) {
    if (generationCommandesRef.current !== generation) return;
    appliquerEtatCommandesClient(
      appliquerPageCommandesClient({
        suite,
        precedentes: commandesClientRef.current,
        curseurActuel: cursor,
        ok: false,
        commandes: [],
        nextCursor: null,
        message: err.message || "Impossible de charger les commandes.",
      }),
    );
  } finally {
    if (generationCommandesRef.current === generation) {
      if (suite) libererChargementPage(verrouPageCommandes.current);
      setCommandesClientLoading(false);
      setChargementPageCommandes(false);
    }
  }
};

  const chargerResumeCommercial = async (item) => {
    const uid = String(item?.uid || "").trim();
    if (
      !uid ||
      uid.includes("@") ||
      /\s/.test(uid) ||
      uid.startsWith("guest_")
    ) {
      return;
    }
    generationResumeRef.current += 1;
    const generation = generationResumeRef.current;
    setResumeCommercial(null);
    setErreurResumeCommercial("");
    setResumeCommercialLoading(true);
    try {
      const data = await adminFetchOrThrow(
        `/admin/users/${encodeURIComponent(uid)}/commercial-summary`,
      );
      if (generationResumeRef.current !== generation) return;
      const resultat = validerResumeCommercial(data, uid);
      if (!resultat.ok) {
        setResumeCommercial(null);
        setErreurResumeCommercial("Résumé commercial invalide.");
        return;
      }
      setResumeCommercial(resultat.summary);
      setErreurResumeCommercial("");
    } catch (err) {
      if (generationResumeRef.current !== generation) return;
      setResumeCommercial(null);
      setErreurResumeCommercial(
        err.message || "Impossible de charger le résumé commercial.",
      );
    } finally {
      if (generationResumeRef.current === generation) {
        setResumeCommercialLoading(false);
      }
    }
  };

  useEffect(() => {
    adminMonteRef.current = true;
    return () => {
      adminMonteRef.current = false;
    };
  }, []);

  const marquerFactureEnCours = (commandeId, enCours) => {
    if (enCours) {
      verrouFacturesRef.current.add(commandeId);
    } else {
      verrouFacturesRef.current.delete(commandeId);
    }
    if (!adminMonteRef.current) return;
    setIdsFacturesEnCours((precedents) => {
      const suivants = new Set(precedents);
      if (enCours) suivants.add(commandeId);
      else suivants.delete(commandeId);
      return suivants;
    });
  };

  const telechargerFactureAdmin = async (commande) => {
    if (!factureAdminEligibleTelechargement(commande)) {
      Alert.alert(
        "Facture",
        "Cette commande n'a pas de facture téléchargeable.",
      );
      return;
    }
    const commandeId = commande.id.trim();
    if (verrouFacturesRef.current.has(commandeId)) return;

    marquerFactureEnCours(commandeId, true);
    let uriReussie = null;
    try {
      if (!FileSystem.cacheDirectory) {
        Alert.alert(
          "Facture",
          "Espace de cache indisponible. Impossible d'enregistrer la facture.",
        );
        return;
      }

      const idSanitise = commandeId.replace(/[^a-zA-Z0-9_-]/g, "_");
      const tenterTelechargement = () => {
        const destination = uriCacheFactureAdmin(idSanitise);
        return adminTelechargerFichier(
          "/admin/factures/" +
            encodeURIComponent(commandeId) +
            "/telecharger",
          destination,
        );
      };

      let resultat;
      try {
        resultat = await tenterTelechargement();
      } catch (error) {
        if (error?.code !== "FACTURE_EN_COURS") throw error;
        await new Promise((resolve) => setTimeout(resolve, 2000));
        resultat = await tenterTelechargement();
      }

      const uri =
        typeof resultat?.uri === "string" ? resultat.uri.trim() : "";
      if (!uri) {
        throw new Error("Le fichier PDF téléchargé est invalide.");
      }
      uriReussie = uri;

      const partageDisponible = await Sharing.isAvailableAsync();
      if (partageDisponible) {
        await Sharing.shareAsync(uriReussie, {
          mimeType: "application/pdf",
          dialogTitle: "Facture MissOdora",
          UTI: "com.adobe.pdf",
        });
      } else {
        Alert.alert(
          "Facture",
          "Le partage de fichiers n'est pas disponible sur cet appareil.",
        );
      }
    } catch (error) {
      Alert.alert("Facture", messageErreurFactureAdmin(error));
      if (estRefusAccesAdmin(error) && adminMonteRef.current) {
        setAuthorized(false);
        setError(messageErreurFactureAdmin(error));
      }
    } finally {
      if (uriReussie) {
        try {
          await FileSystem.deleteAsync(uriReussie, { idempotent: true });
        } catch (_) {
          // Le nettoyage ne masque pas l'erreur métier.
        }
      }
      verrouFacturesRef.current.delete(commandeId);
      if (adminMonteRef.current) {
        setIdsFacturesEnCours((precedents) => {
          const suivants = new Set(precedents);
          suivants.delete(commandeId);
          return suivants;
        });
      }
    }
  };

  const fermerFicheClient = () => {
    generationCommandesRef.current += 1;
    generationResumeRef.current += 1;
    libererChargementPage(verrouPageCommandes.current);
    setClientSelectionne(null);
    commandesClientRef.current = [];
    setCommandesClient([]);
    setCurseurCommandesClient(null);
    setErreurCommandesClient("");
    setErreurPageCommandes("");
    setCommandesClientLoading(false);
    setChargementPageCommandes(false);
    setResumeCommercial(null);
    setErreurResumeCommercial("");
    setResumeCommercialLoading(false);
  };

  const ouvrirFicheClient = (item) => {
    chargerCommandesClient(item, null);
    chargerResumeCommercial(item);
  };

  const renderUser = ({ item }) => (
    <View style={styles.userCard}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => ouvrirFicheClient(item)}
      >
        <View style={styles.userInfo}>
          <Text style={styles.userName}>
            {item.displayName || "Client MissOdora"}
          </Text>
          <Text style={styles.email}>
            {item.email || "E-mail non renseigné"}
          </Text>
          <Text style={styles.detail}>
            Compte : {item.disabled ? "Bloqué" : "Actif"}
          </Text>
          <Text style={styles.detail}>
            E-mail Firebase : {item.emailVerified ? "Oui" : "Non"}
          </Text>
          <Text style={styles.detail}>
            E-mail contact : {item.emailContactVerified ? "Oui" : "Non"}
          </Text>
          {item.contactEmail ? (
            <Text style={styles.detail}>Adresse : {item.contactEmail}</Text>
          ) : null}
          {item.isAdmin && (
            <Text style={styles.adminLabel}>ADMINISTRATEUR</Text>
          )}
        </View>
      </TouchableOpacity>
      {!item.isAdmin && (
        <TouchableOpacity
          style={[
            styles.actionButton,
            item.disabled ? styles.unblockButton : styles.blockButton,
          ]}
          onPress={() => changeUserStatus(item)}
        >
          <Text style={styles.actionText}>
            {item.disabled ? "Débloquer" : "Bloquer"}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderOrder = ({ item }) => (
    <View style={styles.orderCard}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() =>
          navigation.navigate("DetailCommande", {
            commande: { ...item, _adminView: true },
          })
        }
      >
        <View style={styles.orderHeader}>
          <Text style={styles.orderId}>#{item.id.slice(-8).toUpperCase()}</Text>
          <View
            style={[
              styles.statutBadge,
              { backgroundColor: statutCouleur(item.statut) },
            ]}
          >
            <Text style={styles.statutText}>{item.statut}</Text>
          </View>
        </View>
        <Text style={styles.orderClient}>
          {item.clientName || item.clientEmail || "Client inconnu"}
        </Text>
        {item.clientEmail && item.clientName ? (
          <Text style={styles.detail}>{item.clientEmail}</Text>
        ) : null}
        <Text style={styles.orderTotal}>
          {(item.montantRecalcule || item.total || 0).toFixed(2)} €
          {item.reductionAppliquee > 0
            ? `  (−${item.reductionAppliquee}%)`
            : ""}
        </Text>
        <Text style={styles.detail}>
          {item.articlesCount} article(s) • {formatDate(item.createdAt)}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.changeStatutButton}
        onPress={() => changeOrderStatus(item)}
      >
        <Text style={styles.changeStatutText}>Changer le statut</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStatCard = (label, value, color) => (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
  const filteredCatalogue = catalogueProduits.filter((p) => {
    const q = searchCatalogue.trim().toLowerCase();
    if (!q) return true;
    return (
      String(p.nom || "")
        .toLowerCase()
        .includes(q) ||
      String(p.id || "")
        .toLowerCase()
        .includes(q)
    );
  });
  const produitFlashSelectionne =
    catalogueProduits.find(
      (item) => String(item.id) === flashProductId.trim(),
    ) || null;
  const contenancesFlash = contenancesTarifees(produitFlashSelectionne);
  const prixNormalOfficiel = prixOfficielContenance(
    produitFlashSelectionne,
    flashContenance,
  );
  const campagnesFlashAffichees = [...flashCampagnes].sort((a, b) => {
    if (a?.status === "draft" && b?.status !== "draft") return -1;
    if (b?.status === "draft" && a?.status !== "draft") return 1;
    return String(a?.campaignId || "").localeCompare(
      String(b?.campaignId || ""),
    );
  });
  const campagnesEnCours = campagnesFlashAffichees.filter(
    (campagne) =>
      campagne?.presentation?.espace === "encours" && !brouillonFerme(campagne),
  );
  const campagnesHistorique = trierCampagnesHistorique(
    flashCampagnes.filter(
      (campagne) =>
        campagne?.historyArchived !== true &&
        (campagne?.presentation?.espace === "historique" ||
          brouillonFerme(campagne)),
    ),
  );
  const nombreCampagnesNonClassees = flashCampagnes.filter((campagne) => {
    const espace = campagne?.presentation?.espace;
    return espace !== "encours" && espace !== "historique";
  }).length;
  const renduCampagneHistorique = (campagne, index) => {
    const lignes = Array.isArray(campagne?.produitsDetail)
      ? campagne.produitsDetail
      : [];
    const cle = String(campagne?.campaignId || `historique-${index}`);
    const libelle = brouillonFerme(campagne)
      ? "Brouillon fermé"
      : typeof campagne?.presentation?.libelle === "string"
        ? campagne.presentation.libelle.trim()
        : "";
    const motif =
      typeof campagne?.saleCloseReason === "string"
        ? campagne.saleCloseReason.trim()
        : "";
    const clotureVente = campagne?.saleClosedAt;
    const clotureVentePresente =
      clotureVente !== undefined &&
      clotureVente !== null &&
      clotureVente !== "";
    return (
      <View key={cle} style={styles.formCard}>
        <Text style={styles.detail}>
          Identifiant : {campagne?.campaignId || "—"}
        </Text>
        {libelle ? (
          <Text style={styles.detail}>Libellé : {libelle}</Text>
        ) : null}
        <Text style={styles.detail}>
          Création : {formaterDateCampagne(campagne?.createdAt)}
        </Text>
        <Text style={styles.detail}>
          Publication : {formaterDateCampagne(campagne?.publishedAt)}
        </Text>
        <Text style={styles.detail}>
          Fin : {formaterDateCampagne(campagne?.endTimestamp)}
        </Text>
        <Text style={styles.detail}>
          Clôture : {formaterDateCampagne(campagne?.closedAt)}
        </Text>
        {clotureVentePresente ? (
          <Text style={styles.detail}>
            Clôture de la vente : {formaterDateCampagne(clotureVente)}
          </Text>
        ) : null}
        {motif ? (
          <Text style={styles.detail}>
            Motif : {libelleMotifCloture(motif)}
          </Text>
        ) : null}
        {lignes.length === 0 ? (
          <Text style={styles.detail}>Aucun produit enregistré.</Text>
        ) : (
          lignes.map((ligne, ligneIndex) => (
            <Text key={`${cle}-${ligneIndex}`} style={styles.detail}>
              • {ligne?.nom || ligne?.productId || "Produit"}{" "}
              {ligne?.contenance || "—"}
              {"\n"}Prix normal : {ligne?.prixNormal ?? "—"} €{"\n"}Prix flash :{" "}
              {ligne?.prixFlash ?? "—"} €{"\n"}Quota initial :{" "}
              {ligne?.quotaInitial ?? "—"}
              {"\n"}Réservées : {ligne?.quantiteReservee ?? 0}
              {"\n"}Consommées : {ligne?.quantiteConsommee ?? 0}
              {"\n"}Disponibles : {quantiteDisponibleFlash(ligne)}
            </Text>
          ))
        )}
        <TouchableOpacity
          style={[
            styles.primaryButton,
            { backgroundColor: "#8b2525", marginTop: 12 },
          ]}
          onPress={() => supprimerCampagneHistorique(campagne)}
          disabled={flashArchiveHistoriqueId !== ""}
        >
          <Text style={styles.primaryButtonText}>
            {flashArchiveHistoriqueId === campagne?.campaignId
              ? "Suppression..."
              : "Supprimer"}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#d4af37" />
        <Text style={styles.loadingText}>Vérification administrateur...</Text>
      </View>
    );
  }

  if (authorized === null) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Vérification administrateur</Text>
        <Text style={styles.error}>{error}</Text>
        <TouchableOpacity
          style={[styles.primaryButton, { marginTop: 16, paddingHorizontal: 24 }]}
          onPress={verifierAccesAdmin}
        >
          <Text style={styles.primaryButtonText}>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

if (authorized === false) {
  return (
    <View style={styles.center}>
      <Text style={styles.title}>Accès refusé</Text>
      <Text style={styles.error}>{error}</Text>
    </View>
  );
}

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <Text style={styles.backButtonText}>‹ Retour</Text>
      </TouchableOpacity>

      <Text style={styles.title}>MISSODORA</Text>
      <Text style={styles.subtitle}>ESPACE ADMINISTRATEUR</Text>

      <View style={styles.tabsColumn}>
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              tab === "clients" && styles.tabButtonActive,
            ]}
            onPress={() => setTab("clients")}
          >
            <Text
              style={[styles.tabText, tab === "clients" && styles.tabTextActive]}
            >
              Clients
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, tab === "orders" && styles.tabButtonActive]}
            onPress={() => setTab("orders")}
          >
            <Text
              style={[styles.tabText, tab === "orders" && styles.tabTextActive]}
            >
              Commandes
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, tab === "stats" && styles.tabButtonActive]}
            onPress={() => setTab("stats")}
          >
            <Text
              style={[styles.tabText, tab === "stats" && styles.tabTextActive]}
            >
              Dashboard
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, tab === "promos" && styles.tabButtonActive]}
            onPress={() => setTab("promos")}
          >
            <Text
              style={[styles.tabText, tab === "promos" && styles.tabTextActive]}
            >
              Promos
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tabButton, tab === "flash" && styles.tabButtonActive]}
            onPress={() => setTab("flash")}
          >
            <Text
              style={[styles.tabText, tab === "flash" && styles.tabTextActive]}
            >
              Ventes Flash
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabButton,
              tab === "historique" && styles.tabButtonActive,
            ]}
            onPress={() => setTab("historique")}
          >
            <Text
              style={[
                styles.tabText,
                tab === "historique" && styles.tabTextActive,
              ]}
              numberOfLines={1}
            >
              Historique
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabButton,
              tab === "produits" && styles.tabButtonActive,
            ]}
            onPress={() => setTab("produits")}
          >
            <Text
              style={[
                styles.tabText,
                tab === "produits" && styles.tabTextActive,
              ]}
            >
              Produits
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {!!error &&
        tab !== "stats" &&
        tab !== "orders" &&
        tab !== "promos" &&
        tab !== "flash" &&
        tab !== "historique" &&
        tab !== "clients" && <Text style={styles.error}>{error}</Text>}
      {(tab === "flash" || tab === "historique") &&
        !!avertissementReconciliation &&
        !erreurListeFlash && (
          <Text style={styles.avertissement}>
            {avertissementReconciliation}
          </Text>
        )}
      {(tab === "flash" || tab === "historique") &&
        nombreCampagnesNonClassees > 0 && (
          <Text style={styles.avertissement}>
            {nombreCampagnesNonClassees} campagne(s) sans classement reçu du
            serveur. Elles ne sont affichées ni dans Campagnes en cours ni dans
            l'historique.
          </Text>
        )}

            {tab === "clients" &&
        (!usersChargesUneFois ? (
          echecChargementUsers && !usersLoading ? (
            <View style={styles.center}>
              <Text style={styles.error}>
                {erreurListeUsers || "Impossible de charger les clients."}
              </Text>
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  { marginTop: 16, paddingHorizontal: 24 },
                ]}
                onPress={() => loadUsers()}
              >
                <Text style={styles.primaryButtonText}>Réessayer</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#d4af37" />
              <Text style={styles.loadingText}>Chargement...</Text>
            </View>
          )
        ) : (
          <ClientsTab
            users={users}
            searchUsers={searchUsers}
            onSearchChange={setSearchUsers}
            onOpenClient={ouvrirFicheClient}
            onChangeStatus={changeUserStatus}
            userMutationUid={userMutationUid}
            userConfirmationUid={userConfirmationUid}
            usersLoading={usersLoading}
            erreurListeUsers={erreurListeUsers}
            refreshing={refreshVisiblePourOnglet(refreshActif, "clients")}
            onRefresh={() => {
              lancerRafraichissementAdmin("clients", loadUsers);
            }}
            onRetry={() => loadUsers()}
          />
        ))}

            {tab === "orders" && (
  <OrdersTab
    orders={orders}
    ordersLoading={ordersLoading}
    searchOrders={searchOrders}
    onSearchChange={setSearchOrders}
    onSubmitSearch={loadOrders}
    onClearSearch={() => {
      setSearchOrders("");
      loadOrders("");
    }}
    statutFilter={statutFilter}
    onFilterChange={setStatutFilter}
    refreshing={refreshVisiblePourOnglet(refreshActif, "orders")}
    onRefresh={() => {
      lancerRafraichissementAdmin("orders", loadOrders);
    }}
    onChangeStatus={changeOrderStatus}
    navigation={navigation}
    curseurOrders={curseurOrders}
    chargementPageOrders={chargementPageOrders}
    onLoadMore={loadMoreOrders}
    dejaChargee={generationListeOrdersRef.current > 0}
    rechercheAppliquee={rechercheListeOrdersRef.current}
    erreurListeOrders={erreurListeOrders}
    erreurPageOrders={erreurPageOrders}
    onRetry={loadOrders}
    paginationPossible={
      !!curseurOrders &&
      generationOrdersRef.current === generationListeOrdersRef.current
    }
  />
)}

      {tab === "stats" && (
  <StatsTab
    stats={stats}
    statsLoading={statsLoading}
    statsErreur={statsErreur}
    refreshing={refreshVisiblePourOnglet(refreshActif, "stats")}
    onRefresh={() => {
      lancerRafraichissementAdmin("stats", loadStats);
    }}
    onRetry={loadStats}
  />
)}

      {tab === "promos" && (
  <PromosTab
    promos={promos}
    promosLoading={promosLoading}
    promosDejaChargees={promosDejaChargees}
    erreurListePromos={erreurListePromos}
    refreshing={refreshVisiblePourOnglet(refreshActif, "promos")}
    onRefresh={() => {
      lancerRafraichissementAdmin("promos", loadPromos);
    }}
    onRetry={loadPromos}
    newPromoCode={newPromoCode}
    onNewPromoCodeChange={setNewPromoCode}
    newPromoReduction={newPromoReduction}
    onNewPromoReductionChange={setNewPromoReduction}
    onCreatePromo={createPromo}
    promoCreationEnCours={promoCreationEnCours}
    onDisablePromo={disablePromo}
    onDeletePromo={deletePromo}
    promoMutationCode={promoMutationCode}
    promoMutationType={promoMutationType}
  />
)}
      {tab === "flash" && (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshVisiblePourOnglet(refreshActif, "flash")}
              onRefresh={() => {
                lancerRafraichissementAdmin("flash-zone", loadFlashCampaigns);
              }}
              tintColor="#d4af37"
            />
          }
        >
          <FlashStocksBlock
  flashSyncProjectionsEnCours={flashSyncProjectionsEnCours}
  flashSyncProjectionsPhase={flashSyncProjectionsPhase}
  flashSyncProjectionsResultat={flashSyncProjectionsResultat}
  onSynchroniser={synchroniserStocksFlash}
/>
          {!flashDejaChargees ? (
            erreurListeFlash && !flashCampagnesLoading ? (
              <View style={styles.center}>
                <Text style={styles.error}>{erreurListeFlash}</Text>
                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    { marginTop: 16, paddingHorizontal: 24 },
                  ]}
                  disabled={flashCampagnesLoading}
                  onPress={() => loadFlashCampaigns()}
                >
                  <Text style={styles.primaryButtonText}>Réessayer</Text>
                </TouchableOpacity>
              </View>
            ) : refreshVisiblePourOnglet(refreshActif, "flash") ? null : (
              <View style={styles.center}>
                <ActivityIndicator size="large" color="#d4af37" />
                <Text style={styles.loadingText}>Chargement...</Text>
              </View>
            )
          ) : (
            <>
              {flashCampagnesLoading &&
              !refreshVisiblePourOnglet(refreshActif, "flash") ? (
                <View style={{ alignItems: "center", paddingVertical: 8 }}>
                  <ActivityIndicator size="small" color="#d4af37" />
                  <Text style={styles.loadingText}>Mise à jour...</Text>
                </View>
              ) : null}
              {erreurListeFlash && !flashCampagnesLoading ? (
                <View style={{ alignItems: "center", marginBottom: 8 }}>
                  <Text style={styles.error}>{erreurListeFlash}</Text>
                  <TouchableOpacity
                    style={[
                      styles.primaryButton,
                      { marginTop: 12, paddingHorizontal: 24 },
                    ]}
                    disabled={flashCampagnesLoading}
                    onPress={() => loadFlashCampaigns()}
                  >
                    <Text style={styles.primaryButtonText}>Réessayer</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              <FlashCampagnesBlock
                campagnesEnCours={campagnesEnCours}
                flashPublicationId={flashPublicationId}
                flashPublicationPhase={flashPublicationPhase}
                flashFermetureId={flashFermetureId}
                flashFermeturePhase={flashFermeturePhase}
                onPublish={publishFlashCampaign}
                onClose={closeFlashCampaign}
              />
            </>
          )}
                    <FlashProduitsDispoBlock
            catalogueProduits={catalogueProduits}
            searchCatalogue={searchCatalogue}
            onSearchCatalogueChange={setSearchCatalogue}
            onSelectProduct={setFlashProductId}
          />

                    <FlashCreateForm
            flashProductId={flashProductId}
            onFlashProductIdChange={setFlashProductId}
            flashContenance={flashContenance}
            onFlashContenanceChange={setFlashContenance}
            flashPrixFlash={flashPrixFlash}
            onFlashPrixFlashChange={setFlashPrixFlash}
            flashQuota={flashQuota}
            onFlashQuotaChange={setFlashQuota}
            flashDuree={flashDuree}
            onFlashDureeChange={setFlashDuree}
            flashProduits={flashProduits}
            contenancesFlash={contenancesFlash}
            produitFlashSelectionne={produitFlashSelectionne}
            prixNormalOfficiel={prixNormalOfficiel}
            flashCreationEnCours={flashCreationEnCours}
            onAddFlashProduct={addFlashProduct}
            onCreateFlashCampaign={createFlashCampaign}
          />
        </ScrollView>
      )}

            {tab === "historique" && (
        <HistoriqueTab
          campagnesHistorique={campagnesHistorique}
          flashCampagnesLoading={flashCampagnesLoading}
          flashDejaChargees={flashDejaChargees}
          erreurListeFlash={erreurListeFlash}
          refreshing={refreshVisiblePourOnglet(refreshActif, "historique")}
          onRefresh={() => {
            lancerRafraichissementAdmin("flash-zone", loadFlashCampaigns);
          }}
          onRetry={() => loadFlashCampaigns()}
          flashArchiveHistoriqueId={flashArchiveHistoriqueId}
          onSupprimer={supprimerCampagneHistorique}
        />
            )}
      {tab === "produits" && (
        <ProduitsTab
          produitsAdmin={produitsAdmin}
          produitsAdminLoading={produitsAdminLoading}
          produitsAdminErreur={produitsAdminErreur}
          produitsDejaCharges={produitsDejaCharges}
          searchProduitsAdmin={searchProduitsAdmin}
          onSearchChange={setSearchProduitsAdmin}
          produitEnCours={produitEnCours}
          onChangeDisponibilite={changerDisponibiliteProduit}
          refreshing={refreshVisiblePourOnglet(refreshActif, "produits")}
          onRefresh={() => {
            lancerRafraichissementAdmin("produits", loadProduitsAdmin);
          }}
          onRetry={loadProduitsAdmin}
        />
      )}
      <ClientDetailModal
        visible={!!clientSelectionne && ecranAuPremierPlan}
        client={clientSelectionne}
        commandesClient={commandesClient}
        commandesClientLoading={commandesClientLoading}
        chargementPageCommandes={chargementPageCommandes}
        curseurCommandesClient={curseurCommandesClient}
        erreurCommandesClient={erreurCommandesClient}
        erreurPageCommandes={erreurPageCommandes}
        resumeCommercial={resumeCommercial}
        resumeCommercialLoading={resumeCommercialLoading}
        erreurResumeCommercial={erreurResumeCommercial}
        onRetryResume={() => chargerResumeCommercial(clientSelectionne)}
        onRetryCommandes={() => chargerCommandesClient(clientSelectionne, null)}
        onClose={fermerFicheClient}
        onChangeStatus={changeUserStatus}
        userMutationUid={userMutationUid}
        userConfirmationUid={userConfirmationUid}
        onChargerPlus={() =>
          chargerCommandesClient(clientSelectionne, curseurCommandesClient)
        }
        onOuvrirCommande={(commande) =>
          navigation.navigate("DetailCommande", {
            commande: { ...commande, _adminView: true },
          })
        }
        estFacturePdfEligible={factureAdminEligibleTelechargement}
        idsFacturesEnCours={idsFacturesEnCours}
        onTelechargerFacture={telechargerFactureAdmin}
      >
        <Toast
          visible={toast.visible}
          message={toast.message}
          onHide={() => setToast({ visible: false, message: "" })}
        />
      </ClientDetailModal>
      <OrderStatusModal
        visible={!!orderToChange}
        order={orderToChange}
        changingStatus={changingStatus}
        onClose={() => setOrderToChange(null)}
        onConfirm={confirmChangeStatus}
      />
      <Toast
        visible={toast.visible}
        message={toast.message}
        onHide={() => setToast({ visible: false, message: "" })}
      />
    </View>
  );
}


