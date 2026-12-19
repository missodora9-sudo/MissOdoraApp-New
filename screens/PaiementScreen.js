import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useCommandes } from "../context/CommandesContext";
import { useAuth } from "../context/AuthContext";
import { auth } from "../src/firebaseConfig";
import { prixParContenance } from "../data/prixParContenance";
import { produitsParMarque } from "../data/produitsData";
import { useNavigation, useRoute } from "@react-navigation/native";
import * as MailComposer from "expo-mail-composer";
import * as FileSystem from "expo-file-system/legacy";
import { CardField, useStripe } from "@stripe/stripe-react-native";
import { API_BASE_URL } from "../src/runtimeConfig";

function lireCorpsJson(texte) {
  try {
    const valeur = JSON.parse(texte);
    return valeur && typeof valeur === "object" ? valeur : null;
  } catch {
    return null;
  }
}

const MESSAGE_PAIEMENT_EN_COURS =
  "Votre paiement est en cours de traitement. Il n'est pas encore confirmé. Ne lancez pas un second paiement.";
const MESSAGE_PAIEMENT_INCERTAIN =
  "Le résultat du paiement est incertain. Ne lancez pas un second paiement.";
const MESSAGE_PAIEMENT_NON_CONFIRME =
  "Le paiement n'est pas confirmé. Vous pouvez réessayer.";

const MESSAGES_STATUT_STRIPE = {
  requires_payment_method:
    "Le moyen de paiement a été refusé ou est incomplet. Vous pouvez réessayer.",
  requires_action:
    "Une vérification supplémentaire est nécessaire. Ne lancez pas un second paiement.",
  requires_confirmation:
    "Le paiement attend encore une confirmation. Ne lancez pas un second paiement.",
  requires_capture:
    "Le paiement n'est pas encore encaissé. Ne lancez pas un second paiement.",
  canceled: "Le paiement a été annulé. Vous pouvez réessayer.",
};

const STATUTS_STRIPE_NORMALISES = {
  succeeded: "succeeded",
  processing: "processing",
  requiresaction: "requires_action",
  requiresconfirmation: "requires_confirmation",
  requirescapture: "requires_capture",
  requirespaymentmethod: "requires_payment_method",
  canceled: "canceled",
  cancelled: "canceled",
  unknown: "unknown",
};

const CODES_PAIEMENT_A_VERIFIER = new Set([
  "TENTATIVE_PAIEMENT_A_VERIFIER",
  "PAIEMENT_DEJA_EN_PREPARATION",
  "PAYMENT_INTENT_NON_REUTILISABLE",
  "PAYMENT_INTENT_MODIFIE",
  "PAYMENT_INTENT_INCOHERENT",
  "PAYMENT_INTENT_TENTATIVE_INCOHERENTE",
  "PAYMENT_INTENT_CREATED_BUT_NOT_SAVED",
  "ANCIEN_PAIEMENT_A_VERIFIER",
  "ANNULATION_PAIEMENT_NON_CONFIRMEE",
  "ANNULATION_PAYMENT_INTENT_NON_CONFIRMEE",
  "PAIEMENT_MODIFIE",
  "PROMO_RESERVATION_NON_CONFIRMEE",
]);

const CODES_REFUS_AVANT_CREATION_STRIPE = new Set([
  "EMAIL_NOT_VERIFIED",
  "CODE_PROMO_INVALIDE",
  "CODE_PROMO_INDISPONIBLE",
  "CODE_PROMO_EXPIRE",
  "REDUCTION_PROMO_INVALIDE",
  "REDUCTION_PROMO_MODIFIEE",
  "CODE_PROMO_DEJA_RESERVE",
  "COMMANDE_ID_REQUIRED",
  "COMMANDE_INTROUVABLE",
  "COMMANDE_NON_AUTORISEE",
  "COMMANDE_NON_PAYABLE",
  "COMMANDE_VIDE",
  "ARTICLE_INVALIDE",
  "QUANTITE_INVALIDE",
  "CONTENANCE_MANQUANTE",
  "PRODUIT_INCONNU",
  "CONTENANCE_NON_TARIFEE",
  "PRIX_INVALIDE",
  "MONTANT_ARTICLE_INVALIDE",
  "MONTANT_COMMANDE_INVALIDE",
  "RESERVATION_FLASH_ABSENTE",
]);
function normaliserStatutStripe(statutBrut) {
  if (typeof statutBrut !== "string" || !statutBrut.trim()) {
    return "unknown";
  }

  const compact = statutBrut
    .trim()
    .toLowerCase()
    .replace(/[_-\s]/g, "");
  return STATUTS_STRIPE_NORMALISES[compact] || "unknown";
}

function statutStripe(paymentIntent) {
  return normaliserStatutStripe(paymentIntent?.status);
}

function classeErreurSdk(error) {
  const code = String(error?.code || "").toLowerCase();
  const stripeCode = String(error?.stripeErrorCode || "").toLowerCase();
  const type = String(error?.type || "").toLowerCase();
  const decline = String(error?.declineCode || "").toLowerCase();

  if (
    type === "card_error" ||
    stripeCode === "card_declined" ||
    stripeCode === "expired_card" ||
    stripeCode === "incorrect_cvc" ||
    stripeCode === "incorrect_number" ||
    stripeCode === "invalid_cvc" ||
    decline
  )
    return "carte";

  if (code === "canceled" || code === "cancelled") return "annulation";

  if (
    code === "failed" ||
    code === "unknown" ||
    code === "timeout" ||
    type === "api_connection_error" ||
    type === "api_error" ||
    type === "stripeconnectionerror"
  )
    return "reseau";

  return "incertain";
}

function decisionStatutStripe({ error, paymentIntent }) {
  const statut = statutStripe(paymentIntent);

  if (statut === "succeeded") {
    return { type: "succes", conserverVerrou: true, message: "" };
  }
  if (statut === "processing") {
    return {
      type: "en_cours",
      conserverVerrou: true,
      message: MESSAGE_PAIEMENT_EN_COURS,
    };
  }
  if (
    statut === "requires_action" ||
    statut === "requires_confirmation" ||
    statut === "requires_capture" ||
    statut === "unknown"
  ) {
    return {
      type: "incertain",
      conserverVerrou: true,
      message: MESSAGES_STATUT_STRIPE[statut] || MESSAGE_PAIEMENT_INCERTAIN,
    };
  }
  if (statut === "canceled") {
    return {
      type: "annule",
      conserverVerrou: false,
      message: MESSAGES_STATUT_STRIPE.canceled,
    };
  }
  if (statut === "requires_payment_method") {
    return {
      type: "carte",
      conserverVerrou: false,
      message: error?.message || MESSAGES_STATUT_STRIPE.requires_payment_method,
    };
  }
  if (!error) {
    return {
      type: "incertain",
      conserverVerrou: true,
      message: MESSAGE_PAIEMENT_INCERTAIN,
    };
  }

  const classe = classeErreurSdk(error);
  if (classe === "carte") {
    return {
      type: "carte",
      conserverVerrou: false,
      message: error.message || MESSAGE_PAIEMENT_NON_CONFIRME,
    };
  }
  if (classe === "annulation") {
    return {
      type: "incertain",
      conserverVerrou: true,
      message: MESSAGE_PAIEMENT_INCERTAIN,
    };
  }

  return {
    type: "incertain",
    conserverVerrou: true,
    message: MESSAGE_PAIEMENT_INCERTAIN,
  };
}
function messageEchecActualisation(code) {
  switch (code) {
    case "CAMPAGNE_NON_PAYABLE":
    case "CAMPAGNE_EXPIREE":
    case "CAMPAGNE_EPUISEE":
      return "Cette vente flash est terminée ou n’est plus en vente. Aucun paiement n’a été lancé.";
    case "CAMPAGNE_INTROUVABLE":
    case "LIGNE_FLASH_ABSENTE":
      return "La campagne de cette vente flash est introuvable. Aucun paiement n’a été lancé.";
    case "COMMANDE_NON_AUTORISEE":
      return "Cette commande ne vous appartient pas. Aucun paiement n’a été lancé.";
    case "COMMANDE_DEJA_PAYEE":
      return "Cette commande est déjà payée. Aucun paiement n’a été lancé.";
    case "PAIEMENT_DEJA_ENGAGE":
      return "Un paiement est déjà engagé pour cette commande. Le prix n’a pas été modifié et aucun paiement n’a été lancé.";
    default:
      return "Le prix de la vente flash n’a pas pu être actualisé. Aucun paiement n’a été lancé.";
  }
}

function identiteArticle(article) {
  const productId = String(article?.productId || article?.id || "")
    .trim()
    .replace(/-\d+ml$/i, "");
  const contenance =
    typeof article?.contenance === "string" ? article.contenance.trim() : "";
  const quantiteBrute = article?.quantite ?? article?.quantity ?? 1;
  const quantite =
    typeof quantiteBrute === "number" ||
    (typeof quantiteBrute === "string" && String(quantiteBrute).trim() !== "")
      ? Number(quantiteBrute)
      : NaN;
  return { productId, contenance, quantite };
}

function commandeADesLignesFlash(articles) {
  return (
    Array.isArray(articles) &&
    articles.some((article) => articleRevendiqueFlash(article))
  );
}

function detailServeurContientFlash(detail) {
  return (
    Array.isArray(detail) &&
    detail.some((ligne) => ligne && ligne.source === "flash")
  );
}

function montantModifieCorrigeableParFlash(articlesLocaux, detailServeur) {
  return (
    commandeADesLignesFlash(articlesLocaux) &&
    detailServeurContientFlash(detailServeur)
  );
}

function lignesConserveesApresActualisation(avant, apres) {
  if (
    !Array.isArray(avant) ||
    !Array.isArray(apres) ||
    avant.length !== apres.length
  ) {
    return false;
  }
  for (let index = 0; index < avant.length; index += 1) {
    const origine = identiteArticle(avant[index]);
    const suivant = identiteArticle(apres[index]);
    if (
      origine.productId !== suivant.productId ||
      origine.contenance !== suivant.contenance ||
      origine.quantite !== suivant.quantite
    ) {
      return false;
    }
    if (!articleRevendiqueFlash(avant[index])) {
      if (articleRevendiqueFlash(apres[index])) return false;
      if (Number(avant[index]?.prix) !== Number(apres[index]?.prix))
        return false;
    }
  }
  return true;
}

function evaluerReponseActualisation(articlesAvant, corps) {
  if (!corps || corps.success !== true || corps.confirmationRequise !== true) {
    return { ok: false, raison: "reponse" };
  }
  if (
    !Array.isArray(corps.articles) ||
    !Number.isSafeInteger(corps.totalCents)
  ) {
    return { ok: false, raison: "montant" };
  }
  if (!lignesConserveesApresActualisation(articlesAvant, corps.articles)) {
    return { ok: false, raison: "lignes" };
  }
  const base = calculerMontantCommeServeur({ articles: corps.articles }, 0);
  if (!base.ok || base.montantCents !== corps.totalCents) {
    return { ok: false, raison: "totalCents" };
  }
  const baseAvant = calculerMontantCommeServeur({ articles: articlesAvant }, 0);
  return {
    ok: true,
    baseChangee: !baseAvant.ok || baseAvant.montantCents !== corps.totalCents,
    totalCents: corps.totalCents,
    articles: corps.articles,
  };
}

const PRODUIT_PAR_ID = new Map(
  Object.values(produitsParMarque)
    .flat()
    .map((produit) => [String(produit.id), produit]),
);

function centimesDepuisPrix(montant) {
  if (typeof montant !== "number" || !Number.isFinite(montant)) return null;
  const produit = montant * 100;
  const centimes = Math.round(produit);
  if (!Number.isSafeInteger(centimes) || Math.abs(produit - centimes) > 1e-6)
    return null;
  return centimes;
}

function articleRevendiqueFlash(article) {
  if (!article || typeof article !== "object" || Array.isArray(article))
    return false;
  if (article.estVenteFlash === true) return true;
  return (
    typeof article.campaignId === "string" && article.campaignId.trim() !== ""
  );
}

function eurosDepuisCentimes(centimes) {
  return (centimes / 100).toFixed(2);
}

function montantRefuse(message) {
  return { ok: false, message };
}

function calculerMontantCommeServeur(commande, reductionPourcent) {
  const articles = Array.isArray(commande?.articles) ? commande.articles : [];
  if (articles.length === 0) {
    return montantRefuse("Cette commande ne contient aucun article.");
  }

  let totalCents = 0;
  const lignes = [];

  for (const article of articles) {
    if (!article || typeof article !== "object" || Array.isArray(article)) {
      return montantRefuse("Un article de la commande est invalide.");
    }

    const productId = String(article.productId || article.id || "")
      .trim()
      .replace(/-\d+ml$/i, "");
    const quantiteBrute = article.quantite ?? article.quantity ?? 1;
    const quantite =
      typeof quantiteBrute === "number" ||
      (typeof quantiteBrute === "string" && quantiteBrute.trim() !== "")
        ? Number(quantiteBrute)
        : NaN;
    if (!Number.isSafeInteger(quantite) || quantite < 1) {
      return montantRefuse("Une quantité de la commande est invalide.");
    }

    const contenance =
      typeof article.contenance === "string" ? article.contenance.trim() : "";
    if (!contenance) {
      return montantRefuse(
        "Une contenance est absente. Le montant ne peut pas être calculé.",
      );
    }
    if (!productId) {
      return montantRefuse("Un article n’a pas d’identifiant produit.");
    }

    const produit = PRODUIT_PAR_ID.get(productId);
    if (!produit) {
      return montantRefuse(
        "Un produit de la commande est inconnu du catalogue.",
      );
    }
    const grille = prixParContenance?.[produit.nom];
    if (!grille || !Object.prototype.hasOwnProperty.call(grille, contenance)) {
      return montantRefuse(
        `La contenance ${contenance} n’est pas tarifée pour ${produit.nom}.`,
      );
    }
    const prixNormal = Number(grille[contenance]);
    if (!Number.isFinite(prixNormal) || prixNormal <= 0) {
      return montantRefuse(`Le prix catalogue de ${produit.nom} est invalide.`);
    }

    let prixUnitaireCents;
    let sousTotalCents;
    let source;

    if (articleRevendiqueFlash(article)) {
      if (
        !Object.prototype.hasOwnProperty.call(article, "prixFlash") ||
        article.prixFlash == null
      ) {
        return montantRefuse(
          "Le prix flash de la campagne est absent. Le paiement est interrompu plutôt que d’utiliser un autre prix.",
        );
      }
      prixUnitaireCents = centimesDepuisPrix(Number(article.prixFlash));
      const prixNormalCents = Math.round(prixNormal * 100);
      if (
        prixUnitaireCents === null ||
        prixUnitaireCents <= 0 ||
        prixUnitaireCents >= prixNormalCents
      ) {
        return montantRefuse(
          "Le prix flash ne correspond pas à un prix de campagne applicable.",
        );
      }
      sousTotalCents = prixUnitaireCents * quantite;
      source = "flash";
    } else {
      prixUnitaireCents = centimesDepuisPrix(prixNormal);
      if (prixUnitaireCents === null) {
        return montantRefuse(
          `Le prix catalogue de ${produit.nom} ne tombe pas sur un nombre entier de centimes.`,
        );
      }
      sousTotalCents = Math.round(prixNormal * quantite * 100);
      source = "normal";
    }

    if (!Number.isSafeInteger(sousTotalCents) || sousTotalCents <= 0) {
      return montantRefuse("Un sous-total de la commande est invalide.");
    }
    totalCents += sousTotalCents;
    if (!Number.isSafeInteger(totalCents)) {
      return montantRefuse("Le total de la commande est invalide.");
    }

    lignes.push({
      nom: produit.nom,
      contenance,
      quantite,
      prixUnitaireCents,
      sousTotalCents,
      source,
    });
  }

  const reduction = Number(reductionPourcent || 0);
  let montantCents = totalCents;
  if (Number.isFinite(reduction) && reduction > 0 && reduction < 100) {
    montantCents = Math.round(totalCents * (1 - reduction / 100));
  }
  if (!Number.isSafeInteger(montantCents) || montantCents <= 0) {
    return montantRefuse("Le montant final est invalide.");
  }

  return {
    ok: true,
    montantCents,
    sousTotalCents: totalCents,
    reduction:
      Number.isFinite(reduction) && reduction > 0 && reduction < 100
        ? reduction
        : 0,
    lignes,
  };
}

export default function PaiementScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { commande } = route.params;
  const [commandeAffichee, setCommandeAffichee] = useState(commande);
  const [messagePrixFlash, setMessagePrixFlash] = useState("");
  const [paiementInterrompu, setPaiementInterrompu] = useState("");
  const { mettreAJourCommande, commandes, getCommandeByGuestOrderId } = useCommandes();

useEffect(() => {
  if (!commandeAffichee?.id) return;
  const migree = commandes.find(
    (c) => c.guestOrderId === commandeAffichee.id && c.id !== commandeAffichee.id
  );
  if (migree) {
    console.log("[PAIEMENT] Commande migrée détectée :", commandeAffichee.id, "→", migree.id);
    setCommandeAffichee(migree);
  }
}, [commandes, commandeAffichee?.id]);
  const { user, isGuest, loading: authLoading, setRedirectToPayment } = useAuth();
  const { confirmPayment } = useStripe();

  // ⭐ REFS pour la navigation fluide entre champs
  const villeRef = useRef();
  const codePostalRef = useRef();
  const codePromoRef = useRef();
  const scrollViewRef = useRef();
  const factureConfirmeeRef = useRef(null);
  // Protection contre les doubles paiements et reprise sécurisée
  const paymentConfirmedRef = useRef(false);
  const paymentProcessingRef = useRef(false);
  const secretReutilisableRef = useRef("");
  const confirmationEnCoursRef = useRef(false);
  const verrouRef = useRef("");
  const commandeIdValidePaiementRef = useRef("");
  const commandeRouteId = commande?.id ? String(commande.id) : "";
  const commandeRouteIdPrecedentRef = useRef(commandeRouteId);

  useEffect(() => {
    if (commandeRouteIdPrecedentRef.current === commandeRouteId) return;
    commandeIdValidePaiementRef.current = "";
    commandeRouteIdPrecedentRef.current = commandeRouteId;
  }, [commandeRouteId]);

  // États INITIAUX vides
  const initialFormState = { adresse: "", ville: "", codePostal: "" };
  const [formData, setFormData] = useState(initialFormState);
  const [loading, setLoading] = useState(false);
  const [cardDetails, setCardDetails] = useState(null);
  const [codePromo, setCodePromo] = useState("");
  const [codePromoAccepte, setCodePromoAccepte] = useState("");
  const [reduction, setReduction] = useState(0);
  const [verifyingPromo, setVerifyingPromo] = useState(false);
  const [cardFieldFocused, setCardFieldFocused] = useState(false);
  const [verrouPaiement, setVerrouPaiement] = useState("");
  const [messageVerification, setMessageVerification] = useState("");

  const montant = calculerMontantCommeServeur(commandeAffichee, reduction);
  const reductionCentimes = montant.ok
    ? montant.sousTotalCents - montant.montantCents
    : 0;

  const definirVerrou = (verrou) => {
    verrouRef.current = verrou;
    setVerrouPaiement(verrou);
    paymentProcessingRef.current = [
      "confirme",
      "en_cours",
      "incertain",
    ].includes(verrou);
  };

  const parametresConfirmation = () => ({
    paymentMethodType: "Card",
    paymentMethodData: {
      billingDetails: {
        name:
          `${user?.prenom || ""} ${user?.nom || ""}`.trim() ||
          "Client MissOdora",
        email: user?.email || "",
        address: {
          line1: formData.adresse,
          postalCode: formData.codePostal,
          city: formData.ville,
          country: "FR",
        },
      },
    },
  });

  const resoudreCommandePayable = async () => {
    const idAffiche = commandeAffichee?.id;
    if (!idAffiche) return null;
    if (!String(idAffiche).startsWith("DUBAI-CMD-")) {
      return commandeAffichee;
    }
    const migree = await getCommandeByGuestOrderId(idAffiche);
    if (!migree?.id || migree.userId !== user?.uid) return null;
    if (String(migree.id).startsWith("DUBAI-CMD-")) return null;
    setCommandeAffichee(migree);
    return migree;
  };

  const enregistrerFacturation = async () => {
    const commandePayable = await resoudreCommandePayable();
    if (!commandePayable?.id || String(commandePayable.id).startsWith("DUBAI-CMD-")) {
      Alert.alert(
        "Erreur",
        "Votre commande est encore en cours de récupération. Aucun paiement n'a été lancé.",
      );
      return null;
    }

    try {
      const commandeEnregistree = await mettreAJourCommande(
        commandePayable.id,
        {
          adresseLivraison: { ...formData },
          clientSnapshot: {
            prenom: user?.prenom || "",
            nom: user?.nom || "",
            email: user?.email || "",
            telephone: user?.telephone || "",
          },
          provenance: "MissOdora",
        },
      );

      if (!commandeEnregistree) {
        Alert.alert(
          "Erreur",
          "Impossible d'enregistrer vos coordonnées de facturation. Aucun paiement n'a été lancé.",
        );
        return false;
      }

      return commandePayable.id;
    } catch (err) {
      console.error("Erreur enregistrement facturation:", err);
      Alert.alert(
        "Erreur",
        "Impossible d'enregistrer vos coordonnées. Aucun paiement n'a été lancé.",
      );
      return null;
    }
  };

  const appliquerDecisionStripe = (decision) => {
    if (decision.type === "succes") {
      secretReutilisableRef.current = "";
      paymentConfirmedRef.current = true;
      definirVerrou("confirme");
      setMessageVerification("");
      resetAllFields();

      Alert.alert(
        "Paiement réussi ✅",
        "Votre commande a été confirmée avec succès !",
        [
          {
            text: "Voir mes commandes",
            onPress: () => navigation.navigate("MesCommandes"),
          },
          {
            text: "Recevoir la facture",
            onPress: async () => {
              await envoyerFactureParMail();
              navigation.navigate("MesCommandes");
            },
          },
        ],
      );
      return;
    }

    if (decision.type === "carte") {
      definirVerrou("reprise");
      setMessageVerification(decision.message);
      Alert.alert("Carte refusée", decision.message);
      return;
    }

    secretReutilisableRef.current = "";

    if (decision.conserverVerrou) {
      definirVerrou(decision.type === "en_cours" ? "en_cours" : "incertain");
      setMessageVerification(decision.message);
      Alert.alert(
        decision.type === "en_cours"
          ? "Paiement en cours"
          : "Paiement non confirmé",
        decision.message,
      );
      return;
    }

    definirVerrou("");
    setMessageVerification("");
    Alert.alert(
      decision.type === "annule" ? "Paiement annulé" : "Erreur de paiement",
      decision.message,
    );
  };
  const confirmerSecretExistant = async () => {
    const secret = secretReutilisableRef.current;

    if (
      !secret ||
      confirmationEnCoursRef.current ||
      paymentConfirmedRef.current
    )
      return;

    commandeIdValidePaiementRef.current = "";
    setLoading(true);

    try {
      const commandeIdPaiement = await enregistrerFacturation();

      if (!commandeIdPaiement) {
        definirVerrou("reprise");
        return;
      }

      confirmationEnCoursRef.current = true;

      const { paymentIntent, error } = await confirmPayment(
        secret,
        parametresConfirmation(),
      );

      const decisionPaiement = decisionStatutStripe({ error, paymentIntent });
      if (!error && decisionPaiement.type === "succes") {
        commandeIdValidePaiementRef.current = String(commandeIdPaiement);
      }
      appliquerDecisionStripe(decisionPaiement);
    } catch (err) {
      console.error("Erreur confirmation paiement existant:", err);
      secretReutilisableRef.current = "";
      definirVerrou("incertain");
      setMessageVerification(MESSAGE_PAIEMENT_INCERTAIN);

      Alert.alert("Paiement non confirmé", MESSAGE_PAIEMENT_INCERTAIN);
    } finally {
      confirmationEnCoursRef.current = false;
      setLoading(false);
    }
  };
  // --- Fonction pour RÉINITIALISER TOUS LES CHAMPS ---
  const resetAllFields = () => {
    console.log("🔄 Réinitialisation de tous les champs du formulaire");

    // Réinitialiser le formulaire d'adresse
    setFormData(initialFormState);

    // Réinitialiser les détails de la carte bancaire
    setCardDetails(null);

    // Réinitialiser le code promo
    setCodePromo("");
    setReduction(0);

    // Réinitialiser le focus
    setCardFieldFocused(false);

    // Scroll vers le haut pour une meilleure expérience
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });

    // Réinitialiser l'état de vérification
    setVerifyingPromo(false);
    setMessagePrixFlash("");
    setPaiementInterrompu("");
  };

  // --- Effets pour pré-remplissage (UNIQUEMENT au chargement) ---
  useEffect(() => {
    if (authLoading) return;

    if (user && !isGuest && user.adresse) {
      setFormData({
        adresse: user.adresse.adresse || "",
        ville: user.adresse.ville || "",
        codePostal: user.adresse.codePostal || "",
      });
    } else {
      setFormData(initialFormState);
    }
  }, [user, isGuest, commande, authLoading]);

  // --- Fonction pour scroller automatiquement vers le champ actif ---
  const handleFieldFocus = (fieldName) => {
    setTimeout(() => {
      let scrollPosition = 0;

      switch (fieldName) {
        case "adresse":
          scrollPosition = 100;
          break;
        case "ville":
          scrollPosition = 150;
          break;
        case "codePostal":
          scrollPosition = 200;
          break;
        case "carte":
          scrollPosition = 350;
          break;
        case "codePromo":
          scrollPosition = 500;
          break;
        default:
          scrollPosition = 0;
      }

      scrollViewRef.current?.scrollTo({ y: scrollPosition, animated: true });
    }, 300);
  };

  useEffect(() => {
    if (cardFieldFocused) {
      handleFieldFocus("carte");
    }
  }, [cardFieldFocused]);

  // --- Vérification code promo ---
  const verifierCodePromo = async () => {
    if (!codePromo.trim()) {
      Alert.alert("Erreur", "Veuillez entrer un code promo");
      return;
    }

    console.log("🔄 Vérification code promo:", codePromo);
    setVerifyingPromo(true);

    try {
      const response = await fetch(`${API_BASE_URL}/verify-promo`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ code: codePromo }),
      });

      if (!response.ok) {
        const responseText = await response.text();
        throw new Error(`Erreur HTTP: ${response.status} - ${responseText}`);
      }

      const result = await response.json();

      if (result.valid) {
        setCodePromoAccepte(codePromo.trim().toUpperCase());
        setReduction(result.reduction);
        Alert.alert("Code promo appliqué ✅", result.message);
      } else {
        setCodePromoAccepte("");
        setReduction(0);
        Alert.alert("Code promo invalide ❌", result.message);
      }
    } catch (error) {
      console.error("Erreur:", error);
      setCodePromoAccepte("");
      setReduction(0);
      Alert.alert(
        "Erreur de Connexion",
        "Impossible de vérifier le code promo. Vérifiez votre connexion internet.",
      );
    } finally {
      setVerifyingPromo(false);
    }
  };

  // --- Envoi de la facture officielle générée par le serveur ---
  const envoyerFactureParMail = async () => {
    try {
      if (!user?.email) {
        throw new Error("Adresse e-mail du client indisponible.");
      }
      const commandeIdFacture = String(
        commandeIdValidePaiementRef.current || "",
      ).trim();
      if (!commandeIdFacture) {
        throw new Error("Identifiant de commande indisponible.");
      }

      const utilisateur = auth.currentUser;
      if (!utilisateur) {
        throw new Error(
          "Vous devez être connecté pour récupérer votre facture.",
        );
      }

      const token = await utilisateur.getIdToken();
      if (!token) {
        throw new Error("Authentification indisponible.");
      }

      const url = `${API_BASE_URL}/factures/${encodeURIComponent(commandeIdFacture)}/telecharger`;
      const nomCommande = commandeIdFacture.replace(/[^a-zA-Z0-9_-]/g, "_");
      const statutsAReessayer = [409, 404, 503];
      const maxTentatives = 10;
      const delaiMs = 3000;
      let factureUri = null;

      for (let tentative = 1; tentative <= maxTentatives; tentative += 1) {
        const destination = `${FileSystem.cacheDirectory}MissOdora-Facture-${nomCommande}-${Date.now()}.pdf`;

        const telechargement = await FileSystem.downloadAsync(
          url,
          destination,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/pdf",
            },
          },
        );

        if (telechargement.status === 200) {
          const informations = await FileSystem.getInfoAsync(
            telechargement.uri,
          );
          if (!informations.exists || informations.size === 0) {
            throw new Error("Le PDF officiel téléchargé est vide.");
          }
          factureUri = telechargement.uri;
          break;
        }

        if (!statutsAReessayer.includes(telechargement.status)) {
          throw new Error(
            `Téléchargement de la facture impossible (${telechargement.status}).`,
          );
        }

        if (tentative < maxTentatives) {
          await new Promise((resolve) => setTimeout(resolve, delaiMs));
        }
      }

      if (!factureUri) {
        throw new Error(
          "Votre paiement a bien été validé. La facture est en cours de génération et sera disponible dans quelques instants. Vous pouvez la retrouver dans « Mes commandes ».",
        );
      }

      await MailComposer.composeAsync({
        recipients: [user.email],
        subject: `Votre facture MissOdora - Commande ${commandeIdFacture}`,
        body: `Bonjour ${user.prenom || ""},\nVotre commande a été confirmée avec succès.\nMerci pour votre achat chez MissOdora.`,
        attachments: [factureUri],
      });
    } catch (err) {
      console.error("[FACTURE OFFICIELLE - EMAIL]", err);
      const factureEnCours =
        err.message ===
        "Votre paiement a bien été validé. La facture est en cours de génération et sera disponible dans quelques instants. Vous pouvez la retrouver dans « Mes commandes ».";
      Alert.alert(
        "Facture indisponible",
        err.message ||
          "Impossible de préparer votre facture. Vous pourrez la récupérer depuis Mes commandes.",
        factureEnCours
          ? [
              {
                text: "Voir mes commandes",
                onPress: () => navigation.navigate("MesCommandes"),
              },
            ]
          : undefined,
      );
    }
  };
  const handleInscription = () => {
    setRedirectToPayment(commande);
    navigation.navigate("Register", {
      commande,
      redirectTo: "Paiement",
    });
  };

  const actualiserPrixFlashOfficiel = async (idToken, options = {}) => {
    const exigerChangementDeBase = options.exigerChangementDeBase === true;
    factureConfirmeeRef.current = null;
    const commandePayable = await resoudreCommandePayable();
    if (!commandePayable?.id || String(commandePayable.id).startsWith("DUBAI-CMD-")) {
      Alert.alert(
        "Prix flash",
        "Votre commande est encore en cours de récupération. Aucun paiement n’a été lancé.",
      );
      setLoading(false);
      return;
    }
    const articlesAvant = Array.isArray(commandeAffichee.articles)
      ? commandeAffichee.articles
      : [];
    try {
      const reponse = await fetch(
        `${API_BASE_URL}/commandes/actualiser-prix-flash`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            commandeId: commandePayable.id,
          }),
        },
      );
      const corps = lireCorpsJson(await reponse.text());
      if (
        !reponse.ok ||
        corps?.success !== true ||
        corps?.confirmationRequise !== true
      ) {
        Alert.alert("Prix flash", messageEchecActualisation(corps?.error));
        setLoading(false);
        return;
      }

      const evaluation = evaluerReponseActualisation(articlesAvant, corps);
      if (!evaluation.ok) {
        Alert.alert(
          "Prix flash",
          evaluation.raison === "lignes"
            ? "La réponse du serveur modifie des quantités ou des articles qui devaient rester inchangés. Aucun paiement n’a été lancé."
            : "Le montant renvoyé par le serveur ne peut pas être affiché. Aucun paiement n’a été lancé.",
        );
        setLoading(false);
        return;
      }

      if (exigerChangementDeBase && !evaluation.baseChangee) {
        setMessagePrixFlash("");
        setPaiementInterrompu(
          "Cet écart de montant ne vient pas d’un prix flash actualisable. Le paiement est interrompu.",
        );
        Alert.alert(
          "Montant",
          "Cet écart de montant ne vient pas d’un prix flash actualisable. Aucun paiement n’a été lancé.",
        );
        setLoading(false);
        return;
      }

      setCommandeAffichee((actuelle) => ({
        ...actuelle,
        id: actuelle.id,
        articles: corps.articles,
        total: corps.total,
      }));
      setPaiementInterrompu("");
      setMessagePrixFlash(
        "Le prix de la vente flash a changé. Vérifiez le nouveau montant, puis appuyez à nouveau sur Payer.",
      );
      Alert.alert(
        "Prix mis à jour",
        "Le prix de la vente flash a changé. Vérifiez le nouveau montant, puis appuyez à nouveau sur Payer.",
      );
    } catch {
      Alert.alert(
        "Erreur réseau",
        "La mise à jour du prix flash a échoué. Vérifiez votre connexion. Aucun paiement n’a été lancé.",
      );
    }
    setLoading(false);
  };

  // --- Paiement Stripe ---
  const handlePaiement = async () => {
    if (isGuest) {
      handleInscription();
      return;
    }

    if (
      (paymentProcessingRef.current && verrouRef.current !== "incertain") ||
      loading
    )
      return;

    if (verrouRef.current === "incertain") {
      const commandePayable = await resoudreCommandePayable();
      const commandeId = commandePayable?.id;
      if (!commandeId || String(commandeId).startsWith("DUBAI-CMD-")) {
        Alert.alert("Paiement à vérifier", MESSAGE_PAIEMENT_INCERTAIN);
        return;
      }

      commandeIdValidePaiementRef.current = "";
      paymentProcessingRef.current = true;
      setLoading(true);

      try {
        const utilisateur = auth.currentUser;
        if (!utilisateur) {
          throw new Error("Authentification indisponible.");
        }

        const idToken = await utilisateur.getIdToken();
        if (!idToken) {
          throw new Error("Authentification indisponible.");
        }

        const response = await fetch(`${API_BASE_URL}/recover-payment-intent`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ commandeId }),
        });

        const data = lireCorpsJson(await response.text());

        if (!response.ok) {
          const message =
            data?.message || data?.error || MESSAGE_PAIEMENT_INCERTAIN;

          setMessageVerification(message);
          Alert.alert(
            data?.manualReview
              ? "Vérification manuelle nécessaire"
              : "Paiement à vérifier",
            message,
          );
          return;
        }

        if (response.ok && data?.alreadyPaid === true) {
          commandeIdValidePaiementRef.current = String(commandeId);
          appliquerDecisionStripe({ type: "succes" });
          return;
        }

        if (data?.status === "processing") {
          definirVerrou("en_cours");
          setMessageVerification(MESSAGE_PAIEMENT_EN_COURS);
          Alert.alert("Paiement en cours", MESSAGE_PAIEMENT_EN_COURS);
          return;
        }

        if (
          data?.status === "recovered" &&
          typeof data?.clientSecret === "string" &&
          data.clientSecret.length > 0
        ) {
          secretReutilisableRef.current = data.clientSecret;
          definirVerrou("reprise");

          const message =
            "Un paiement existant a été retrouvé. Complétez les informations de votre carte puis appuyez sur le bouton pour le confirmer.";
          setMessageVerification(message);
          Alert.alert("Paiement retrouvé", message);
          return;
        }

        setMessageVerification(MESSAGE_PAIEMENT_INCERTAIN);
        Alert.alert("Paiement à vérifier", MESSAGE_PAIEMENT_INCERTAIN);
      } catch (error) {
        console.error("[Paiement] Récupération du paiement impossible:", error);
        setMessageVerification(MESSAGE_PAIEMENT_INCERTAIN);
        Alert.alert("Paiement à vérifier", MESSAGE_PAIEMENT_INCERTAIN);
      } finally {
        setLoading(false);
      }

      return;
    }
    if (verrouRef.current === "reprise") {
      if (!cardDetails?.complete) {
        Alert.alert(
          "Erreur",
          "Veuillez compléter les informations de votre carte.",
        );
        return;
      }

      if (!secretReutilisableRef.current) {
        definirVerrou("incertain");
        setMessageVerification(MESSAGE_PAIEMENT_INCERTAIN);
        Alert.alert("Paiement à vérifier", MESSAGE_PAIEMENT_INCERTAIN);
        return;
      }

      paymentProcessingRef.current = true;
      await confirmerSecretExistant();
      return;
    }

    if (verrouRef.current) {
      Alert.alert(
        "Paiement à vérifier",
        messageVerification || MESSAGE_PAIEMENT_INCERTAIN,
      );
      return;
    }

    if (verifyingPromo) {
      Alert.alert(
        "Code promo",
        "Attendez la fin de la vérification du code promo.",
      );
      return;
    }

    if (!formData.adresse || !formData.ville || !formData.codePostal) {
      Alert.alert("Erreur", "Veuillez compléter votre adresse de livraison.");
      return;
    }

    if (!cardDetails?.complete) {
      Alert.alert(
        "Erreur",
        "Veuillez compléter les informations de votre carte.",
      );
      return;
    }

    if (paiementInterrompu) {
      Alert.alert("Paiement interrompu", paiementInterrompu);
      return;
    }

    if (!montant.ok) {
      Alert.alert(
        "Erreur",
        montant.message ||
          "Le montant de la commande ne peut pas être calculé.",
      );
      return;
    }

    commandeIdValidePaiementRef.current = "";
    paymentProcessingRef.current = true;
    setLoading(true);

    let creationDemarree = false;
    let confirmationDemarree = false;

    try {
      if (!commandeAffichee?.id) {
        Alert.alert("Erreur", "Commande introuvable. Paiement interrompu.");
        return;
      }

      const commandeIdPaiement = await enregistrerFacturation();
      if (!commandeIdPaiement) return;

      const utilisateur = auth.currentUser;
      if (!utilisateur) {
        Alert.alert(
          "Erreur",
          "Vous devez être connecté pour payer. Aucun paiement n'a été lancé.",
        );
        return;
      }

      let idToken = "";
      try {
        idToken = await utilisateur.getIdToken();
      } catch {
        idToken = "";
      }

      if (typeof idToken !== "string" || !idToken.trim()) {
        Alert.alert(
          "Erreur",
          "Authentification indisponible. Aucun paiement n'a été lancé.",
        );
        return;
      }

      const amountInCents = montant.montantCents;
      factureConfirmeeRef.current = montant;

      const codePromoApplique =
        reduction > 0 && codePromoAccepte.trim()
          ? codePromoAccepte.trim().toUpperCase()
          : "";

      creationDemarree = true;

      const response = await fetch(`${API_BASE_URL}/create-payment-intent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          commandeId: commandeIdPaiement,
          expectedAmount: amountInCents,
          ...(codePromoApplique ? { codePromo: codePromoApplique } : {}),
        }),
      });

      const responseText = await response.text();
      const corpsPaiement = lireCorpsJson(responseText);
      const codeErreur = corpsPaiement?.error;

      const dejaPayeeConfirmee =
        (response.status === 200 && corpsPaiement?.alreadyPaid === true) ||
        (response.status === 409 && codeErreur === "COMMANDE_DEJA_PAYEE");

      if (dejaPayeeConfirmee) {
        commandeIdValidePaiementRef.current = String(commandeIdPaiement);
        appliquerDecisionStripe({
          type: "succes",
          conserverVerrou: true,
          message: "",
        });
        return;
      }

      if (!response.ok) {
        if (codeErreur === "PRIX_FLASH_FALSIFIE") {
          definirVerrou("");
          await actualiserPrixFlashOfficiel(idToken, {
            exigerChangementDeBase: false,
          });
          return;
        }

        if (codeErreur === "MONTANT_MODIFIE") {
          definirVerrou("");

          if (
            montantModifieCorrigeableParFlash(
              commandeAffichee.articles,
              corpsPaiement.detail,
            )
          ) {
            await actualiserPrixFlashOfficiel(idToken, {
              exigerChangementDeBase: true,
            });
          } else {
            setMessagePrixFlash("");
            setPaiementInterrompu(
              "Le montant ne correspond plus au serveur, et cette différence ne peut pas être corrigée par l’actualisation du prix flash.",
            );
            Alert.alert(
              "Montant",
              "Le montant ne correspond plus au serveur. Cette différence ne peut pas être corrigée ici. Aucun paiement n’a été lancé.",
            );
          }
          return;
        }

        if (codeErreur === "PAIEMENT_EN_COURS") {
          definirVerrou("en_cours");
          setMessageVerification(MESSAGE_PAIEMENT_EN_COURS);
          Alert.alert("Paiement en cours", MESSAGE_PAIEMENT_EN_COURS);
          return;
        }

        if (CODES_PAIEMENT_A_VERIFIER.has(codeErreur)) {
          definirVerrou("incertain");
          setMessageVerification(MESSAGE_PAIEMENT_INCERTAIN);
          Alert.alert("Paiement à vérifier", MESSAGE_PAIEMENT_INCERTAIN);
          return;
        }

        const refusAvantStripe =
          CODES_REFUS_AVANT_CREATION_STRIPE.has(codeErreur) ||
          response.status === 503;

        if (refusAvantStripe) {
          definirVerrou("");
          setMessageVerification("");
          Alert.alert(
            "Paiement refusé",
            corpsPaiement?.message ||
              "Le serveur a refusé la demande avant la création du paiement Stripe.",
          );
          return;
        }

        definirVerrou("incertain");
        setMessageVerification(MESSAGE_PAIEMENT_INCERTAIN);
        Alert.alert("Paiement à vérifier", MESSAGE_PAIEMENT_INCERTAIN);
        return;
      }

      const clientSecret =
        typeof corpsPaiement?.clientSecret === "string"
          ? corpsPaiement.clientSecret.trim()
          : "";

      const hasAlreadyPaid = Object.prototype.hasOwnProperty.call(
        corpsPaiement || {},
        "alreadyPaid",
      );

      if (clientSecret && !hasAlreadyPaid) {
        secretReutilisableRef.current = clientSecret;
        definirVerrou("reprise");

        const message =
          "Un paiement existant a été retrouvé. Appuyez à nouveau sur Payer pour le confirmer. Aucun nouveau paiement ne sera créé.";
        setMessageVerification(message);
        Alert.alert("Confirmation nécessaire", message);
        return;
      }

      if (!clientSecret || corpsPaiement?.alreadyPaid !== false) {
        definirVerrou("incertain");
        setMessageVerification(MESSAGE_PAIEMENT_INCERTAIN);
        Alert.alert("Paiement à vérifier", MESSAGE_PAIEMENT_INCERTAIN);
        return;
      }

      secretReutilisableRef.current = clientSecret;
      confirmationDemarree = true;

      const { paymentIntent, error } = await confirmPayment(
        clientSecret,
        parametresConfirmation(),
      );

      const decisionPaiement = decisionStatutStripe({ error, paymentIntent });
      if (!error && decisionPaiement.type === "succes") {
        commandeIdValidePaiementRef.current = String(commandeIdPaiement);
      }
      appliquerDecisionStripe(decisionPaiement);
    } catch (err) {
      console.error("Erreur paiement:", err);

      if (creationDemarree || confirmationDemarree) {
        secretReutilisableRef.current = "";
        definirVerrou("incertain");
        setMessageVerification(MESSAGE_PAIEMENT_INCERTAIN);

        Alert.alert("Paiement non confirmé", MESSAGE_PAIEMENT_INCERTAIN);
      } else {
        definirVerrou("");
        Alert.alert(
          "Erreur",
          "Une erreur est survenue avant le lancement du paiement. Veuillez réessayer.",
        );
      }
    } finally {
      setLoading(false);

      if (!verrouRef.current && !paymentConfirmedRef.current) {
        paymentProcessingRef.current = false;
      }
    }
  };
  return (
    <ScrollView
      ref={scrollViewRef}
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="on-drag"
    >
      {navigation.canGoBack() && (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{
            alignSelf: "flex-start",
            paddingVertical: 10,
            marginBottom: 8,
          }}
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Text style={{ color: "#0c0f2e", fontSize: 16, fontWeight: "600" }}>
            {"\u2190 Retour"}
          </Text>
        </TouchableOpacity>
      )}

      <Text style={styles.title}>Paiement Sécurisé</Text>

      {isGuest && (
        <View style={styles.guestWarning}>
          <Text style={styles.guestWarningText}>
            ⚠️ Vous devez créer un compte pour finaliser votre achat
          </Text>
          <TouchableOpacity
            style={styles.inscriptionButton}
            onPress={handleInscription}
          >
            <Text style={styles.inscriptionButtonText}>
              Créer un compte gratuit
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {!isGuest && (
        <>
          <View style={styles.section}>
            <Text style={styles.label}>Adresse de livraison</Text>
            <TextInput
              style={styles.input}
              placeholder="Adresse complète"
              value={formData.adresse}
              onChangeText={(text) =>
                setFormData({ ...formData, adresse: text })
              }
              returnKeyType="next"
              onSubmitEditing={() => villeRef.current?.focus()}
              blurOnSubmit={false}
              onFocus={() => handleFieldFocus("adresse")}
            />
            <TextInput
              ref={villeRef}
              style={styles.input}
              placeholder="Ville"
              value={formData.ville}
              onChangeText={(text) => setFormData({ ...formData, ville: text })}
              returnKeyType="next"
              onSubmitEditing={() => codePostalRef.current?.focus()}
              blurOnSubmit={false}
              onFocus={() => handleFieldFocus("ville")}
            />
            <TextInput
              ref={codePostalRef}
              style={styles.input}
              placeholder="Code postal"
              keyboardType="numeric"
              value={formData.codePostal}
              onChangeText={(text) =>
                setFormData({ ...formData, codePostal: text })
              }
              returnKeyType="next"
              onSubmitEditing={() => setCardFieldFocused(true)}
              onFocus={() => handleFieldFocus("codePostal")}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Carte bancaire</Text>
            <TouchableOpacity
              style={styles.cardFieldContainer}
              activeOpacity={1}
              onPress={() => {
                setCardFieldFocused(true);
                handleFieldFocus("carte");
              }}
            >
              <CardField
                postalCodeEnabled={false}
                placeholder={{ number: "4242 4242 4242 4242" }}
                cardStyle={{
                  backgroundColor: "#FFFFFF",
                  textColor: "#000000",
                  borderWidth: 1,
                  borderColor: cardFieldFocused ? "#4C669F" : "#DDDDDD",
                  borderRadius: 8,
                  fontSize: 16,
                  placeholderColor: "#999999",
                }}
                style={{
                  width: "100%",
                  height: 50,
                  marginVertical: 20,
                }}
                onCardChange={(cardDetails) => {
                  setCardDetails(cardDetails);
                  if (cardDetails.complete !== undefined) {
                    setCardFieldFocused(true);
                  }
                }}
                onFocus={() => {
                  setCardFieldFocused(true);
                  handleFieldFocus("carte");
                }}
                onBlur={() => setCardFieldFocused(false)}
              />
            </TouchableOpacity>
            {cardFieldFocused && (
              <Text style={styles.cardHelpText}>
                💡 Tapez sur le champ pour saisir votre carte
              </Text>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Code promo</Text>
            <TextInput
              ref={codePromoRef}
              style={styles.input}
              placeholder="Entrez votre code promo"
              value={codePromo}
              onChangeText={setCodePromo}
              returnKeyType="done"
              onFocus={() => handleFieldFocus("codePromo")}
            />
            <TouchableOpacity
              style={[
                styles.promoButton,
                reduction > 0 && styles.promoButtonApplied,
                verifyingPromo && styles.buttonDisabled,
              ]}
              onPress={verifierCodePromo}
              disabled={verifyingPromo}
            >
              {verifyingPromo ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.promoButtonText}>
                  {reduction > 0
                    ? `Réduction ${reduction}% appliquée`
                    : "Appliquer le code promo"}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}
      <View style={styles.section}>
        <Text style={styles.label}>Client</Text>
        <Text style={{ fontSize: 16, color: "#0c0f2e", fontWeight: "600" }}>
          {`${user?.prenom || ""} ${user?.nom || ""}`.trim() ||
            "Client MissOdora"}
        </Text>
        {user?.email ? (
          <Text style={{ fontSize: 14, color: "#666", marginTop: 4 }}>
            {user.email}
          </Text>
        ) : null}
      </View>
      <View style={styles.section}>
        <Text style={styles.label}>{"R\u00e9sum\u00e9 de la commande"}</Text>
        {messagePrixFlash ? (
          <Text
            style={{ color: "#b9770e", fontWeight: "bold", marginBottom: 8 }}
          >
            {messagePrixFlash}
          </Text>
        ) : null}
        {messageVerification ? (
          <Text
            style={{ color: "#b9770e", fontWeight: "bold", marginBottom: 8 }}
          >
            {messageVerification}
          </Text>
        ) : null}
        {paiementInterrompu ? (
          <Text style={{ color: "#a04000", fontWeight: "bold" }}>
            {paiementInterrompu}
          </Text>
        ) : montant.ok ? (
          <>
            {montant.lignes.map((ligne, index) => (
              <View key={index} style={styles.summaryRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ fontWeight: "bold" }}>{ligne.nom}</Text>
                  <Text>
                    {ligne.contenance} - Qte : {ligne.quantite}
                  </Text>
                  {ligne.source === "flash" ? (
                    <Text style={{ color: "#b9770e", fontWeight: "bold" }}>
                      Vente flash
                    </Text>
                  ) : null}
                  <Text>
                    {eurosDepuisCentimes(ligne.prixUnitaireCents)} {"\u20AC"} /{" "}
                    {"unit\u00e9"}
                  </Text>
                </View>
                <Text>
                  {eurosDepuisCentimes(ligne.sousTotalCents)} {"\u20AC"}
                </Text>
              </View>
            ))}
            <View style={styles.summaryRow}>
              <Text>Sous-total :</Text>
              <Text>
                {eurosDepuisCentimes(montant.sousTotalCents)} {"\u20AC"}
              </Text>
            </View>
            {reductionCentimes > 0 && (
              <>
                <View style={styles.summaryRow}>
                  <Text style={{ color: "#27ae60", fontWeight: "bold" }}>
                    Code promo : {codePromoAccepte}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={{ color: "#27ae60", fontWeight: "bold" }}>
                    {"R\u00e9duction ("}
                    {montant.reduction}%):
                  </Text>
                  <Text style={{ color: "#27ae60", fontWeight: "bold" }}>
                    -{eurosDepuisCentimes(reductionCentimes)} {"\u20AC"}
                  </Text>
                </View>
              </>
            )}
            <View style={[styles.summaryRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Total :</Text>
              <Text style={styles.totalAmount}>
                {eurosDepuisCentimes(montant.montantCents)} {"\u20AC"}
              </Text>
            </View>
          </>
        ) : (
          <Text>{montant.message}</Text>
        )}
      </View>

      <TouchableOpacity
        style={[
          styles.button,
          (loading ||
            !montant.ok ||
            !!paiementInterrompu ||
            (!!verrouPaiement &&
              verrouPaiement !== "reprise" &&
              verrouPaiement !== "incertain") ||
            (!isGuest &&
              !cardDetails?.complete &&
              verrouPaiement !== "incertain")) &&
            styles.buttonDisabled,
        ]}
        onPress={handlePaiement}
        disabled={
          loading ||
          !montant.ok ||
          !!paiementInterrompu ||
          (!!verrouPaiement &&
            verrouPaiement !== "reprise" &&
            verrouPaiement !== "incertain") ||
          (!isGuest && !cardDetails?.complete && verrouPaiement !== "incertain")
        }
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>
            {isGuest
              ? "Créer un compte pour payer"
              : verrouPaiement === "incertain"
                ? "Vérifier le paiement"
                : verrouPaiement === "reprise"
                  ? "Confirmer le paiement"
                  : montant.ok
                    ? `Payer ${eurosDepuisCentimes(montant.montantCents)} €`
                    : "Paiement indisponible"}
          </Text>
        )}
      </TouchableOpacity>

      {!isGuest && (
        <View style={styles.securityInfo}>
          <Text style={styles.securityText}>
            🔒 Paiement 100% sécurisé par Stripe
          </Text>
          <Text style={styles.securitySubText}>
            Vos données bancaires sont cryptées et ne sont jamais stockées sur
            nos serveurs
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F5F5" },
  scrollContent: { padding: 20, paddingBottom: 100 },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 20,
    textAlign: "center",
    color: "#4C669F",
  },
  guestWarning: {
    backgroundColor: "#FFF3CD",
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: "#FFC107",
  },
  guestWarningText: {
    color: "#856404",
    fontWeight: "500",
    textAlign: "center",
    marginBottom: 10,
  },
  inscriptionButton: {
    backgroundColor: "#4C669F",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  inscriptionButtonText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 16 },
  section: {
    marginBottom: 20,
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 12,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  label: {
    fontWeight: "bold",
    marginBottom: 15,
    fontSize: 18,
    color: "#2C3E50",
  },
  input: {
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 8,
    padding: 15,
    marginBottom: 12,
    fontSize: 16,
    backgroundColor: "#FAFAFA",
  },
  cardFieldContainer: {
    borderWidth: 1,
    borderColor: "#DDDDDD",
    borderRadius: 8,
    backgroundColor: "#FAFAFA",
    paddingHorizontal: 15,
    marginBottom: 12,
  },
  cardHelpText: {
    fontSize: 12,
    color: "#4C669F",
    textAlign: "center",
    marginTop: -10,
    marginBottom: 10,
    fontStyle: "italic",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#ECF0F1",
  },
  totalRow: {
    borderBottomWidth: 0,
    marginTop: 10,
    paddingTop: 15,
    borderTopWidth: 2,
    borderTopColor: "#BDC3C7",
  },
  totalLabel: { fontWeight: "bold", fontSize: 18, color: "#2C3E50" },
  totalAmount: { fontWeight: "bold", fontSize: 20, color: "#27AE60" },
  button: {
    backgroundColor: "#4C669F",
    padding: 18,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 20,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  buttonDisabled: { backgroundColor: "#BDC3C7" },
  buttonText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 18 },
  promoButton: {
    backgroundColor: "#27AE60",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
  },
  promoButtonApplied: { backgroundColor: "#2ECC71" },
  promoButtonText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 16 },
  securityInfo: {
    backgroundColor: "#E7F3FF",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 30,
  },
  securityText: { fontWeight: "bold", color: "#0066CC", marginBottom: 5 },
  securitySubText: { fontSize: 12, color: "#666666", textAlign: "center" },
});
