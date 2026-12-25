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
  clearAdminTokenCache,
  getAdminToken as getAdminTokenCached,
} from "../src/api/adminApi";
import { getAllProduits } from "../data/produitsData";
import { getPrixParContenance } from "../data/prixParContenance";
import { auth } from "../src/firebaseConfig";
import { API_BASE_URL } from "../src/runtimeConfig";
import { useIsFocused } from "@react-navigation/native";

const API_URL = API_BASE_URL;

function contenancesTarifees(produit) {
  if (!produit || typeof produit.nom !== "string") return [];
  const grille = getPrixParContenance(produit.nom);
  const candidats =
    Array.isArray(produit.contenances) && produit.contenances.length > 0
      ? produit.contenances
      : Object.keys(grille);
  return candidats.filter((contenance) => {
    const prix = grille[contenance];
    return typeof prix === "number" && Number.isFinite(prix) && prix > 0;
  });
}

function fusionnerCommandesClient(precedentes, suivantes) {
  const connus = new Set(
    precedentes.map((commande) => commande && commande.id),
  );
  return precedentes.concat(
    suivantes.filter((commande) => commande && !connus.has(commande.id)),
  );
}

function quantiteDisponibleFlash(ligne) {
  const initial = Number(ligne?.quotaInitial);
  const reservee = Number(ligne?.quantiteReservee ?? 0);
  const consommee = Number(ligne?.quantiteConsommee ?? 0);
  if (![initial, reservee, consommee].every(Number.isFinite)) return "—";
  return Math.max(0, initial - reservee - consommee);
}

function instantCampagne(valeur) {
  if (typeof valeur === "number" && Number.isFinite(valeur)) return valeur;
  if (typeof valeur === "string" && valeur.trim() !== "") {
    const ms = Date.parse(valeur);
    return Number.isFinite(ms) ? ms : null;
  }
  if (valeur && typeof valeur === "object") {
    const secondes = valeur.seconds ?? valeur._seconds;
    const nanos = valeur.nanoseconds ?? valeur._nanoseconds ?? 0;
    if (typeof secondes === "number" && Number.isFinite(secondes)) {
      return (
        secondes * 1000 + (Number.isFinite(nanos) ? Math.floor(nanos / 1e6) : 0)
      );
    }
  }
  return null;
}

function formaterDateCampagne(valeur) {
  const ms = instantCampagne(valeur);
  if (ms === null) return "—";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function trierCampagnesHistorique(liste) {
  return [...liste].sort((a, b) => {
    const recente =
      (instantCampagne(b?.createdAt) ?? 0) -
      (instantCampagne(a?.createdAt) ?? 0);
    if (recente !== 0) return recente;
    return String(a?.campaignId || "").localeCompare(
      String(b?.campaignId || ""),
    );
  });
}

function libelleMotifCloture(raison) {
  if (raison === "expired") return "Expirée (expired)";
  if (raison === "quota") return "Épuisée (quota)";
  return raison;
}

function brouillonFerme(campagne) {
  return campagne?.status === "closed" && campagne?.published !== true;
}

function avertissementReconciliationPartielle(data) {
  const erreurs = Array.isArray(data?.erreurs) ? data.erreurs : [];
  const lignes = erreurs.map((erreur) => {
    const identifiant =
      typeof erreur?.campaignId === "string" && erreur.campaignId.trim()
        ? erreur.campaignId.trim()
        : "campagne inconnue";
    const code =
      typeof erreur?.code === "string" && erreur.code.trim()
        ? erreur.code.trim()
        : "sans code";
    const message =
      typeof erreur?.message === "string" && erreur.message.trim()
        ? erreur.message.trim()
        : "erreur non détaillée";
    return `${identifiant} : ${code} : ${message}`;
  });
  const entete =
    "Réconciliation partielle : certaines campagnes expirées n'ont pas été traitées.";
  return lignes.length > 0 ? `${entete}\n${lignes.join("\n")}` : entete;
}

function doitChargerCampagnesFlash(ongletPrecedent, ongletSuivant) {
  const zoneFlash = (onglet) => onglet === "flash" || onglet === "historique";
  return zoneFlash(ongletSuivant) && !zoneFlash(ongletPrecedent);
}

function appliquerPageCommandesClient({
  suite,
  precedentes,
  curseurActuel,
  ok,
  commandes,
  nextCursor,
  message,
}) {
  if (!ok) {
    if (!suite) {
      return {
        commandes: [],
        curseur: null,
        erreurListe: message,
        erreurPage: "",
      };
    }
    return {
      commandes: precedentes,
      curseur: curseurActuel,
      erreurListe: "",
      erreurPage:
        "Impossible de charger les commandes plus anciennes. " + message,
    };
  }
  return {
    commandes: suite
      ? fusionnerCommandesClient(precedentes, commandes)
      : commandes,
    curseur: typeof nextCursor === "string" && nextCursor ? nextCursor : null,
    erreurListe: "",
    erreurPage: "",
  };
}

function reserverChargementPage(verrou) {
  if (verrou.enCours) return false;
  verrou.enCours = true;
  return true;
}

function libererChargementPage(verrou) {
  verrou.enCours = false;
}

function prixOfficielContenance(produit, contenance) {
  if (!produit || !contenance) return null;
  const prix = getPrixParContenance(produit.nom)[contenance];
  if (typeof prix !== "number" || !Number.isFinite(prix) || prix <= 0)
    return null;
  return prix;
}

function entierStrict(valeur) {
  if (typeof valeur !== "string" || !/^\d+$/.test(valeur.trim())) return null;
  const nombre = Number(valeur.trim());
  return Number.isSafeInteger(nombre) ? nombre : null;
}

function nombrePrix(valeur) {
  if (typeof valeur !== "string") return null;
  const texte = valeur.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(texte)) return null;
  const nombre = Number(texte);
  return Number.isFinite(nombre) ? nombre : null;
}

function prixFlashAcceptable(prixFlash, prixNormal) {
  if (typeof prixFlash !== "number" || !Number.isFinite(prixFlash))
    return false;
  if (
    typeof prixNormal !== "number" ||
    !Number.isFinite(prixNormal) ||
    prixNormal <= 0
  )
    return false;
  const produit = prixFlash * 100;
  const centimes = Math.round(produit);
  const centimesNormal = Math.round(prixNormal * 100);
  if (!Number.isSafeInteger(centimes) || Math.abs(produit - centimes) > 1e-6)
    return false;
  return centimes > 0 && centimes < centimesNormal;
}

function messageReponseApi(response, data, secours) {
  const code = typeof data?.error === "string" ? data.error : "";
  const message =
    typeof data?.message === "string" && data.message.trim()
      ? data.message.trim()
      : "";
  const texte = message || code || secours;
  if (code && message && code !== message) {
    return `${texte} (${response.status} ${code})`;
  }
  return `${texte} (${response.status})`;
}

function nombreResultatSync(valeur) {
  return Number.isSafeInteger(valeur) ? String(valeur) : "—";
}

function formaterResultatSyncProjections(data) {
  const erreurs = Array.isArray(data?.erreurs) ? data.erreurs : [];
  const lignes = [
    `Campagnes examinées : ${nombreResultatSync(data?.examinees)}`,
    `Projections créées : ${nombreResultatSync(data?.creees)}`,
    `Projections mises à jour : ${nombreResultatSync(data?.actualisees)}`,
    `Projections déjà à jour : ${nombreResultatSync(data?.inchangees)}`,
    `Campagnes ignorées : ${nombreResultatSync(data?.ignorees)}`,
  ];
  if (erreurs.length > 0) {
    lignes.push("Erreurs :");
    for (const erreur of erreurs) {
      const identifiant =
        typeof erreur?.campaignId === "string" && erreur.campaignId.trim()
          ? erreur.campaignId.trim()
          : "campagne inconnue";
      const code =
        typeof erreur?.code === "string" && erreur.code.trim()
          ? erreur.code.trim()
          : "sans code";
      const message =
        typeof erreur?.message === "string" && erreur.message.trim()
          ? erreur.message.trim()
          : "erreur non détaillée";
      lignes.push(`${identifiant} : ${code} : ${message}`);
    }
  }
  return lignes.join("\n");
}

function campagneBrouillonNonPubliee(data) {
  return (
    data?.published === false &&
    data?.status === "draft" &&
    data?.campagne?.status === "draft" &&
    data?.campagne?.published === false &&
    typeof data?.campagne?.campaignId === "string" &&
    data.campagne.campaignId.trim() !== ""
  );
}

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

export default function AdminScreen({ navigation }) {
  const ecranAuPremierPlan = useIsFocused();
  const [tab, setTab] = useState("clients");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [authorized, setAuthorized] = useState(null);
  const [error, setError] = useState("");

  const [users, setUsers] = useState([]);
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

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [searchOrders, setSearchOrders] = useState("");
  const [statutFilter, setStatutFilter] = useState("all");

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const [promos, setPromos] = useState([]);
  const [promosLoading, setPromosLoading] = useState(false);
  const [newPromoCode, setNewPromoCode] = useState("");
  const [newPromoReduction, setNewPromoReduction] = useState("");

  const [flashCampagnes, setFlashCampagnes] = useState([]);
  const [flashCampagnesLoading, setFlashCampagnesLoading] = useState(false);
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

  const getAdminToken = useCallback(async () => {
  try {
    const token = await getAdminTokenCached();
    setAuthorized(true);
    return token;
  } catch (err) {
    if (err.message?.includes("non administrateur")) {
      setAuthorized(false);
    }
    throw err;
  }
}, []);

  const loadUsers = useCallback(async () => {
  try {
    setError("");
    const data = await adminFetchOrThrow("/admin/users");
    setAuthorized(true);   // ← AJOUT
    setUsers(data.users || []);
  } catch (err) {
    setError(err.message || "Une erreur est survenue.");
    // Si 401/403, c'est que pas admin → setAuthorized(false)
    if (err.code === "SESSION_EXPIRED" || err.code === "ACCESS_DENIED") {
      setAuthorized(false);
    }
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
}, []);

  const loadOrders = useCallback(async () => {
    try {
      setError("");
      setOrdersLoading(true);
      const token = await getAdminToken();

      const params = new URLSearchParams();
      params.set("limit", "100");
      if (statutFilter !== "all") params.set("statut", statutFilter);
      if (searchOrders.trim()) params.set("search", searchOrders.trim());

      const response = await fetch(
        `${API_URL}/admin/orders?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Impossible de charger les commandes.");
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setOrdersLoading(false);
      setRefreshing(false);
    }
  }, [getAdminToken, statutFilter, searchOrders]);

  const loadStats = useCallback(async () => {
    try {
      setError("");
      setStatsLoading(true);
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/admin/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error || "Impossible de charger les statistiques.",
        );
      setStats(data.stats || null);
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setStatsLoading(false);
      setRefreshing(false);
    }
  }, [getAdminToken]);

  const loadPromos = useCallback(async () => {
    try {
      setError("");
      setPromosLoading(true);
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/admin/promos`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Impossible de charger les codes promo.");
      setPromos(data.promos || []);
    } catch (err) {
      setError(err.message || "Une erreur est survenue.");
    } finally {
      setPromosLoading(false);
      setRefreshing(false);
    }
  }, [getAdminToken]);

  const loadProduitsAdmin = useCallback(async (options = {}) => {
    const silencieux = options?.silencieux === true;
    try {
      if (!silencieux) {
        setProduitsAdminErreur("");
        setProduitsAdminLoading(true);
      }
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/admin/products`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => null);
      if (response.status === 401) {
        throw new Error("Session expirée. Reconnectez-vous.");
      }
      if (response.status === 403) {
        throw new Error("Accès administrateur refusé.");
      }
      if (!response.ok || !Array.isArray(data?.products)) {
        throw new Error(data?.error || "Impossible de charger les produits.");
      }
      setProduitsAdmin(data.products);
    } catch (err) {
      if (!silencieux) setProduitsAdmin([]);
      const message = String(err?.message || "");
      setProduitsAdminErreur(
        /network|failed to fetch|network request failed/i.test(message)
          ? "Erreur réseau. Impossible de charger les produits."
          : message || "Erreur serveur inattendue.",
      );
    } finally {
      if (!silencieux) setProduitsAdminLoading(false);
      setRefreshing(false);
    }
  }, [getAdminToken]);

  const changerDisponibiliteProduit = useCallback(
    async (productId, disponible) => {
      if (produitEnCoursRef.current) return;
      produitEnCoursRef.current = productId;
      setProduitEnCours(productId);
      try {
        const token = await getAdminToken();
        const response = await fetch(
          `${API_URL}/admin/products/${encodeURIComponent(productId)}/availability`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ disponible }),
          },
        );
        const data = await response.json().catch(() => null);
        if (response.status === 401) {
          throw new Error("Session expirée. Reconnectez-vous.");
        }
        if (response.status === 403) {
          throw new Error("Accès administrateur refusé.");
        }
        if (!response.ok || data?.disponible !== disponible) {
          throw new Error(data?.error || "La disponibilité n'a pas été confirmée.");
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
        Alert.alert(
          "Disponibilité",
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
    [getAdminToken, loadProduitsAdmin],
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
      setError("");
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
    };

    (async () => {
      setFlashCampagnesLoading(true);
      try {
        do {
          chargementFlashRef.current.relancer = false;
          try {
            await executerPasse();
          } catch (err) {
            setError(err?.message || "Une erreur est survenue.");
          }
        } while (chargementFlashRef.current.relancer);
      } finally {
        chargementFlashRef.current.enCours = false;
        chargementFlashRef.current.promesse = null;
        setFlashCampagnesLoading(false);
        setRefreshing(false);
        terminerChargement();
      }
    })();

    return travail;
  }, [getAdminToken]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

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

  const changeUserStatus = async (item) => {
    if (item.isAdmin) {
      Alert.alert(
        "Protection",
        "Un compte administrateur ne peut pas être bloqué ici.",
      );
      return;
    }
    const action = item.disabled ? "unblock" : "block";
    const message = item.disabled
      ? "Voulez-vous réactiver ce compte ?"
      : "Voulez-vous bloquer ce client ?";

    Alert.alert(item.disabled ? "Débloquer" : "Bloquer", message, [
      { text: "Annuler", style: "cancel" },
      {
        text: item.disabled ? "Débloquer" : "Bloquer",
        style: item.disabled ? "default" : "destructive",
        onPress: async () => {
          try {
            const token = await getAdminToken();
            const response = await fetch(
              `${API_URL}/admin/users/${encodeURIComponent(item.uid)}/${action}`,
              { method: "POST", headers: { Authorization: `Bearer ${token}` } },
            );
            const data = await response.json();
            if (!response.ok)
              throw new Error(data.error || "Opération impossible.");
            Alert.alert("MissOdora", data.message || "Modification effectuée.");
            setClientSelectionne((prev) =>
              prev && prev.uid === item.uid
                ? { ...prev, disabled: !item.disabled }
                : prev,
            );
            await loadUsers();
          } catch (err) {
            Alert.alert("Erreur", err.message);
          }
        },
      },
    ]);
  };

  const changeOrderStatus = (item) => {
    // Ouvre le modal avec la commande sélectionnée
    setOrderToChange(item);
  };

  const confirmChangeStatus = async (newStatut) => {
    if (!orderToChange) return;
    setChangingStatus(true);
    try {
      const token = await getAdminToken();
      const response = await fetch(
        `${API_URL}/admin/orders/${encodeURIComponent(orderToChange.id)}/status`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ statut: newStatut.key }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Opération impossible.");
      Alert.alert("MissOdora", `Statut mis à jour : ${newStatut.label}`);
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

    try {
      const token = await getAdminToken();
      const response = await fetch(`${API_URL}/admin/promos`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code, reduction }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Opération impossible.");
      Alert.alert("MissOdora", `Code ${code} créé (${reduction}%)`);
      setNewPromoCode("");
      setNewPromoReduction("");
      await loadPromos();
    } catch (err) {
      Alert.alert("Erreur", err.message);
    }
  };

  const disablePromo = (promo) => {
    Alert.alert("Désactiver", `Désactiver le code ${promo.code} ?`, [
      { text: "Annuler", style: "cancel" },
      {
        text: "Désactiver",
        style: "destructive",
        onPress: async () => {
          try {
            const token = await getAdminToken();
            const response = await fetch(
              `${API_URL}/admin/promos/${encodeURIComponent(promo.code)}/disable`,
              { method: "POST", headers: { Authorization: `Bearer ${token}` } },
            );
            const data = await response.json();
            if (!response.ok)
              throw new Error(data.error || "Opération impossible.");
            Alert.alert("MissOdora", `Code ${promo.code} désactivé`);
            await loadPromos();
          } catch (err) {
            Alert.alert("Erreur", err.message);
          }
        },
      },
    ]);
  };

  const deletePromo = (promo) => {
    Alert.alert(
      "Supprimer définitivement",
      `Supprimer le code ${promo.code} ? Cette action est irréversible.`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: async () => {
            try {
              const token = await getAdminToken();
              const response = await fetch(
                `${API_URL}/admin/promos/${encodeURIComponent(promo.code)}`,
                {
                  method: "DELETE",
                  headers: { Authorization: `Bearer ${token}` },
                },
              );
              const data = await response.json();
              if (!response.ok)
                throw new Error(data.error || "Opération impossible.");
              Alert.alert(
                "MissOdora",
                `Code ${promo.code} supprimé définitivement`,
              );
              await loadPromos();
            } catch (err) {
              Alert.alert("Erreur", err.message);
            }
          },
        },
      ],
    );
  };
  const addFlashProduct = () => {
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

    if (flashCreationEnCours) return;

    try {
      setFlashCreationEnCours(true);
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

      Alert.alert(
        "MissOdora",
        `Campagne brouillon créée (${data.campagne.campaignId}). Elle n'est pas publiée.`,
      );
      setFlashProduits([]);
      await loadFlashCampaigns();
    } catch (err) {
      Alert.alert("Erreur", err.message);
    } finally {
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
              const token = await getAdminToken();
              const response = await fetch(
                `${API_URL}/admin/flash-campaigns/reconcile-projections`,
                {
                  method: "POST",
                  headers: { Authorization: `Bearer ${token}` },
                },
              );
              const data = await response.json().catch(() => ({}));
              const resume = formaterResultatSyncProjections(data);

              if (
                response.status === 200 &&
                data?.success === true &&
                data?.complete === true
              ) {
                setFlashSyncProjectionsResultat(resume);
                Alert.alert("Synchronisation terminée", resume);
                return;
              }

              if (
                response.status === 207 &&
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
                messageReponseApi(
                  response,
                  data,
                  "La synchronisation des stocks flash a échoué.",
                ),
              );
            } catch (err) {
              Alert.alert(
                "Erreur",
                err?.message ||
                  "La synchronisation des stocks flash a échoué.",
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
              const token = await getAdminToken();
              const response = await fetch(
                `${API_URL}/admin/flash-campaigns/${encodeURIComponent(campaignId)}/close`,
                {
                  method: "POST",
                  headers: { Authorization: `Bearer ${token}` },
                },
              );
              const data = await response.json().catch(() => ({}));
              if (!response.ok) {
                throw new Error(
                  messageReponseApi(response, data, "Opération impossible."),
                );
              }
              if (
                data.published !== false ||
                data.campagne?.status !== "closed" ||
                data.campagne?.published !== false
              ) {
                throw new Error(
                  "Le serveur n'a pas confirmé la fermeture sans publication.",
                );
              }
              Alert.alert(
                "MissOdora",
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
              const token = await getAdminToken();
              const response = await fetch(
                `${API_URL}/admin/flash-campaigns/${encodeURIComponent(campaignId)}/archive-historique`,
                {
                  method: "POST",
                  headers: { Authorization: `Bearer ${token}` },
                },
              );
              const data = await response.json().catch(() => ({}));
              if (!response.ok) {
                throw new Error(
                  messageReponseApi(response, data, "Opération impossible."),
                );
              }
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
              Alert.alert(
                "MissOdora",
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
              const token = await getAdminToken();
              const response = await fetch(
                `${API_URL}/admin/flash-campaigns/${encodeURIComponent(campaignId)}/publish`,
                {
                  method: "POST",
                  headers: { Authorization: `Bearer ${token}` },
                },
              );
              const data = await response.json().catch(() => ({}));
              if (!response.ok) {
                throw new Error(
                  messageReponseApi(response, data, "Publication impossible."),
                );
              }
              if (data.published !== true || data.status !== "active") {
                throw new Error(
                  "Le serveur n'a pas confirmé la publication de la campagne.",
                );
              }
              Alert.alert(
                "MissOdora",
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
      const token = await getAdminToken();
      const chemin = `${API_URL}/admin/users/${encodeURIComponent(uid)}/orders`;
      const response = await fetch(
        cursor ? `${chemin}?cursor=${encodeURIComponent(cursor)}` : chemin,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const data = await response.json().catch(() => ({}));
      if (generationCommandesRef.current !== generation) return;
      if (!response.ok)
        throw new Error(data.error || "Impossible de charger les commandes.");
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

  const ouvrirFicheClient = (item) => chargerCommandesClient(item, null);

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
      <ActivityIndicator size="large" color="#d4af37" />
      <Text style={styles.loadingText}>Vérification administrateur...</Text>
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
              Stats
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

      {!!error && <Text style={styles.error}>{error}</Text>}
      {(tab === "flash" || tab === "historique") &&
        !!avertissementReconciliation && (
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

      {tab === "clients" && (
        <>
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher un client, un e-mail ou un UID..."
              placeholderTextColor="#999"
              value={searchUsers}
              onChangeText={setSearchUsers}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchUsers.length > 0 && (
              <TouchableOpacity onPress={() => setSearchUsers("")}>
                <Text style={styles.clearSearch}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.searchCounter}>
            {filteredUsers.length} résultat(s)
          </Text>
          <FlatList
            data={filteredUsers}
            keyExtractor={(item) => item.uid}
            renderItem={renderUser}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadUsers();
                }}
                tintColor="#d4af37"
              />
            }
            ListEmptyComponent={
              <Text style={styles.empty}>Aucun client trouvé.</Text>
            }
          />
        </>
      )}

      {tab === "orders" && (
        <>
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher (email, nom, n° commande)..."
              placeholderTextColor="#999"
              value={searchOrders}
              onChangeText={setSearchOrders}
              onSubmitEditing={loadOrders}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchOrders.length > 0 && (
              <TouchableOpacity onPress={() => setSearchOrders("")}>
                <Text style={styles.clearSearch}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.filtresWrapper}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtresContent}
            >
              {STATUTS_FILTRES.map((f) => (
                <TouchableOpacity
                  key={f.key}
                  style={[
                    styles.filtreChip,
                    statutFilter === f.key && styles.filtreChipActive,
                  ]}
                  onPress={() => setStatutFilter(f.key)}
                >
                  <Text
                    style={[
                      styles.filtreText,
                      statutFilter === f.key && styles.filtreTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {ordersLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#d4af37" />
              <Text style={styles.loadingText}>
                Chargement des commandes...
              </Text>
            </View>
          ) : (
            <FlatList
              data={orders}
              keyExtractor={(item) => item.id}
              renderItem={renderOrder}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    loadOrders();
                  }}
                  tintColor="#d4af37"
                />
              }
              ListEmptyComponent={
                <Text style={styles.empty}>Aucune commande trouvée.</Text>
              }
            />
          )}
        </>
      )}

      {tab === "stats" && (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadStats();
              }}
              tintColor="#d4af37"
            />
          }
        >
          {statsLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#d4af37" />
              <Text style={styles.loadingText}>
                Chargement des statistiques...
              </Text>
            </View>
          ) : stats ? (
            <>
              <Text style={styles.sectionTitle}>Chiffre d'affaires</Text>
              {renderStatCard(
                "Total encaissé",
                `${stats.chiffreAffaires.toFixed(2)} €`,
                "#d4af37",
              )}
              <Text style={styles.sectionTitle}>Commandes</Text>
              {renderStatCard("Total", stats.totalCommandes)}
              {renderStatCard("Payées", stats.commandesPayees, "#246b45")}
              {renderStatCard("Expédiées", stats.commandesExpediees, "#2a5b8b")}
              {renderStatCard("Livrées", stats.commandesLivrees, "#246b45")}
              {renderStatCard(
                "En attente",
                stats.commandesEnAttente,
                "#8b6b25",
              )}
              {renderStatCard("Annulées", stats.commandesAnnulees, "#8b2525")}
              <Text style={styles.sectionTitle}>Utilisateurs</Text>
              {renderStatCard("Total inscrits", stats.totalUtilisateurs)}
            </>
          ) : (
            <Text style={styles.empty}>Aucune statistique disponible.</Text>
          )}
        </ScrollView>
      )}

      {tab === "promos" && (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadPromos();
              }}
              tintColor="#d4af37"
            />
          }
        >
          <Text style={styles.sectionTitle}>Créer un code promo</Text>
          <View style={styles.formCard}>
            <TextInput
              style={styles.input}
              placeholder="Code (ex: PROMO10)"
              placeholderTextColor="#999"
              value={newPromoCode}
              onChangeText={setNewPromoCode}
              autoCapitalize="characters"
            />
            <TextInput
              style={styles.input}
              placeholder="Réduction en % (1 à 99)"
              placeholderTextColor="#999"
              value={newPromoReduction}
              onChangeText={setNewPromoReduction}
              keyboardType="numeric"
            />
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={createPromo}
            >
              <Text style={styles.primaryButtonText}>Créer le code</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>Codes existants</Text>
          {promosLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#d4af37" />
              <Text style={styles.loadingText}>Chargement...</Text>
            </View>
          ) : promos.length === 0 ? (
            <Text style={styles.empty}>Aucun code promo.</Text>
          ) : (
            promos.map((p) => {
              const estUtilise =
                p.status === "used" || !!p.usedAt || !!p.usedByUid;

              const estReserve =
                p.status === "reserved" ||
                !!p.reservedByUid ||
                !!p.reservedCommandeId ||
                !!p.reservedAttemptId ||
                !!p.reservedPaymentIntentId;

              const estDesactive =
                p.isActive === false || p.status === "disabled";

              const statut = estUtilise
                ? "Utilisé"
                : estReserve
                  ? "Réservé"
                  : estDesactive
                    ? "Désactivé"
                    : "Actif";

              const peutDesactiver =
                !estUtilise && !estReserve && !estDesactive;

              return (
                <View key={p.id} style={styles.promoCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.promoCode}>{p.code}</Text>

                    <Text style={styles.detail}>
                      {p.reduction}% de réduction
                    </Text>

                    <Text style={styles.detail}>Statut : {statut}</Text>
                  </View>

                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {peutDesactiver && (
                      <TouchableOpacity
                        style={[styles.actionButton, styles.blockButton]}
                        onPress={() => disablePromo(p)}
                      >
                        <Text style={styles.actionText}>Désactiver</Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      disabled={estReserve}
                      style={[
                        styles.actionButton,
                        { backgroundColor: "#333" },
                        estReserve && { opacity: 0.4 },
                      ]}
                      onPress={() => deletePromo(p)}
                    >
                      <Text style={styles.actionText}>Supprimer</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {tab === "flash" && (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadFlashCampaigns();
              }}
              tintColor="#d4af37"
            />
          }
        >
          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Stocks flash</Text>
            <Text style={styles.detail}>
              Action temporaire : synchronise les projections publiques à
              partir du stock canonique. Les réservations, commandes et
              paiements ne sont pas modifiés.
            </Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={synchroniserStocksFlash}
              disabled={flashSyncProjectionsEnCours}
            >
              <Text style={styles.primaryButtonText}>
                {flashSyncProjectionsPhase === "requete"
                  ? "Synchronisation..."
                  : flashSyncProjectionsPhase === "confirmation"
                    ? "Confirmation..."
                    : "Synchroniser les stocks flash"}
              </Text>
            </TouchableOpacity>
            {flashSyncProjectionsPhase === "requete" && (
              <ActivityIndicator
                color="#d4af37"
                style={{ marginTop: 12 }}
              />
            )}
            {!!flashSyncProjectionsResultat && (
              <Text style={styles.detail}>{flashSyncProjectionsResultat}</Text>
            )}
          </View>
          {flashCampagnesLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#d4af37" />
              <Text style={styles.loadingText}>Chargement...</Text>
            </View>
          ) : campagnesEnCours.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>Campagnes en cours</Text>
              {campagnesEnCours.map((campagne) => {
                const brouillon =
                  campagne.status === "draft" && campagne.published === false;
                const fermee =
                  campagne.status === "closed" && campagne.published === false;
                const libelle = brouillon
                  ? "Brouillon"
                  : fermee
                    ? "Fermée"
                    : campagne.status || "Inconnu";
                return (
                  <View
                    key={campagne.campaignId || libelle}
                    style={styles.formCard}
                  >
                    <Text style={styles.detail}>Statut : {libelle}</Text>
                    <Text style={styles.detail}>
                      Publication :{" "}
                      {campagne.published === false ? "Non" : "Oui"}
                    </Text>
                    <Text style={styles.detail}>
                      Identifiant : {campagne.campaignId || "—"}
                    </Text>
                    <Text style={styles.detail}>
                      Durée prévue : {campagne.dureeHeures ?? "—"} h
                    </Text>
                    {Array.isArray(campagne.produitsDetail) &&
                      campagne.produitsDetail.map((ligne, index) => (
                        <Text
                          key={`${campagne.campaignId}-${index}`}
                          style={styles.detail}
                        >
                          • {ligne.nom || ligne.productId} {ligne.contenance} :{" "}
                          {ligne.prixNormal}€ → {ligne.prixFlash}€{"\n"}Quota
                          initial : {ligne.quotaInitial ?? "—"}
                          {"\n"}Réservées : {ligne.quantiteReservee ?? 0}
                          {"\n"}Consommées : {ligne.quantiteConsommee ?? 0}
                          {"\n"}Disponibles : {quantiteDisponibleFlash(ligne)}
                        </Text>
                      ))}
                    {brouillon && (
                      <TouchableOpacity
                        style={[styles.primaryButton, { marginTop: 12 }]}
                        onPress={() => publishFlashCampaign(campagne)}
                        disabled={
                          flashPublicationId !== "" || flashFermetureId !== ""
                        }
                      >
                        <Text style={styles.primaryButtonText}>
                          {flashPublicationId === campagne.campaignId
                            ? flashPublicationPhase === "requete"
                              ? "Publication..."
                              : "Confirmation..."
                            : "Publier la campagne"}
                        </Text>
                      </TouchableOpacity>
                    )}
                    {brouillon && (
                      <TouchableOpacity
                        style={[
                          styles.primaryButton,
                          { backgroundColor: "#8b2525", marginTop: 12 },
                        ]}
                        onPress={() => closeFlashCampaign(campagne)}
                        disabled={
                          flashPublicationId !== "" || flashFermetureId !== ""
                        }
                      >
                        <Text style={styles.primaryButtonText}>
                          {flashFermetureId === campagne.campaignId
                            ? flashFermeturePhase === "requete"
                              ? "Fermeture..."
                              : "Confirmation..."
                            : "Fermer le brouillon"}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </>
          ) : (
            <Text style={styles.empty}>Aucune campagne en cours.</Text>
          )}
          <Text style={styles.sectionTitle}>Produits disponibles</Text>
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher un produit (nom ou ID)..."
              placeholderTextColor="#999"
              value={searchCatalogue}
              onChangeText={setSearchCatalogue}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchCatalogue.length > 0 && (
              <TouchableOpacity onPress={() => setSearchCatalogue("")}>
                <Text style={styles.clearSearch}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.formCard}>
            <Text style={styles.detail}>
              Utilise ces IDs pour créer une vente flash :
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginTop: 10 }}
            >
              <View style={{ flexDirection: "row", gap: 8 }}>
                {filteredCatalogue.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={{
                      backgroundColor: "#0c0f2e",
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: "#4b4329",
                      alignItems: "center",
                    }}
                    onPress={() => {
                      setFlashProductId(String(p.id));
                    }}
                  >
                    <Text
                      style={{
                        color: "#d4af37",
                        fontWeight: "bold",
                        fontSize: 12,
                      }}
                    >
                      ID: {p.id}
                    </Text>
                    <Text
                      style={{ color: "#ffffff", fontSize: 10 }}
                      numberOfLines={1}
                    >
                      {p.nom}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          <Text style={styles.sectionTitle}>Créer un brouillon</Text>
          <View style={styles.formCard}>
            <Text style={styles.detail}>
              La campagne reste en brouillon et n'est pas publiée.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="ID produit (ex: 301)"
              placeholderTextColor="#999"
              value={flashProductId}
              onChangeText={setFlashProductId}
              keyboardType="numeric"
            />
            <Text style={styles.detail}>Contenance</Text>
            {contenancesFlash.length === 0 ? (
              <Text style={styles.detail}>
                {produitFlashSelectionne
                  ? "Aucune contenance tarifée pour ce produit."
                  : "Choisissez d'abord un produit."}
              </Text>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {contenancesFlash.map((contenance) => (
                  <TouchableOpacity
                    key={contenance}
                    style={{
                      backgroundColor:
                        flashContenance === contenance ? "#d4af37" : "#0c0f2e",
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: "#d4af37",
                    }}
                    onPress={() => setFlashContenance(contenance)}
                  >
                    <Text
                      style={{
                        color:
                          flashContenance === contenance
                            ? "#0c0f2e"
                            : "#ffffff",
                      }}
                    >
                      {contenance}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <Text style={styles.detail}>
              {prixNormalOfficiel === null
                ? "Prix normal officiel : —"
                : `Prix normal officiel : ${prixNormalOfficiel} €`}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Prix flash (€)"
              placeholderTextColor="#999"
              value={flashPrixFlash}
              onChangeText={setFlashPrixFlash}
              keyboardType="decimal-pad"
            />
            <TextInput
              style={styles.input}
              placeholder="Quota commercial (entier)"
              placeholderTextColor="#999"
              value={flashQuota}
              onChangeText={setFlashQuota}
              keyboardType="number-pad"
            />
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={addFlashProduct}
            >
              <Text style={styles.primaryButtonText}>Ajouter ce produit</Text>
            </TouchableOpacity>

            {flashProduits.length > 0 && (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.detail}>
                  {flashProduits.length} produit(s) ajouté(s) :
                </Text>
                {flashProduits.map((p, i) => (
                  <Text
                    key={`${p.productId}-${p.contenance}-${i}`}
                    style={styles.detail}
                  >
                    • {p.nom} ({p.productId}, {p.contenance}) : {p.prixNormal}€
                    → {p.prixFlash}€, quota {p.quota}
                  </Text>
                ))}
              </View>
            )}

            <TextInput
              style={styles.input}
              placeholder="Durée en heures (1 à 168)"
              placeholderTextColor="#999"
              value={flashDuree}
              onChangeText={setFlashDuree}
              keyboardType="number-pad"
            />
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={createFlashCampaign}
              disabled={flashCreationEnCours}
            >
              <Text style={styles.primaryButtonText}>
                {flashCreationEnCours ? "Création..." : "Créer le brouillon"}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {tab === "historique" && (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadFlashCampaigns();
              }}
              tintColor="#d4af37"
            />
          }
        >
          <Text style={styles.sectionTitle}>Historique des ventes flash</Text>
          <Text style={styles.detail}>
            Les campagnes terminées peuvent être retirées de cette liste. Les
            données de commande, paiement, facture et réservation sont
            conservées.
          </Text>
          {flashCampagnesLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#d4af37" />
              <Text style={styles.loadingText}>Chargement...</Text>
            </View>
          ) : campagnesHistorique.length > 0 ? (
            campagnesHistorique.map((campagne, index) =>
              renduCampagneHistorique(campagne, index),
            )
          ) : (
            <Text style={styles.empty}>Aucune campagne dans l'historique.</Text>
          )}
        </ScrollView>
      )}

      {tab === "produits" && (
        <View style={{ flex: 1 }}>
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher un produit (nom ou ID)..."
              placeholderTextColor="#999"
              value={searchProduitsAdmin}
              onChangeText={setSearchProduitsAdmin}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          {!!produitsAdminErreur && (
            <Text style={styles.error}>{produitsAdminErreur}</Text>
          )}
          {produitsAdminLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#d4af37" />
              <Text style={styles.loadingText}>Chargement...</Text>
            </View>
          ) : (
            <FlatList
              data={produitsAdmin.filter((produit) => {
                const q = searchProduitsAdmin.trim().toLowerCase();
                if (!q) return true;
                return (
                  String(produit.nom || "").toLowerCase().includes(q) ||
                  String(produit.productId || "").toLowerCase().includes(q)
                );
              })}
              keyExtractor={(item) => String(item.productId)}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    loadProduitsAdmin();
                  }}
                  tintColor="#d4af37"
                />
              }
              ListEmptyComponent={
                <Text style={styles.empty}>Aucun produit à afficher.</Text>
              }
              renderItem={({ item }) => {
                const enCours = produitEnCours === item.productId;
                return (
                  <View style={styles.formCard}>
                    <Text style={styles.detail}>
                      {item.nom || "Produit"} · {item.productId}
                    </Text>
                    <Text
                      style={{
                        color: item.disponible ? "#d4af37" : "#ffffff",
                        marginVertical: 6,
                        fontWeight: "700",
                      }}
                    >
                      {item.disponible ? "Disponible" : "Indisponible"}
                    </Text>
                    <TouchableOpacity
                      style={styles.primaryButton}
                      disabled={!!produitEnCours}
                      onPress={() =>
                        changerDisponibiliteProduit(
                          item.productId,
                          item.disponible !== true,
                        )
                      }
                    >
                      <Text style={styles.primaryButtonText}>
                        {enCours
                          ? "Enregistrement..."
                          : item.disponible
                            ? "Rendre indisponible"
                            : "Remettre disponible"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              }}
            />
          )}
        </View>
      )}
      <Modal
        visible={!!clientSelectionne && ecranAuPremierPlan}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setClientSelectionne(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.7)",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <View
            style={{
              backgroundColor: "#191d40",
              borderRadius: 16,
              padding: 18,
              borderWidth: 1,
              borderColor: "#d4af37",
              maxHeight: "88%",
            }}
          >
            <ScrollView>
              <Text style={styles.userName}>
                {clientSelectionne?.displayName || "Client MissOdora"}
              </Text>
              <Text style={styles.email}>
                {clientSelectionne?.email || "E-mail non renseigné"}
              </Text>
              <Text style={styles.detail}>
                Identifiant : {clientSelectionne?.uid}
              </Text>
              <Text style={styles.detail}>
                Création : {formatDate(clientSelectionne?.creationTime)}
              </Text>
              <Text style={styles.detail}>
                Dernière connexion :{" "}
                {formatDate(clientSelectionne?.lastSignInTime)}
              </Text>
              <Text style={styles.detail}>
                Compte : {clientSelectionne?.disabled ? "Bloqué" : "Actif"}
              </Text>
              <Text style={styles.detail}>
                E-mail Firebase :{" "}
                {clientSelectionne?.emailVerified ? "Vérifié" : "Non vérifié"}
              </Text>
              <Text style={styles.detail}>
                E-mail contact :{" "}
                {clientSelectionne?.emailContactVerified
                  ? "Vérifié"
                  : "Non vérifié"}
              </Text>
              {clientSelectionne && !clientSelectionne.isAdmin ? (
                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    clientSelectionne.disabled
                      ? styles.unblockButton
                      : styles.blockButton,
                    { marginTop: 14 },
                  ]}
                  onPress={() => changeUserStatus(clientSelectionne)}
                >
                  <Text style={styles.actionText}>
                    {clientSelectionne.disabled ? "Débloquer" : "Bloquer"}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <Text style={[styles.userName, { marginTop: 18, fontSize: 16 }]}>
                Commandes
              </Text>
              {commandesClientLoading ? (
                <ActivityIndicator color="#d4af37" style={{ marginTop: 16 }} />
              ) : erreurCommandesClient ? (
                <Text style={styles.error}>{erreurCommandesClient}</Text>
              ) : commandesClient.length === 0 ? (
                <Text style={styles.empty}>
                  Ce client n'a aucune commande enregistrée.
                </Text>
              ) : (
                commandesClient.map((commande) => (
                  <TouchableOpacity
                    key={commande.id}
                    style={[styles.orderCard, { marginTop: 10 }]}
                    onPress={() =>
                      navigation.navigate("DetailCommande", {
                        commande: { ...commande, _adminView: true },
                      })
                    }
                  >
                    <Text style={styles.orderId}>
                      #{String(commande.id).slice(-8).toUpperCase()}
                    </Text>
                    <Text style={styles.detail}>
                      {commande.statut} • {formatDate(commande.createdAt)}
                    </Text>
                    <Text style={styles.orderTotal}>
                      {(
                        commande.montantRecalcule ||
                        commande.total ||
                        0
                      ).toFixed(2)}{" "}
                      €
                    </Text>
                  </TouchableOpacity>
                ))
              )}
              {erreurPageCommandes ? (
                <Text style={styles.error}>{erreurPageCommandes}</Text>
              ) : null}
              {curseurCommandesClient ? (
                <TouchableOpacity
                  style={[styles.primaryButton, { marginTop: 12 }]}
                  disabled={chargementPageCommandes}
                  onPress={() =>
                    chargerCommandesClient(
                      clientSelectionne,
                      curseurCommandesClient,
                    )
                  }
                >
                  <Text style={styles.primaryButtonText}>
                    {chargementPageCommandes
                      ? "Chargement..."
                      : "Voir les commandes plus anciennes"}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={{ paddingVertical: 14, alignItems: "center" }}
                onPress={() => setClientSelectionne(null)}
              >
                <Text style={{ color: "#cccccc", fontSize: 14 }}>Fermer</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Modal
        visible={!!orderToChange}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setOrderToChange(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.7)",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: "#191d40",
              borderRadius: 16,
              padding: 20,
              borderWidth: 1,
              borderColor: "#d4af37",
            }}
          >
            <Text
              style={{
                color: "#d4af37",
                fontSize: 18,
                fontWeight: "bold",
                textAlign: "center",
                marginBottom: 10,
              }}
            >
              Changer le statut
            </Text>
            {orderToChange && (
              <Text
                style={{
                  color: "#ffffff",
                  textAlign: "center",
                  marginBottom: 20,
                }}
              >
                Commande #{orderToChange.id.slice(-8).toUpperCase()}
                {"\n"}
                Statut actuel : {orderToChange.statut}
              </Text>
            )}
            {changingStatus ? (
              <ActivityIndicator size="large" color="#d4af37" />
            ) : (
              <>
                {STATUTS_DISPONIBLES.map((s) => (
                  <TouchableOpacity
                    key={s.key}
                    style={{
                      backgroundColor:
                        s.key === "annulée" ? "#8b2525" : "#2a5b8b",
                      paddingVertical: 14,
                      borderRadius: 10,
                      alignItems: "center",
                      marginBottom: 10,
                    }}
                    onPress={() => {
                      Alert.alert(
                        "Confirmer",
                        `Passer la commande au statut "${s.label}" ?`,
                        [
                          { text: "Non", style: "cancel" },
                          {
                            text: "Oui",
                            onPress: () => confirmChangeStatus(s),
                          },
                        ],
                      );
                    }}
                  >
                    <Text
                      style={{
                        color: "#ffffff",
                        fontWeight: "bold",
                        fontSize: 16,
                      }}
                    >
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={{ paddingVertical: 12, alignItems: "center" }}
                  onPress={() => setOrderToChange(null)}
                >
                  <Text style={{ color: "#cccccc", fontSize: 14 }}>Fermer</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0c0f2e", padding: 16 },
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginTop: 45,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#d4af37",
    borderRadius: 8,
  },
  backButtonText: { color: "#d4af37", fontSize: 14, fontWeight: "bold" },
  center: {
    flex: 1,
    backgroundColor: "#0c0f2e",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  title: {
    color: "#d4af37",
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
  },
  subtitle: {
    color: "#ffffff",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 10,
    letterSpacing: 2,
  },
  tabsColumn: {
    width: "100%",
    marginBottom: 14,
  },
  tabsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
    width: "100%",
  },
  tabButton: {
    paddingVertical: 10,
    paddingHorizontal: 4, // Réduit de 14 à 4
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#191d40",
    flex: 1, // Permet aux onglets de prendre la même largeur
    marginHorizontal: 3, // Espacement entre les onglets
  },
  tabButtonActive: {
    borderColor: "#d4af37",
    borderWidth: 2,
  },
  tabText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 11,
  },
  tabTextActive: {
    color: "#d4af37",
    fontWeight: "bold",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#d4af37",
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  searchInput: { flex: 1, color: "#ffffff", paddingVertical: 13, fontSize: 14 },
  clearSearch: { color: "#d4af37", fontSize: 20, paddingHorizontal: 8 },
  searchCounter: { color: "#cccccc", fontSize: 12, marginBottom: 12 },
  userCard: {
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  userInfo: { marginBottom: 12 },
  userName: { color: "#ffffff", fontSize: 17, fontWeight: "bold" },
  email: { color: "#d4af37", marginTop: 5 },
  detail: { color: "#cccccc", marginTop: 5, fontSize: 12 },
  adminLabel: { color: "#d4af37", fontWeight: "bold", marginTop: 8 },
  actionButton: { padding: 11, borderRadius: 8, alignItems: "center" },
  blockButton: { backgroundColor: "#8b2525" },
  unblockButton: { backgroundColor: "#246b45" },
  actionText: { color: "#ffffff", fontWeight: "bold" },
  loadingText: { color: "#ffffff", marginTop: 12 },
  error: { color: "#ff7777", textAlign: "center", marginTop: 10 },
  avertissement: {
    color: "#e6c35c",
    textAlign: "center",
    marginTop: 10,
    marginHorizontal: 16,
  },
  empty: { color: "#ffffff", textAlign: "center", marginTop: 30 },
  filtresWrapper: { height: 50, marginBottom: 12 },
  filtresContent: { paddingHorizontal: 2, alignItems: "center" },
  filtreChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: "#191d40",
  },
  filtreChipActive: { borderColor: "#d4af37", backgroundColor: "#2a2550" },
  filtreText: { color: "#cccccc", fontSize: 12 },
  filtreTextActive: { color: "#d4af37", fontWeight: "bold" },
  orderCard: {
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    marginTop: 4,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  orderId: { color: "#ffffff", fontSize: 16, fontWeight: "bold" },
  statutBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statutText: { color: "#fff", fontSize: 11, fontWeight: "bold" },
  orderClient: { color: "#d4af37", fontSize: 14, marginTop: 4 },
  orderTotal: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "bold",
    marginTop: 6,
  },
  changeStatutButton: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "#2a5b8b",
    alignItems: "center",
  },
  changeStatutText: { color: "#ffffff", fontWeight: "bold", fontSize: 13 },
  sectionTitle: {
    color: "#d4af37",
    fontSize: 16,
    fontWeight: "bold",
    marginTop: 18,
    marginBottom: 10,
  },
  statCard: {
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statLabel: { color: "#cccccc", fontSize: 13, flex: 1 },
  statValue: { color: "#ffffff", fontSize: 20, fontWeight: "bold" },
  formCard: {
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  input: {
    backgroundColor: "#0c0f2e",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 8,
    padding: 12,
    color: "#ffffff",
    marginBottom: 10,
    fontSize: 14,
  },
  primaryButton: {
    backgroundColor: "#2a5b8b",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  primaryButtonText: { color: "#ffffff", fontWeight: "bold", fontSize: 14 },
  promoCard: {
    backgroundColor: "#191d40",
    borderWidth: 1,
    borderColor: "#4b4329",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  promoCode: { color: "#d4af37", fontSize: 16, fontWeight: "bold" },
});
