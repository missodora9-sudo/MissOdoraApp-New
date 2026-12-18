import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Alert
} from 'react-native';
import { useCommandes } from '../context/CommandesContext';
import { useAuth } from '../context/AuthContext';
import { auth } from '../src/firebaseConfig';
import { prixParContenance } from '../data/prixParContenance';
import { produitsParMarque } from '../data/produitsData';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as MailComposer from 'expo-mail-composer';
import * as FileSystem from 'expo-file-system/legacy';
import { CardField, useStripe } from '@stripe/stripe-react-native';
import { API_BASE_URL } from '../src/runtimeConfig';

function lireCorpsJson(texte) {
  try {
    const valeur = JSON.parse(texte);
    return valeur && typeof valeur === 'object' ? valeur : null;
  } catch {
    return null;
  }
}

function messageEchecActualisation(code) {
  switch (code) {
    case 'CAMPAGNE_NON_PAYABLE':
    case 'CAMPAGNE_EXPIREE':
    case 'CAMPAGNE_EPUISEE':
      return 'Cette vente flash est terminée ou n’est plus en vente. Aucun paiement n’a été lancé.';
    case 'CAMPAGNE_INTROUVABLE':
    case 'LIGNE_FLASH_ABSENTE':
      return 'La campagne de cette vente flash est introuvable. Aucun paiement n’a été lancé.';
    case 'COMMANDE_NON_AUTORISEE':
      return 'Cette commande ne vous appartient pas. Aucun paiement n’a été lancé.';
    case 'COMMANDE_DEJA_PAYEE':
      return 'Cette commande est déjà payée. Aucun paiement n’a été lancé.';
    case 'PAIEMENT_DEJA_ENGAGE':
      return 'Un paiement est déjà engagé pour cette commande. Le prix n’a pas été modifié et aucun paiement n’a été lancé.';
    default:
      return 'Le prix de la vente flash n’a pas pu être actualisé. Aucun paiement n’a été lancé.';
  }
}

function identiteArticle(article) {
  const productId = String(article?.productId || article?.id || '')
    .trim()
    .replace(/-\d+ml$/i, '');
  const contenance = typeof article?.contenance === 'string' ? article.contenance.trim() : '';
  const quantiteBrute = article?.quantite ?? article?.quantity ?? 1;
  const quantite = typeof quantiteBrute === 'number'
    || (typeof quantiteBrute === 'string' && String(quantiteBrute).trim() !== '')
    ? Number(quantiteBrute)
    : NaN;
  return { productId, contenance, quantite };
}

function commandeADesLignesFlash(articles) {
  return Array.isArray(articles) && articles.some((article) => articleRevendiqueFlash(article));
}

function detailServeurContientFlash(detail) {
  return Array.isArray(detail) && detail.some((ligne) => ligne && ligne.source === 'flash');
}

function montantModifieCorrigeableParFlash(articlesLocaux, detailServeur) {
  return commandeADesLignesFlash(articlesLocaux) && detailServeurContientFlash(detailServeur);
}

function lignesConserveesApresActualisation(avant, apres) {
  if (!Array.isArray(avant) || !Array.isArray(apres) || avant.length !== apres.length) {
    return false;
  }
  for (let index = 0; index < avant.length; index += 1) {
    const origine = identiteArticle(avant[index]);
    const suivant = identiteArticle(apres[index]);
    if (
      origine.productId !== suivant.productId
      || origine.contenance !== suivant.contenance
      || origine.quantite !== suivant.quantite
    ) {
      return false;
    }
    if (!articleRevendiqueFlash(avant[index])) {
      if (articleRevendiqueFlash(apres[index])) return false;
      if (Number(avant[index]?.prix) !== Number(apres[index]?.prix)) return false;
    }
  }
  return true;
}

function evaluerReponseActualisation(articlesAvant, corps) {
  if (!corps || corps.success !== true || corps.confirmationRequise !== true) {
    return { ok: false, raison: 'reponse' };
  }
  if (!Array.isArray(corps.articles) || !Number.isSafeInteger(corps.totalCents)) {
    return { ok: false, raison: 'montant' };
  }
  if (!lignesConserveesApresActualisation(articlesAvant, corps.articles)) {
    return { ok: false, raison: 'lignes' };
  }
  const base = calculerMontantCommeServeur({ articles: corps.articles }, 0);
  if (!base.ok || base.montantCents !== corps.totalCents) {
    return { ok: false, raison: 'totalCents' };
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
  Object.values(produitsParMarque).flat().map((produit) => [String(produit.id), produit])
);

function centimesDepuisPrix(montant) {
  if (typeof montant !== 'number' || !Number.isFinite(montant)) return null;
  const produit = montant * 100;
  const centimes = Math.round(produit);
  if (!Number.isSafeInteger(centimes) || Math.abs(produit - centimes) > 1e-6) return null;
  return centimes;
}

function articleRevendiqueFlash(article) {
  if (!article || typeof article !== 'object' || Array.isArray(article)) return false;
  if (article.estVenteFlash === true) return true;
  return typeof article.campaignId === 'string' && article.campaignId.trim() !== '';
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
    return montantRefuse('Cette commande ne contient aucun article.');
  }

  let totalCents = 0;
  const lignes = [];

  for (const article of articles) {
    if (!article || typeof article !== 'object' || Array.isArray(article)) {
      return montantRefuse('Un article de la commande est invalide.');
    }

    const productId = String(article.productId || article.id || '')
      .trim()
      .replace(/-\d+ml$/i, '');
    const quantiteBrute = article.quantite ?? article.quantity ?? 1;
    const quantite =
      typeof quantiteBrute === 'number' ||
      (typeof quantiteBrute === 'string' && quantiteBrute.trim() !== '')
        ? Number(quantiteBrute)
        : NaN;
    if (!Number.isSafeInteger(quantite) || quantite < 1) {
      return montantRefuse('Une quantité de la commande est invalide.');
    }

    const contenance = typeof article.contenance === 'string' ? article.contenance.trim() : '';
    if (!contenance) {
      return montantRefuse('Une contenance est absente. Le montant ne peut pas être calculé.');
    }
    if (!productId) {
      return montantRefuse('Un article n’a pas d’identifiant produit.');
    }

    const produit = PRODUIT_PAR_ID.get(productId);
    if (!produit) {
      return montantRefuse('Un produit de la commande est inconnu du catalogue.');
    }
    const grille = prixParContenance?.[produit.nom];
    if (!grille || !Object.prototype.hasOwnProperty.call(grille, contenance)) {
      return montantRefuse(`La contenance ${contenance} n’est pas tarifée pour ${produit.nom}.`);
    }
    const prixNormal = Number(grille[contenance]);
    if (!Number.isFinite(prixNormal) || prixNormal <= 0) {
      return montantRefuse(`Le prix catalogue de ${produit.nom} est invalide.`);
    }

    let prixUnitaireCents;
    let sousTotalCents;
    let source;

    if (articleRevendiqueFlash(article)) {
      if (!Object.prototype.hasOwnProperty.call(article, 'prixFlash') || article.prixFlash == null) {
        return montantRefuse(
          'Le prix flash de la campagne est absent. Le paiement est interrompu plutôt que d’utiliser un autre prix.'
        );
      }
      prixUnitaireCents = centimesDepuisPrix(Number(article.prixFlash));
      const prixNormalCents = Math.round(prixNormal * 100);
      if (
        prixUnitaireCents === null ||
        prixUnitaireCents <= 0 ||
        prixUnitaireCents >= prixNormalCents
      ) {
        return montantRefuse('Le prix flash ne correspond pas à un prix de campagne applicable.');
      }
      sousTotalCents = prixUnitaireCents * quantite;
      source = 'flash';
    } else {
      prixUnitaireCents = centimesDepuisPrix(prixNormal);
      if (prixUnitaireCents === null) {
        return montantRefuse(`Le prix catalogue de ${produit.nom} ne tombe pas sur un nombre entier de centimes.`);
      }
      sousTotalCents = Math.round(prixNormal * quantite * 100);
      source = 'normal';
    }

    if (!Number.isSafeInteger(sousTotalCents) || sousTotalCents <= 0) {
      return montantRefuse('Un sous-total de la commande est invalide.');
    }
    totalCents += sousTotalCents;
    if (!Number.isSafeInteger(totalCents)) {
      return montantRefuse('Le total de la commande est invalide.');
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
    return montantRefuse('Le montant final est invalide.');
  }

  return {
    ok: true,
    montantCents,
    sousTotalCents: totalCents,
    reduction: Number.isFinite(reduction) && reduction > 0 && reduction < 100 ? reduction : 0,
    lignes,
  };
}

export default function PaiementScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { commande } = route.params;
  const [commandeAffichee, setCommandeAffichee] = useState(commande);
  const [messagePrixFlash, setMessagePrixFlash] = useState('');
  const [paiementInterrompu, setPaiementInterrompu] = useState('');
  const { mettreAJourCommande } = useCommandes();
  const { user, isGuest, loading: authLoading } = useAuth();
  const { confirmPayment } = useStripe();

  // ⭐ REFS pour la navigation fluide entre champs
  const villeRef = useRef();
  const codePostalRef = useRef();
  const codePromoRef = useRef();
  const scrollViewRef = useRef();
  const factureConfirmeeRef = useRef(null);

  // États INITIAUX vides
  const initialFormState = { adresse: '', ville: '', codePostal: '' };
  const [formData, setFormData] = useState(initialFormState);
  const [loading, setLoading] = useState(false);
  const [cardDetails, setCardDetails] = useState(null);
  const [codePromo, setCodePromo] = useState('');
  const [codePromoAccepte, setCodePromoAccepte] = useState('');
  const [reduction, setReduction] = useState(0);
  const [verifyingPromo, setVerifyingPromo] = useState(false);
  const [cardFieldFocused, setCardFieldFocused] = useState(false);

  const montant = calculerMontantCommeServeur(commandeAffichee, reduction);
  const reductionCentimes = montant.ok ? montant.sousTotalCents - montant.montantCents : 0;

  // --- Fonction pour RÉINITIALISER TOUS LES CHAMPS ---
  const resetAllFields = () => {
    console.log('🔄 Réinitialisation de tous les champs du formulaire');
    
    // Réinitialiser le formulaire d'adresse
    setFormData(initialFormState);
    
    // Réinitialiser les détails de la carte bancaire
    setCardDetails(null);
    
    // Réinitialiser le code promo
    setCodePromo('');
    setReduction(0);
    
    // Réinitialiser le focus
    setCardFieldFocused(false);
    
    // Scroll vers le haut pour une meilleure expérience
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    
    // Réinitialiser l'état de vérification
    setVerifyingPromo(false);
    setMessagePrixFlash('');
    setPaiementInterrompu('');
  };

  // --- Effets pour pré-remplissage (UNIQUEMENT au chargement) ---
  useEffect(() => {
    if (authLoading) return;

    if (user && !isGuest && user.adresse) {
      setFormData({
        adresse: user.adresse.adresse || '',
        ville: user.adresse.ville || '',
        codePostal: user.adresse.codePostal || '',
      });
    } else {
      setFormData(initialFormState);
    }
  }, [user, isGuest, commande, authLoading]);

  // --- Fonction pour scroller automatiquement vers le champ actif ---
  const handleFieldFocus = (fieldName) => {
    setTimeout(() => {
      let scrollPosition = 0;
      
      switch(fieldName) {
        case 'adresse':
          scrollPosition = 100;
          break;
        case 'ville':
          scrollPosition = 150;
          break;
        case 'codePostal':
          scrollPosition = 200;
          break;
        case 'carte':
          scrollPosition = 350;
          break;
        case 'codePromo':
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
      handleFieldFocus('carte');
    }
  }, [cardFieldFocused]);

  // --- Vérification code promo ---
  const verifierCodePromo = async () => {
    if (!codePromo.trim()) {
      Alert.alert('Erreur', 'Veuillez entrer un code promo');
      return;
    }
    
    console.log('🔄 Vérification code promo:', codePromo);
    setVerifyingPromo(true);
    
    try {
      const response = await fetch(`${API_BASE_URL}/verify-promo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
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
        Alert.alert('Code promo appliqué ✅', result.message);
      } else {
        setCodePromoAccepte('');
        setReduction(0);
        Alert.alert('Code promo invalide ❌', result.message);
      }
    } catch (error) {
      console.error('Erreur:', error);
      setCodePromoAccepte('');
      setReduction(0);
      Alert.alert(
        'Erreur de Connexion',
        'Impossible de vérifier le code promo. Vérifiez votre connexion internet.'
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
      if (!commande?.id) {
        throw new Error("Identifiant de commande indisponible.");
      }

      const utilisateur = auth.currentUser;
      if (!utilisateur) {
        throw new Error("Vous devez être connecté pour récupérer votre facture.");
      }

      const token = await utilisateur.getIdToken();
      if (!token) {
        throw new Error("Authentification indisponible.");
      }

      const url = `${API_BASE_URL}/factures/${encodeURIComponent(commande.id)}/telecharger`;
      const nomCommande = String(commande.id).replace(/[^a-zA-Z0-9_-]/g, '_');
      const statutsAReessayer = [409, 404, 503];
      const maxTentatives = 5;
      const delaiMs = 2000;
      let factureUri = null;

      for (let tentative = 1; tentative <= maxTentatives; tentative += 1) {
        const destination =
          `${FileSystem.cacheDirectory}MissOdora-Facture-${nomCommande}-${Date.now()}.pdf`;

        const telechargement = await FileSystem.downloadAsync(url, destination, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/pdf',
          },
        });

        if (telechargement.status === 200) {
          const informations = await FileSystem.getInfoAsync(telechargement.uri);
          if (!informations.exists || informations.size === 0) {
            throw new Error("Le PDF officiel téléchargé est vide.");
          }
          factureUri = telechargement.uri;
          break;
        }

        if (!statutsAReessayer.includes(telechargement.status)) {
          throw new Error(`Téléchargement de la facture impossible (${telechargement.status}).`);
        }

        if (tentative < maxTentatives) {
          await new Promise(resolve => setTimeout(resolve, delaiMs));
        }
      }

      if (!factureUri) {
        throw new Error("La facture officielle n'est pas encore disponible. Réessayez depuis Mes commandes.");
      }

      await MailComposer.composeAsync({
        recipients: [user.email],
        subject: `Votre facture MissOdora - Commande ${commande.id}`,
        body: `Bonjour ${user.prenom || ''},\nVotre commande a été confirmée avec succès.\nMerci pour votre achat chez MissOdora.`,
        attachments: [factureUri],
      });
    } catch (err) {
      console.error('[FACTURE OFFICIELLE - EMAIL]', err);
      Alert.alert(
        "Facture indisponible",
        err.message || "Impossible de préparer votre facture. Vous pourrez la récupérer depuis Mes commandes."
      );
    }
  };
  const handleInscription = () => {
    navigation.navigate('Register', { 
      commande, 
      returnTo: 'Paiement'
    });
  };

  const actualiserPrixFlashOfficiel = async (idToken, options = {}) => {
    const exigerChangementDeBase = options.exigerChangementDeBase === true;
    factureConfirmeeRef.current = null;
    const articlesAvant = Array.isArray(commandeAffichee.articles)
      ? commandeAffichee.articles
      : [];
    try {
      const reponse = await fetch(`${API_BASE_URL}/commandes/actualiser-prix-flash`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          commandeId: commandeAffichee.id,
        }),
      });
      const corps = lireCorpsJson(await reponse.text());
      if (!reponse.ok || corps?.success !== true || corps?.confirmationRequise !== true) {
        Alert.alert('Prix flash', messageEchecActualisation(corps?.error));
        setLoading(false);
        return;
      }

      const evaluation = evaluerReponseActualisation(articlesAvant, corps);
      if (!evaluation.ok) {
        Alert.alert(
          'Prix flash',
          evaluation.raison === 'lignes'
            ? 'La réponse du serveur modifie des quantités ou des articles qui devaient rester inchangés. Aucun paiement n’a été lancé.'
            : 'Le montant renvoyé par le serveur ne peut pas être affiché. Aucun paiement n’a été lancé.'
        );
        setLoading(false);
        return;
      }

      if (exigerChangementDeBase && !evaluation.baseChangee) {
        setMessagePrixFlash('');
        setPaiementInterrompu(
          'Cet écart de montant ne vient pas d’un prix flash actualisable. Le paiement est interrompu.'
        );
        Alert.alert(
          'Montant',
          'Cet écart de montant ne vient pas d’un prix flash actualisable. Aucun paiement n’a été lancé.'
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
      setPaiementInterrompu('');
      setMessagePrixFlash(
        'Le prix de la vente flash a changé. Vérifiez le nouveau montant, puis appuyez à nouveau sur Payer.'
      );
      Alert.alert(
        'Prix mis à jour',
        'Le prix de la vente flash a changé. Vérifiez le nouveau montant, puis appuyez à nouveau sur Payer.'
      );
    } catch {
      Alert.alert(
        'Erreur réseau',
        'La mise à jour du prix flash a échoué. Vérifiez votre connexion. Aucun paiement n’a été lancé.'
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

    if (!formData.adresse || !formData.ville || !formData.codePostal) {
      Alert.alert("Erreur", "Veuillez compléter votre adresse de livraison.");
      return;
    }

    if (!cardDetails?.complete) {
      Alert.alert("Erreur", "Veuillez compléter les informations de votre carte.");
      return;
    }

    if (paiementInterrompu) {
      Alert.alert('Paiement interrompu', paiementInterrompu);
      return;
    }

    if (!montant.ok) {
      Alert.alert("Erreur", montant.message || "Le montant de la commande ne peut pas être calculé.");
      return;
    }

    setLoading(true);

    try {
      if (!commandeAffichee?.id) {
        Alert.alert("Erreur", "Commande introuvable. Paiement interrompu.");
        setLoading(false);
        return;
      }

      const donneesFacturation = {
        adresseLivraison: { ...formData },
        clientSnapshot: {
          prenom: user?.prenom || '',
          nom: user?.nom || '',
          email: user?.email || '',
          telephone: user?.telephone || '',
        },
        provenance: 'MissOdora',
      };

      const commandeEnregistree = await mettreAJourCommande(
        commandeAffichee.id,
        donneesFacturation
      );

      if (!commandeEnregistree) {
        Alert.alert(
          "Erreur",
          "Impossible d'enregistrer vos coordonnées de facturation. Aucun paiement n'a été lancé. Veuillez réessayer."
        );
        setLoading(false);
        return;
      }

      const utilisateur = auth.currentUser;
      if (!utilisateur) {
        Alert.alert(
          "Erreur",
          "Vous devez être connecté pour payer. Aucun paiement n'a été lancé."
        );
        setLoading(false);
        return;
      }

      let idToken = '';
      try {
        idToken = await utilisateur.getIdToken();
      } catch {
        idToken = '';
      }
      if (typeof idToken !== 'string' || !idToken.trim()) {
        Alert.alert(
          "Erreur",
          "Authentification indisponible. Aucun paiement n'a été lancé."
        );
        setLoading(false);
        return;
      }

      const amountInCents = montant.montantCents;
      factureConfirmeeRef.current = montant;
      const codePromoApplique =
        reduction > 0 && codePromoAccepte.trim()
          ? codePromoAccepte.trim().toUpperCase()
          : '';

      const response = await fetch(`${API_BASE_URL}/create-payment-intent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          commandeId: commandeAffichee.id,
          expectedAmount: amountInCents,
          ...(codePromoApplique ? { codePromo: codePromoApplique } : {}),
        }),
      });

      const responseText = await response.text();
      const corpsPaiement = lireCorpsJson(responseText);
      if (!response.ok) {
        if (corpsPaiement?.error === 'PRIX_FLASH_FALSIFIE') {
          await actualiserPrixFlashOfficiel(idToken, { exigerChangementDeBase: false });
          return;
        }
        if (corpsPaiement?.error === 'MONTANT_MODIFIE') {
          if (montantModifieCorrigeableParFlash(commandeAffichee.articles, corpsPaiement.detail)) {
            await actualiserPrixFlashOfficiel(idToken, { exigerChangementDeBase: true });
          } else {
            setMessagePrixFlash('');
            setPaiementInterrompu(
              'Le montant ne correspond plus au serveur, et cette différence ne peut pas être corrigée par l’actualisation du prix flash.'
            );
            Alert.alert(
              'Montant',
              'Le montant ne correspond plus au serveur. Cette différence ne peut pas être corrigée ici. Aucun paiement n’a été lancé.'
            );
            setLoading(false);
          }
          return;
        }
        Alert.alert(
          "Erreur",
          "Le serveur a refusé la création du paiement. Aucun paiement Stripe n'a été lancé."
        );
        setLoading(false);
        return;
      }

      const clientSecret = corpsPaiement?.clientSecret;
      if (typeof clientSecret !== 'string' || !clientSecret.trim()) {
        Alert.alert(
          "Erreur",
          "Le serveur n'a pas fourni de paiement. Aucun paiement Stripe n'a été lancé."
        );
        setLoading(false);
        return;
      }

      const { paymentIntent, error } = await confirmPayment(clientSecret, {
        paymentMethodType: 'Card',
        paymentMethodData: {
          billingDetails: {
            name: `${user.prenom || ''} ${user.nom || ''}`.trim() || 'Client MissOdora',
            email: user.email || '',
            address: { 
              line1: formData.adresse, 
              postalCode: formData.codePostal, 
              city: formData.ville, 
              country: 'FR' 
            },
          },
        },
      });

      if (error) {
        Alert.alert("Erreur de paiement", error.message || "Une erreur est survenue.");
      } else if (paymentIntent) {
        resetAllFields();
        
        Alert.alert(
          "Paiement réussi ✅",
          "Votre commande a été confirmée avec succès !",
          [
            { 
              text: "Voir mes commandes", 
              onPress: () => navigation.navigate('MesCommandes') 
            },
            { 
              text: "Recevoir la facture", 
              onPress: async () => { 
                await envoyerFactureParMail(); 
                navigation.navigate('MesCommandes'); 
              } 
            }
          ]
        );
      }
    } catch (err) {
      console.error('Erreur paiement:', err);
      Alert.alert("Erreur", "Une erreur est survenue lors du paiement. Veuillez réessayer.");
    }

    setLoading(false);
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
        <TouchableOpacity onPress={() => navigation.goBack()}
          style={{ alignSelf: 'flex-start', paddingVertical: 10, marginBottom: 8 }}
          accessibilityRole="button" accessibilityLabel="Retour">
          <Text style={{ color: '#0c0f2e', fontSize: 16, fontWeight: '600' }}>{"\u2190 Retour"}</Text>
        </TouchableOpacity>
      )}

      <Text style={styles.title}>Paiement Sécurisé</Text>

      {isGuest && (
        <View style={styles.guestWarning}>
          <Text style={styles.guestWarningText}>
            ⚠️ Vous devez créer un compte pour finaliser votre achat
          </Text>
          <TouchableOpacity style={styles.inscriptionButton} onPress={handleInscription}>
            <Text style={styles.inscriptionButtonText}>Créer un compte gratuit</Text>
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
              onChangeText={text => setFormData({ ...formData, adresse: text })}
              returnKeyType="next"
              onSubmitEditing={() => villeRef.current?.focus()}
              blurOnSubmit={false}
              onFocus={() => handleFieldFocus('adresse')}
            />
            <TextInput 
              ref={villeRef}
              style={styles.input} 
              placeholder="Ville" 
              value={formData.ville} 
              onChangeText={text => setFormData({ ...formData, ville: text })}
              returnKeyType="next"
              onSubmitEditing={() => codePostalRef.current?.focus()}
              blurOnSubmit={false}
              onFocus={() => handleFieldFocus('ville')}
            />
            <TextInput 
              ref={codePostalRef}
              style={styles.input} 
              placeholder="Code postal" 
              keyboardType="numeric" 
              value={formData.codePostal} 
              onChangeText={text => setFormData({ ...formData, codePostal: text })}
              returnKeyType="next"
              onSubmitEditing={() => setCardFieldFocused(true)}
              onFocus={() => handleFieldFocus('codePostal')}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Carte bancaire</Text>
            <TouchableOpacity 
              style={styles.cardFieldContainer}
              activeOpacity={1}
              onPress={() => {
                setCardFieldFocused(true);
                handleFieldFocus('carte');
              }}
            >
              <CardField
                postalCodeEnabled={false}
                placeholder={{ number: '4242 4242 4242 4242' }}
                cardStyle={{ 
                  backgroundColor: '#FFFFFF', 
                  textColor: '#000000', 
                  borderWidth: 1, 
                  borderColor: cardFieldFocused ? '#4C669F' : '#DDDDDD',
                  borderRadius: 8, 
                  fontSize: 16, 
                  placeholderColor: '#999999' 
                }}
                style={{ 
                  width: '100%', 
                  height: 50, 
                  marginVertical: 20 
                }}
                onCardChange={(cardDetails) => {
                  setCardDetails(cardDetails);
                  if (cardDetails.complete !== undefined) {
                    setCardFieldFocused(true);
                  }
                }}
                onFocus={() => {
                  setCardFieldFocused(true);
                  handleFieldFocus('carte');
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
              onFocus={() => handleFieldFocus('codePromo')}
            />
            <TouchableOpacity 
              style={[styles.promoButton, reduction > 0 && styles.promoButtonApplied, verifyingPromo && styles.buttonDisabled]} 
              onPress={verifierCodePromo} 
              disabled={verifyingPromo}
            >
              {verifyingPromo ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.promoButtonText}>
                  {reduction > 0 ? `Réduction ${reduction}% appliquée` : 'Appliquer le code promo'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}

            <View style={styles.section}>
        <Text style={styles.label}>{"R\u00e9sum\u00e9 de la commande"}</Text>
        {messagePrixFlash ? (
          <Text style={{ color: '#b9770e', fontWeight: 'bold', marginBottom: 8 }}>
            {messagePrixFlash}
          </Text>
        ) : null}
        {paiementInterrompu ? (
          <Text style={{ color: '#a04000', fontWeight: 'bold' }}>{paiementInterrompu}</Text>
        ) : montant.ok ? (
          <>
            {montant.lignes.map((ligne, index) => (
              <View key={index} style={styles.summaryRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ fontWeight: 'bold' }}>{ligne.nom}</Text>
                  <Text>{ligne.contenance} - Qte : {ligne.quantite}</Text>
                  {ligne.source === 'flash' ? (
                    <Text style={{ color: '#b9770e', fontWeight: 'bold' }}>Vente flash</Text>
                  ) : null}
                  <Text>{eurosDepuisCentimes(ligne.prixUnitaireCents)} {"\u20AC"} / {"unit\u00e9"}</Text>
                </View>
                <Text>{eurosDepuisCentimes(ligne.sousTotalCents)} {"\u20AC"}</Text>
              </View>
            ))}
            <View style={styles.summaryRow}>
              <Text>Sous-total :</Text>
              <Text>{eurosDepuisCentimes(montant.sousTotalCents)} {"\u20AC"}</Text>
            </View>
            {reductionCentimes > 0 && (
              <>
                <View style={styles.summaryRow}>
                  <Text style={{ color: '#27ae60', fontWeight: 'bold' }}>
                    Code promo : {codePromoAccepte}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={{ color: '#27ae60', fontWeight: 'bold' }}>
                    {"R\u00e9duction ("}{montant.reduction}%):
                  </Text>
                  <Text style={{ color: '#27ae60', fontWeight: 'bold' }}>
                    -{eurosDepuisCentimes(reductionCentimes)} {"\u20AC"}
                  </Text>
                </View>
              </>
            )}
            <View style={[styles.summaryRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Total :</Text>
              <Text style={styles.totalAmount}>{eurosDepuisCentimes(montant.montantCents)} {"\u20AC"}</Text>
            </View>
          </>
        ) : (
          <Text>{montant.message}</Text>
        )}
      </View>


      <TouchableOpacity 
        style={[styles.button, (loading || !montant.ok || !!paiementInterrompu) && styles.buttonDisabled]} 
        onPress={handlePaiement} 
        disabled={loading || !montant.ok || !!paiementInterrompu || (!isGuest && !cardDetails?.complete)}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>
            {isGuest
              ? 'Créer un compte pour payer'
              : montant.ok
                ? `Payer ${eurosDepuisCentimes(montant.montantCents)} €`
                : 'Paiement indisponible'}
          </Text>
        )}
      </TouchableOpacity>

      {!isGuest && (
        <View style={styles.securityInfo}>
          <Text style={styles.securityText}>🔒 Paiement 100% sécurisé par Stripe</Text>
          <Text style={styles.securitySubText}>
            Vos données bancaires sont cryptées et ne sont jamais stockées sur nos serveurs
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  scrollContent: { padding: 20, paddingBottom: 100 },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 20, textAlign: 'center', color: '#4C669F' },
  guestWarning: { backgroundColor: '#FFF3CD', padding: 15, borderRadius: 8, marginBottom: 20, borderLeftWidth: 4, borderLeftColor: '#FFC107' },
  guestWarningText: { color: '#856404', fontWeight: '500', textAlign: 'center', marginBottom: 10 },
  inscriptionButton: { backgroundColor: '#4C669F', padding: 12, borderRadius: 8, alignItems: 'center' },
  inscriptionButtonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 16 },
  section: { marginBottom: 20, backgroundColor: '#FFFFFF', padding: 20, borderRadius: 12, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 3 },
  label: { fontWeight: 'bold', marginBottom: 15, fontSize: 18, color: '#2C3E50' },
  input: { borderWidth: 1, borderColor: '#DDDDDD', borderRadius: 8, padding: 15, marginBottom: 12, fontSize: 16, backgroundColor: '#FAFAFA' },
  cardFieldContainer: {
    borderWidth: 1,
    borderColor: '#DDDDDD',
    borderRadius: 8,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 15,
    marginBottom: 12,
  },
  cardHelpText: {
    fontSize: 12,
    color: '#4C669F',
    textAlign: 'center',
    marginTop: -10,
    marginBottom: 10,
    fontStyle: 'italic'
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#ECF0F1' },
  totalRow: { borderBottomWidth: 0, marginTop: 10, paddingTop: 15, borderTopWidth: 2, borderTopColor: '#BDC3C7' },
  totalLabel: { fontWeight: 'bold', fontSize: 18, color: '#2C3E50' },
  totalAmount: { fontWeight: 'bold', fontSize: 20, color: '#27AE60' },
  button: { backgroundColor: '#4C669F', padding: 18, borderRadius: 12, alignItems: 'center', marginBottom: 20, shadowColor: '#000000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 6 },
  buttonDisabled: { backgroundColor: '#BDC3C7' },
  buttonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 18 },
  promoButton: { backgroundColor: '#27AE60', padding: 15, borderRadius: 8, alignItems: 'center' },
  promoButtonApplied: { backgroundColor: '#2ECC71' },
  promoButtonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 16 },
  securityInfo: { backgroundColor: '#E7F3FF', padding: 15, borderRadius: 8, alignItems: 'center', marginBottom: 30 },
  securityText: { fontWeight: 'bold', color: '#0066CC', marginBottom: 5 },
  securitySubText: { fontSize: 12, color: '#666666', textAlign: 'center' }
});