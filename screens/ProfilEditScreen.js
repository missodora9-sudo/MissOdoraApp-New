import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  Modal,
  FlatList,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as AppleAuthentication from "expo-apple-authentication";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { auth } from "../src/firebaseConfig";
import { useAppTranslation } from "../hooks/useAppTranslation";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";

WebBrowser.maybeCompleteAuthSession();

const { width } = Dimensions.get("window");

const LANGUAGE_OPTIONS = [
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "ar", name: "العربية", flag: "🇸🇦" },
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
  { code: "ru", name: "Русский", flag: "🇷🇺" },
  { code: "it", name: "Italiano", flag: "🇮🇹" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "pt", name: "Português", flag: "🇵🇹" },
  { code: "tr", name: "Türkçe", flag: "🇹🇷" },
  { code: "fa", name: "فارسی", flag: "🇮🇷" },
  { code: "zh", name: "中文", flag: "🇨🇳" },
];

export default function ProfilEditScreen({ navigation, route }) {
  const { t, language, changeLanguage, isRTL } = useAppTranslation();
  const {
    user,
    isGuest,
    updateUserProfile,
    changePassword,
    loading,
    deleteAccount,
    envoyerVerificationEmail,
    confirmerVerificationEmail,
    pendingCommande,
    clearRedirect,
    showLoginVideo,
    refreshUserProfile,
  } = useAuth();

  const GOOGLE_WEB = Constants.expoConfig?.extra?.google?.webClientId;
  const GOOGLE_ANDROID = Constants.expoConfig?.extra?.google?.androidClientId;
  const GOOGLE_IOS = Constants.expoConfig?.extra?.google?.iosClientId;

  const isExpoGo = Constants.appOwnership === "expo";
  const shouldUseProxy = isExpoGo || __DEV__;

  const redirectUri = AuthSession.makeRedirectUri({
    scheme: "missodora",
    useProxy: shouldUseProxy,
  });

  const [googleRequest, googleResponse, promptGoogleAsync] =
    Google.useIdTokenAuthRequest({
      expoClientId: GOOGLE_WEB,
      androidClientId: GOOGLE_ANDROID,
      iosClientId: GOOGLE_IOS,
      redirectUri,
      responseType: "id_token",
      scopes: ["openid", "profile", "email"],
    });

  const scrollViewRef = useRef(null);
  const guideShownRef = useRef(false);
  const sessionUid =
    user &&
    !isGuest &&
    typeof user.uid === "string" &&
    !user.uid.startsWith("guest_")
      ? user.uid
      : null;
  const sessionUidRef = useRef(null);
  sessionUidRef.current = sessionUid;
  const profileFormRef = useRef({
    uid: null,
    initial: null,
    ready: false,
  });
  const [sendingVerification, setSendingVerification] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [checkingEmailVerification, setCheckingEmailVerification] =
    useState(true);
  const [verificationCode, setVerificationCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [confirmingVerification, setConfirmingVerification] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Changement du mot de passe
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(true);

  // Guide le nouveau client après la vidéo de bienvenue
  useEffect(() => {
    if (
      !route?.params?.showVerificationGuide ||
      emailVerified ||
      checkingEmailVerification ||
      showLoginVideo ||
      guideShownRef.current
    ) {
      return;
    }

    const timer = setTimeout(() => {
      if (!showLoginVideo && !guideShownRef.current && navigation.isFocused()) {
        guideShownRef.current = true;

        Alert.alert(
          "Finalisez votre commande MissOdora",
          "Pour continuer votre commande, descendez tout en bas de votre page Profil et appuyez sur « Envoyer le code de vérification avant le paiement ». Vous recevrez un code à 6 chiffres par e-mail. Saisissez-le pour confirmer votre adresse et poursuivre votre paiement.",
          [{ text: "Compris" }],
        );
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [
    route?.params?.showVerificationGuide,
    emailVerified,
    checkingEmailVerification,
    showLoginVideo,
    navigation,
  ]);

  const handleSendVerification = async () => {
    const requestUid = sessionUidRef.current;
    const abandoned = () =>
      sessionUidRef.current !== requestUid ||
      (requestUid != null && auth.currentUser?.uid !== requestUid);

    try {
      setSendingVerification(true);

      const result = await envoyerVerificationEmail();
      if (abandoned()) return;

      if (result.alreadyVerified) {
        setEmailVerified(true);
        setCodeSent(false);

        Alert.alert(
          "Adresse vérifiée",
          "Cette adresse e-mail est déjà vérifiée.",
        );
      } else {
        setCodeSent(true);

        Alert.alert(
          "Code envoyé",
          "Un code de vérification a été envoyé à : " +
            (result.emailSentTo || user.email) +
            ". Consulte ta boîte de réception et tes courriers indésirables.",
        );
      }
    } catch (error) {
      if (abandoned()) return;
      if (__DEV__) console.log("Erreur vérification e-mail :", error);

      Alert.alert(
        "Erreur",
        error.message || "Impossible d'envoyer le code de vérification.",
      );
    } finally {
      if (!abandoned()) {
        setSendingVerification(false);
      }
    }
  };

  // NOUVELLE FONCTION : confirmer le code reçu par e-mail
  const handleConfirmVerification = async () => {
    const requestUid = sessionUidRef.current;
    const abandoned = () =>
      sessionUidRef.current !== requestUid ||
      (requestUid != null && auth.currentUser?.uid !== requestUid);
    const code = verificationCode.trim();

    if (!/^\d{6}$/.test(code)) {
      Alert.alert("Code invalide", "Saisis les 6 chiffres reçus par e-mail.");
      return;
    }

    try {
      setConfirmingVerification(true);

      const result = await confirmerVerificationEmail(code);
      if (abandoned()) return;

      if (result.verified) {
        setEmailVerified(true);
        setCodeSent(false);
        setVerificationCode("");

        if (pendingCommande) {
          Alert.alert(
            "Adresse vérifiée",
            "Ton adresse e-mail de contact est maintenant vérifiée.",
            [
              {
                text: "Continuer vers le paiement",
                onPress: () => {
                  navigation.navigate("Paiement", {
                    commande: pendingCommande,
                  });
                  clearRedirect();
                },
              },
            ],
          );
        } else {
          Alert.alert(
            "Adresse vérifiée",
            "Ton adresse e-mail de contact est maintenant vérifiée.",
          );
        }
      }
    } catch (error) {
      if (abandoned()) return;
      if (__DEV__) console.log("Erreur confirmation e-mail :", error);

      Alert.alert("Erreur", error.message || "Code incorrect ou expiré.");
    } finally {
      if (!abandoned()) {
        setConfirmingVerification(false);
      }
    }
  };

  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [selectedLang, setSelectedLang] = useState(language);
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [adresse, setAdresse] = useState("");
  const [ville, setVille] = useState("");
  const [codePostal, setCodePostal] = useState("");
  const [avatar, setAvatar] = useState(null);
  const [formReady, setFormReady] = useState(false);
  const [formLoadError, setFormLoadError] = useState(null);
  const [formLoadAttempt, setFormLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  // États pour la suppression de compte
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [trackedSessionUid, setTrackedSessionUid] = useState(sessionUid);

  if (trackedSessionUid !== sessionUid) {
    setTrackedSessionUid(sessionUid);
    profileFormRef.current = {
      uid: sessionUid,
      initial: null,
      ready: false,
    };
    setFormReady(false);
    setFormLoadError(null);
    setSaving(false);
    setPrenom("");
    setNom("");
    setEmail("");
    setTelephone("");
    setAdresse("");
    setVille("");
    setCodePostal("");
    setAvatar(null);
    setEmailVerified(false);
    setVerificationCode("");
    setCodeSent(false);
    setSendingVerification(false);
    setConfirmingVerification(false);
    setShowPasswordForm(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setChangingPassword(false);
    setDeletePassword("");
    setShowDeleteModal(false);
    setDeleting(false);
    setCheckingEmailVerification(Boolean(sessionUid));
  }

  useEffect(() => {
    profileFormRef.current = {
      uid: sessionUid,
      initial: null,
      ready: false,
    };
    setFormReady(false);
    setFormLoadError(null);
    setSaving(false);
    setPrenom("");
    setNom("");
    setEmail("");
    setTelephone("");
    setAdresse("");
    setVille("");
    setCodePostal("");
    setAvatar(null);
    setEmailVerified(false);
    setVerificationCode("");
    setCodeSent(false);
    setSendingVerification(false);
    setConfirmingVerification(false);
    setShowPasswordForm(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setChangingPassword(false);
    setDeletePassword("");
    setShowDeleteModal(false);
    setDeleting(false);
    setCheckingEmailVerification(sessionUid ? true : false);
  }, [sessionUid]);

  useEffect(() => {
    let active = true;

    const readVerified = (freshUser) => {
      const contactEmail = String(freshUser?.email || "")
        .trim()
        .toLowerCase();
      const verifiedEmail = String(freshUser?.verifiedContactEmail || "")
        .trim()
        .toLowerCase();
      return (
        freshUser?.emailContactVerified === true &&
        contactEmail !== "" &&
        contactEmail === verifiedEmail
      );
    };

    const readInitial = (freshUser) => ({
      prenom: freshUser.prenom || "",
      nom: freshUser.nom || "",
      email: freshUser.email || "",
      telephone: freshUser.telephone || "",
      adresse: freshUser.adresse?.adresse || "",
      ville: freshUser.adresse?.ville || "",
      codePostal: freshUser.adresse?.codePostal || "",
      avatar: freshUser.avatar || null,
    });

    const stillCurrent = (openedUid) =>
      active &&
      sessionUidRef.current === openedUid &&
      auth.currentUser?.uid === openedUid;

    const loadProfile = async () => {
      if (!sessionUid) {
        if (active) setCheckingEmailVerification(false);
        return;
      }

      const openedUid = sessionUid;

      try {
        setCheckingEmailVerification(true);
        const freshUser = await refreshUserProfile();
        if (!stillCurrent(openedUid)) return;

        const reliable =
          freshUser &&
          typeof freshUser === "object" &&
          freshUser.isGuest !== true &&
          freshUser.uid === openedUid &&
          !String(freshUser.uid).startsWith("guest_");

        if (!reliable) {
          if (
            profileFormRef.current.uid === openedUid &&
            profileFormRef.current.ready
          ) {
            return;
          }
          setFormReady(false);
          setEmailVerified(false);
          setFormLoadError(
            "Le profil reçu ne correspond pas au compte ouvert.",
          );
          return;
        }

        const verified = readVerified(freshUser);
        if (
          profileFormRef.current.uid === openedUid &&
          profileFormRef.current.ready
        ) {
          setEmailVerified(verified);
          return;
        }

        const initial = readInitial(freshUser);
        if (!stillCurrent(openedUid)) return;

        profileFormRef.current = {
          uid: openedUid,
          initial,
          ready: true,
        };
        setPrenom(initial.prenom);
        setNom(initial.nom);
        setEmail(initial.email);
        setTelephone(initial.telephone);
        setAdresse(initial.adresse);
        setVille(initial.ville);
        setCodePostal(initial.codePostal);
        setAvatar(initial.avatar);
        setFormReady(true);
        setFormLoadError(null);
        setEmailVerified(verified);
      } catch (error) {
        if (!stillCurrent(openedUid)) return;
        if (__DEV__) console.log("Erreur actualisation du profil :", error);
        if (
          profileFormRef.current.uid === openedUid &&
          profileFormRef.current.ready
        ) {
          setEmailVerified(false);
          return;
        }
        setFormReady(false);
        setEmailVerified(false);
        setFormLoadError(
          typeof error?.message === "string" && error.message.trim()
            ? error.message
            : "Impossible de charger votre profil.",
        );
      } finally {
        if (stillCurrent(openedUid)) {
          setCheckingEmailVerification(false);
        }
      }
    };

    loadProfile();

    const unsubscribe = navigation.addListener("focus", loadProfile);

    return () => {
      active = false;
      unsubscribe();
    };
  }, [sessionUid, navigation, refreshUserProfile, formLoadAttempt]);

  // Vérification sécurisée du droit administrateur Firebase
  useEffect(() => {
    let active = true;

    const checkAdminAccess = async () => {
      try {
        const currentUser = auth.currentUser;

        if (!currentUser || String(currentUser.uid).startsWith("guest_")) {
          if (active) setIsAdmin(false);
          return;
        }

        const tokenResult = await currentUser.getIdTokenResult(true);

        if (active) {
          setIsAdmin(tokenResult.claims.admin === true);
        }
      } catch (error) {
        if (__DEV__) console.log("Vérification administrateur impossible");
        if (active) setIsAdmin(false);
      } finally {
        if (active) setCheckingAdmin(false);
      }
    };

    checkAdminAccess();

    return () => {
      active = false;
    };
  }, [user?.uid]);

  useEffect(() => {
    setSelectedLang(language);
  }, [language]);

  const pickImage = async () => {
    if (!formReady || saving) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== "granted") {
      Alert.alert(t("permissionDeniedTitle"), t("permissionDeniedMessage"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled) {
      setAvatar(result.assets?.[0]?.uri || null);
    }
  };

  // Changer le mot de passe du compte Firebase
  const handleChangePassword = async () => {
    const requestUid = sessionUidRef.current;
    const abandoned = () =>
      sessionUidRef.current !== requestUid ||
      (requestUid != null && auth.currentUser?.uid !== requestUid);

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      Alert.alert(
        "Champs manquants",
        "Remplis les trois champs du mot de passe.",
      );
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert(
        "Mot de passe trop court",
        "Le nouveau mot de passe doit contenir au moins 6 caractères.",
      );
      return;
    }

    if (newPassword !== confirmNewPassword) {
      Alert.alert(
        "Confirmation incorrecte",
        "Les deux nouveaux mots de passe ne correspondent pas.",
      );
      return;
    }

    if (currentPassword === newPassword) {
      Alert.alert(
        "Mot de passe identique",
        "Choisis un mot de passe différent de l'ancien.",
      );
      return;
    }

    try {
      setChangingPassword(true);

      await changePassword({
        currentPassword,
        newPassword,
      });
      if (abandoned()) return;

      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setShowPasswordForm(false);

      Alert.alert(
        "Mot de passe modifié",
        "Ton nouveau mot de passe a bien été enregistré.",
      );
    } catch (error) {
      if (abandoned()) return;
      if (__DEV__) console.log("Erreur changement mot de passe :", error);

      let message = "Impossible de modifier le mot de passe. Réessaie.";

      switch (error.code || error.message) {
        case "auth/invalid-credential":
        case "auth/wrong-password":
          message = "Le mot de passe actuel est incorrect.";
          break;
        case "auth/weak-password":
        case "WEAK_PASSWORD":
          message = "Le nouveau mot de passe est trop faible.";
          break;
        case "auth/requires-recent-login":
          message = "Reconnecte-toi à ton compte, puis réessaie.";
          break;
        case "GUEST_ACCOUNT":
          message =
            "Cette fonction n'est pas disponible pour les comptes invités.";
          break;
        case "PASSWORD_NOT_AVAILABLE":
          message =
            "Ton compte utilise une connexion Google. Le mot de passe doit être modifié depuis Google.";
          break;
        case "NO_USER_CONNECTED":
          message = "Aucun compte connecté.";
          break;
      }

      Alert.alert("Changement impossible", message);
    } finally {
      if (!abandoned()) {
        setChangingPassword(false);
      }
    }
  };

  const retryProfileLoad = () => {
    if (!sessionUid || saving) return;
    setFormLoadError(null);
    setCheckingEmailVerification(true);
    setFormLoadAttempt((attempt) => attempt + 1);
  };

  const handleSave = async () => {
    if (saving) return;

    if (
      !user ||
      !user.uid ||
      isGuest ||
      String(user.uid).startsWith("guest_")
    ) {
      Alert.alert(t("error"), t("notLoggedIn"));
      return;
    }

    const saveUid = profileFormRef.current.uid;
    const initial = profileFormRef.current.initial;
    if (
      !formReady ||
      !profileFormRef.current.ready ||
      !initial ||
      saveUid !== user.uid ||
      sessionUidRef.current !== saveUid ||
      auth.currentUser?.uid !== saveUid
    ) {
      return;
    }

    const normalizeEmail = (value) =>
      String(value || "")
        .trim()
        .toLowerCase();
    const updates = {};
    if (prenom !== initial.prenom) updates.prenom = prenom;
    if (nom !== initial.nom) updates.nom = nom;
    if (telephone !== initial.telephone) updates.telephone = telephone;
    if ((avatar || null) !== (initial.avatar || null))
      updates.avatar = avatar || null;
    if (normalizeEmail(email) !== normalizeEmail(initial.email)) {
      updates.email = normalizeEmail(email);
    }

    const adressePatch = {};
    if (adresse !== initial.adresse) adressePatch.adresse = adresse;
    if (ville !== initial.ville) adressePatch.ville = ville;
    if (codePostal !== initial.codePostal) adressePatch.codePostal = codePostal;
    if (Object.keys(adressePatch).length > 0) updates.adresse = adressePatch;

    if (Object.keys(updates).length === 0) {
      Alert.alert("Aucune modification", "Les informations sont déjà à jour.");
      return;
    }

    const stillThisAccount = () =>
      sessionUidRef.current === saveUid &&
      auth.currentUser?.uid === saveUid &&
      profileFormRef.current.uid === saveUid;

    setSaving(true);
    try {
      await updateUserProfile(saveUid, updates);
      if (!stillThisAccount()) return;

      const nextInitial = { ...initial };
      if ("prenom" in updates) nextInitial.prenom = updates.prenom;
      if ("nom" in updates) nextInitial.nom = updates.nom;
      if ("telephone" in updates) nextInitial.telephone = updates.telephone;
      if ("avatar" in updates) nextInitial.avatar = updates.avatar;
      if ("email" in updates) nextInitial.email = updates.email;
      if (updates.adresse) {
        if ("adresse" in updates.adresse)
          nextInitial.adresse = updates.adresse.adresse;
        if ("ville" in updates.adresse)
          nextInitial.ville = updates.adresse.ville;
        if ("codePostal" in updates.adresse)
          nextInitial.codePostal = updates.adresse.codePostal;
      }
      profileFormRef.current = {
        uid: saveUid,
        initial: nextInitial,
        ready: true,
      };
      if ("email" in updates && stillThisAccount()) {
        setEmailVerified(false);
      }
      Alert.alert(t("profileUpdatedTitle"), t("profileUpdatedMessage"));
    } catch (err) {
      if (!stillThisAccount()) return;
      if (__DEV__) console.log("Erreur enregistrement profil :", err);
      Alert.alert(t("error"), t("profileUpdateFailed"));
    } finally {
      if (stillThisAccount()) {
        setSaving(false);
      }
    }
  };

  const handleLanguageSelect = useCallback(
    (langCode) => {
      setShowLanguageModal(false);
      setSelectedLang(langCode);
      changeLanguage(langCode);
    },
    [changeLanguage],
  );

  const getCurrentLanguageDisplay = () => {
    const lang = LANGUAGE_OPTIONS.find((l) => l.code === language);
    return lang ? `${lang.flag} ${lang.name}` : "🇫🇷 Français";
  };

  // Fonctions pour la suppression de compte
  const handleDeleteAccount = () => {
    Alert.alert(
      t("deleteAccountTitle") || "Supprimer mon compte",
      t("deleteAccountMessage") ||
        "Cette action est irréversible. Toutes vos données personnelles seront supprimées. Les factures seront conservées 10 ans pour obligations légales. Voulez-vous continuer ?",
      [
        { text: t("cancel") || "Annuler", style: "cancel" },
        {
          text: t("delete") || "Supprimer",
          style: "destructive",
          onPress: () => setShowDeleteModal(true),
        },
      ],
    );
  };

  const executeDeleteAccount = useCallback(
    async (credentials = {}) => {
      const requestUid = auth.currentUser?.uid ?? sessionUidRef.current;
      const switchedAccount = () => {
        const currentAuth = auth.currentUser?.uid ?? null;
        const currentSession = sessionUidRef.current;
        if (requestUid && currentAuth && currentAuth !== requestUid)
          return true;
        if (requestUid && currentSession && currentSession !== requestUid)
          return true;
        return false;
      };

      setDeleting(true);

      try {
        const resultat = await deleteAccount(credentials);
        if (switchedAccount()) return;

        setDeletePassword("");
        setShowDeleteModal(false);

        const messageCle = resultat?.messageCle;
        const finalisationEnCours =
          messageCle === "en_attente" ||
          (resultat?.compteAuth === "supprime" &&
            resultat?.invalidationSessions === "en_attente");
        const suppressionTerminee =
          resultat?.guest === true ||
          messageCle === "terminee" ||
          (resultat?.success === true &&
            resultat?.compteAuth === "supprime" &&
            resultat?.invalidationSessions === "terminee");

        if (messageCle === "identite_recreee") {
          Alert.alert(
            t("error") || "Erreur",
            "Le compte a été recréé. Une intervention est nécessaire avant toute nouvelle suppression.",
          );
          return;
        }
        if (messageCle === "echec_reprise_manuelle") {
          Alert.alert(
            t("error") || "Erreur",
            "La finalisation de la suppression nécessite une intervention. Le compte n'est pas annoncé comme supprimé.",
          );
          return;
        }
        if (messageCle === "en_cours" || messageCle === "indetermine") {
          Alert.alert(
            t("error") || "Erreur",
            "La suppression n'est pas confirmée. Son état reste indéterminé et aucune réussite complète n'est affichée.",
          );
          return;
        }
        if (!finalisationEnCours && !suppressionTerminee) {
          Alert.alert(
            t("error") || "Erreur",
            "Impossible de confirmer la suppression du compte.",
          );
          return;
        }

        Alert.alert(
          t("accountDeletedTitle") || "Compte supprimé",
          finalisationEnCours
            ? "Votre compte a été supprimé. La finalisation des sessions est encore en cours."
            : t("accountDeletedMessage") ||
                "Votre compte a été supprimé avec succès.",
          [
            {
              text: "OK",
              onPress: () => navigation?.navigate?.("Accueil"),
            },
          ],
        );
      } catch (error) {
        if (switchedAccount()) return;
        if (__DEV__) console.log("Erreur suppression compte :", error);

        let message =
          error.message ||
          "Impossible de supprimer le compte. Veuillez réessayer.";

        if (error.code === "SUPPRESSION_REPRISE_MANUELLE") {
          message =
            "La suppression n'a pas abouti. Une reprise manuelle est nécessaire.";
        } else if (error.code === "SUPPRESSION_DEJA_EN_COURS") {
          message =
            "Une suppression de ce compte est déjà en cours. Le compte n'est pas présenté comme supprimé.";
        } else if (error.code === "SUPPRESSION_IDENTITE_RECREEE") {
          message =
            "Le compte a été recréé. La suppression précédente reste en attente de résolution.";
        } else if (error.code === "ACCOUNT_HAS_PENDING_ORDERS") {
          message =
            "Une commande est encore en attente. Veuillez la terminer avant de supprimer votre compte.";
        } else if (error.code === "PAYMENT_IN_PROGRESS") {
          message =
            "Un paiement est encore en cours. Réessayez lorsqu'il sera terminé.";
        } else if (error.code === "ADMIN_ACCOUNT_PROTECTED") {
          message = "Le compte administrateur ne peut pas être supprimé.";
        } else if (error.code === "REAUTH_REQUIRED") {
          message =
            "Pour votre sécurité, veuillez vous reconnecter avant de supprimer votre compte.";
        } else if (error.code === "PAYMENT_VERIFICATION_FAILED") {
          message =
            "Nous ne pouvons pas vérifier l'état d'un de vos paiements. La suppression est bloquée par sécurité. Veuillez contacter MissOdora.";
        }

        Alert.alert(t("error") || "Erreur", message);
      } finally {
        if (!switchedAccount()) {
          setDeleting(false);
        }
      }
    },
    [deleteAccount, navigation, t],
  );

  const confirmDeleteAccount = async () => {
    const providers =
      auth?.currentUser?.providerData?.map((p) => p.providerId) || [];

    const guest = isGuest || String(user?.uid || "").startsWith("guest_");

    if (guest) {
      await executeDeleteAccount({});
      return;
    }

    if (providers.includes("password")) {
      if (!deletePassword.trim()) {
        Alert.alert(
          "Mot de passe requis",
          "Saisissez votre mot de passe pour confirmer.",
        );
        return;
      }

      await executeDeleteAccount({
        password: deletePassword,
      });
      return;
    }

    if (providers.includes("google.com")) {
      if (isExpoGo) {
        try {
          setDeleting(true);

          const result = await promptGoogleAsync({
            useProxy: shouldUseProxy,
          });

          if (result?.type !== "success") {
            setDeleting(false);
          }
        } catch (error) {
          setDeleting(false);
          Alert.alert(
            "Connexion Google",
            error.message || "Impossible de confirmer votre identité Google.",
          );
        }

        return;
      }

      try {
        setDeleting(true);

        const { GoogleSignin } =
          await import("@react-native-google-signin/google-signin");

        GoogleSignin.configure({
          webClientId: GOOGLE_WEB,
        });

        await GoogleSignin.hasPlayServices({
          showPlayServicesUpdateDialog: true,
        });

        const resultGoogle = await GoogleSignin.signIn();
        const idToken = resultGoogle?.data?.idToken;

        if (!idToken) {
          throw new Error("Impossible de récupérer le jeton Google.");
        }

        await executeDeleteAccount({
          googleIdToken: idToken,
        });
      } catch (error) {
        setDeleting(false);
        Alert.alert(
          "Connexion Google",
          error.message || "Impossible de confirmer votre identité Google.",
        );
      }

      return;
    }

    if (providers.includes("apple.com")) {
      try {
        setDeleting(true);

        const available = await AppleAuthentication.isAvailableAsync();
        if (!available) {
          throw new Error("Sign in with Apple non disponible.");
        }

        const appleCredential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        });

        if (!appleCredential.identityToken) {
          throw new Error("Jeton Apple manquant.");
        }

        await executeDeleteAccount({
          appleIdToken: appleCredential.identityToken,
          appleNonce: appleCredential.nonce,
        });
      } catch (error) {
        if (error && error.code === "ERR_REQUEST_CANCELED") {
          setDeleting(false);
          return;
        }
        setDeleting(false);
        Alert.alert(
          "Connexion Apple",
          error.message || "Impossible de confirmer votre identité Apple.",
        );
      }

      return;
    }

    Alert.alert("Erreur", "Méthode de connexion non prise en charge.");
  };

  useEffect(() => {
    if (!isExpoGo || !googleResponse) return;

    if (googleResponse.type !== "success") {
      setDeleting(false);
      return;
    }

    const idToken = googleResponse.params?.id_token;

    if (!idToken) {
      setDeleting(false);
      Alert.alert(
        "Connexion Google",
        "Impossible de récupérer le jeton Google.",
      );
      return;
    }

    executeDeleteAccount({
      googleIdToken: idToken,
    });
  }, [googleResponse, isExpoGo, executeDeleteAccount]);

  const deleteProviders =
    auth?.currentUser?.providerData?.map((provider) => provider.providerId) ||
    [];

  const deleteIsGuest = isGuest || String(user?.uid || "").startsWith("guest_");

  const deleteHasPassword = deleteProviders.includes("password");
  const deleteHasGoogle = deleteProviders.includes("google.com");

  const formFields = [
    {
      label: t("firstName"),
      value: prenom,
      setter: setPrenom,
      placeholder: t("firstNamePlaceholder"),
    },
    {
      label: t("lastName"),
      value: nom,
      setter: setNom,
      placeholder: t("lastNamePlaceholder"),
    },
    {
      label: t("email"),
      value: email,
      setter: setEmail,
      placeholder: t("emailPlaceholder"),
      keyboardType: "email-address",
    },
    {
      label: t("phone"),
      value: telephone,
      setter: setTelephone,
      placeholder: t("phonePlaceholder"),
      keyboardType: "phone-pad",
    },
    {
      label: t("address"),
      value: adresse,
      setter: setAdresse,
      placeholder: t("addressPlaceholder"),
    },
    {
      label: t("city"),
      value: ville,
      setter: setVille,
      placeholder: t("cityPlaceholder"),
    },
    {
      label: t("postalCode"),
      value: codePostal,
      setter: setCodePostal,
      placeholder: t("postalCodePlaceholder"),
      keyboardType: "number-pad",
    },
  ];

  if (loading || !user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B8B" />
      </View>
    );
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#f9f9f9" }}
      edges={["top", "left", "right"]}
    >
      <StatusBar barStyle="dark-content" backgroundColor="#f9f9f9" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.topHeader}>
          <TouchableOpacity
            style={styles.backIconButton}
            onPress={() => {
              if (navigation?.canGoBack?.()) {
                navigation.goBack();
                return;
              }
              navigation?.navigate?.("Accueil");
            }}
            activeOpacity={0.8}
          >
            <Ionicons
              name={isRTL ? "arrow-forward" : "arrow-back"}
              size={22}
              color="#333"
            />
          </TouchableOpacity>
          <Text style={[styles.topHeaderTitle, isRTL && styles.rtlText]}>
            {t("editProfile")}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.container,
            isRTL && styles.rtlContainer,
          ]}
          keyboardShouldPersistTaps="handled"
          ref={scrollViewRef}
        >
          <View style={styles.languageSection}>
            <Text style={styles.sectionTitle}>{t("language")}</Text>

            <TouchableOpacity
              style={styles.languageSelector}
              onPress={() => setShowLanguageModal(true)}
            >
              <Text style={styles.languageText}>
                {getCurrentLanguageDisplay()}
              </Text>
              <Ionicons name="chevron-down" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={pickImage}
            disabled={!formReady || saving}
          >
            {avatar ? (
              <Image source={{ uri: avatar }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>
                  {prenom?.[0]?.toUpperCase() || "U"}
                </Text>
              </View>
            )}
            <Text style={styles.changeAvatarText}>{t("changePhoto")}</Text>
          </TouchableOpacity>

          {!!sessionUid && !formReady && !!formLoadError && (
            <View style={styles.card}>
              <Text style={styles.label}>Profil indisponible</Text>
              <Text style={{ color: "#777", marginBottom: 12 }}>
                {formLoadError}
              </Text>
              <TouchableOpacity
                style={[styles.button, { marginTop: 0 }]}
                onPress={retryProfileLoad}
              >
                <Text style={styles.buttonText}>Réessayer</Text>
              </TouchableOpacity>
            </View>
          )}

          {!!sessionUid && !formReady && !formLoadError && (
            <ActivityIndicator
              size="large"
              color="#FF6B8B"
              style={{ marginVertical: 24 }}
            />
          )}

          {formFields.map((field, index) => (
            <View key={index} style={styles.card}>
              <Text style={[styles.label, isRTL && styles.rtlText]}>
                {field.label}
              </Text>
              <TextInput
                style={[
                  styles.input,
                  isRTL && styles.rtlInput,
                  (!formReady || saving) && { opacity: 0.5 },
                ]}
                value={field.value}
                onChangeText={field.setter}
                placeholder={field.placeholder}
                keyboardType={field.keyboardType || "default"}
                textAlign={isRTL ? "right" : "left"}
                editable={formReady && !saving}
              />
            </View>
          ))}

          {/* Vérification de l'adresse e-mail */}
          {/* Vérification de l'adresse e-mail */}
          {!checkingEmailVerification &&
            !emailVerified &&
            (!sessionUid || formReady) && (
              <View style={styles.card}>
                <Text style={styles.label}>
                  Vérification de votre adresse e-mail
                </Text>

                <Text style={{ color: "#777", marginBottom: 12 }}>
                  Un code à 6 chiffres sera envoyé à votre adresse e-mail de
                  contact.
                </Text>

                {!codeSent ? (
                  <TouchableOpacity
                    style={[styles.button, { marginTop: 0 }]}
                    onPress={handleSendVerification}
                    disabled={sendingVerification}
                  >
                    {sendingVerification ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.buttonText}>
                        Envoyer le code de vérification avant le paiement
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : (
                  <>
                    <TextInput
                      style={styles.input}
                      value={verificationCode}
                      onChangeText={(value) =>
                        setVerificationCode(value.replace(/[^0-9]/g, ""))
                      }
                      placeholder="Code à 6 chiffres"
                      keyboardType="number-pad"
                      maxLength={6}
                    />

                    <TouchableOpacity
                      style={styles.button}
                      onPress={handleConfirmVerification}
                      disabled={confirmingVerification}
                    >
                      {confirmingVerification ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text style={styles.buttonText}>
                          Confirmer mon adresse e-mail
                        </Text>
                      )}
                    </TouchableOpacity>
                  </>
                )}
              </View>
            )}

          {/* Section Sécurité : changement du mot de passe */}
          <View style={styles.card}>
            <Text style={styles.label}>Sécurité</Text>

            {isGuest || String(user?.uid || "").startsWith("guest_") ? (
              <Text style={{ color: "#777" }}>
                Le changement de mot de passe n'est pas disponible pour les
                comptes invités.
              </Text>
            ) : !auth.currentUser?.providerData?.some(
                (provider) => provider.providerId === "password",
              ) ? (
              <Text style={{ color: "#777" }}>
                Votre compte utilise une connexion Google. Gérez votre mot de
                passe depuis votre compte Google.
              </Text>
            ) : (
              <>
                <TouchableOpacity
                  style={[styles.button, { marginTop: 0 }]}
                  onPress={() => setShowPasswordForm(!showPasswordForm)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.buttonText}>
                    {showPasswordForm ? "Annuler" : "Changer mon mot de passe"}
                  </Text>
                </TouchableOpacity>

                {showPasswordForm && (
                  <View style={{ marginTop: 15 }}>
                    <TextInput
                      style={styles.input}
                      value={currentPassword}
                      onChangeText={setCurrentPassword}
                      placeholder="Mot de passe actuel"
                      secureTextEntry
                      autoCapitalize="none"
                    />

                    <TextInput
                      style={styles.input}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder="Nouveau mot de passe"
                      secureTextEntry
                      autoCapitalize="none"
                    />

                    <TextInput
                      style={styles.input}
                      value={confirmNewPassword}
                      onChangeText={setConfirmNewPassword}
                      placeholder="Confirmer le nouveau mot de passe"
                      secureTextEntry
                      autoCapitalize="none"
                    />

                    <TouchableOpacity
                      style={styles.button}
                      onPress={handleChangePassword}
                      disabled={changingPassword}
                    >
                      {changingPassword ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text style={styles.buttonText}>
                          Enregistrer le nouveau mot de passe
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}
          </View>

          <TouchableOpacity
            style={[styles.button, (!formReady || saving) && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={!formReady || saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>{t("saveProfile")}</Text>
            )}
          </TouchableOpacity>

          {/* Accès réservé à l'administrateur */}
          {!checkingAdmin && isAdmin && (
            <TouchableOpacity
              style={styles.adminButton}
              onPress={() => navigation.navigate("Admin")}
              activeOpacity={0.85}
            >
              <Ionicons name="shield-checkmark" size={22} color="#D4AF37" />

              <Text style={styles.adminButtonText}>
                Administration MissOdora
              </Text>

              <Ionicons name="chevron-forward" size={20} color="#D4AF37" />
            </TouchableOpacity>
          )}

          {/* Bouton de suppression de compte */}
          <TouchableOpacity
            style={styles.deleteAccountButton}
            onPress={handleDeleteAccount}
          >
            <Ionicons name="trash-outline" size={18} color="#e74c3c" />
            <Text style={styles.deleteAccountText}>
              {t("deleteAccount") || "Supprimer mon compte"}
            </Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Modal de sélection de langue */}
        <Modal
          visible={showLanguageModal}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowLanguageModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{t("selectLanguage")}</Text>
                <TouchableOpacity onPress={() => setShowLanguageModal(false)}>
                  <Ionicons name="close" size={24} color="#333" />
                </TouchableOpacity>
              </View>

              <FlatList
                data={LANGUAGE_OPTIONS}
                keyExtractor={(item) => item.code}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[
                      styles.langOption,
                      selectedLang === item.code && styles.langOptionSelected,
                    ]}
                    onPress={() => handleLanguageSelect(item.code)}
                  >
                    <Text style={styles.langOptionFlag}>{item.flag}</Text>
                    <Text
                      style={[
                        styles.langOptionText,
                        selectedLang === item.code &&
                          styles.langOptionTextSelected,
                      ]}
                    >
                      {item.name}
                    </Text>
                    {selectedLang === item.code && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color="#FF6B8B"
                      />
                    )}
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={() => <View style={styles.separator} />}
              />
            </View>
          </View>
        </Modal>

        {/* Modal de confirmation de suppression */}
        <Modal
          visible={showDeleteModal}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setShowDeleteModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View
              style={[styles.modalContent, { padding: 24, maxHeight: "auto" }]}
            >
              <Text style={[styles.modalTitle, { marginBottom: 12 }]}>
                {t("deleteAccountConfirmTitle") || "Confirmer la suppression"}
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  color: "#555",
                  marginBottom: 16,
                  lineHeight: 20,
                }}
              >
                {deleteIsGuest
                  ? "Confirmez-vous la suppression de votre session invité ?"
                  : deleteHasPassword
                    ? "Saisissez votre mot de passe pour confirmer définitivement la suppression de votre compte."
                    : deleteHasGoogle
                      ? "Vous devrez confirmer votre identité avec votre compte Google avant la suppression."
                      : "La méthode de connexion ne permet pas de confirmer la suppression de ce compte."}
              </Text>

              {deleteHasPassword && (
                <TextInput
                  style={styles.input}
                  value={deletePassword}
                  onChangeText={setDeletePassword}
                  placeholder={t("password") || "Mot de passe"}
                  secureTextEntry
                  autoCapitalize="none"
                />
              )}
              <View style={{ flexDirection: "row", gap: 12, marginTop: 20 }}>
                <TouchableOpacity
                  style={[
                    styles.button,
                    { flex: 1, backgroundColor: "#ccc", marginTop: 0 },
                  ]}
                  onPress={() => setShowDeleteModal(false)}
                  disabled={deleting}
                >
                  <Text style={[styles.buttonText, { color: "#333" }]}>
                    {t("cancel") || "Annuler"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.button,
                    { flex: 1, backgroundColor: "#e74c3c", marginTop: 0 },
                  ]}
                  onPress={confirmDeleteAccount}
                  disabled={deleting}
                >
                  {deleting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>
                      {t("delete") || "Supprimer"}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: "#f9f9f9",
    paddingBottom: 40,
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 8,
    paddingTop: 4,
    backgroundColor: "#f9f9f9",
  },
  backIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  topHeaderTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
  },
  rtlContainer: {
    direction: "rtl",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  languageSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 10,
    color: "#333",
  },
  languageSelector: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  languageText: {
    fontSize: 16,
    color: "#333",
    fontWeight: "500",
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    marginBottom: 25,
    textAlign: "center",
    color: "#333",
  },
  rtlText: {
    textAlign: "right",
  },
  avatarContainer: {
    alignItems: "center",
    marginBottom: 25,
  },
  avatar: {
    width: width * 0.25,
    height: width * 0.25,
    borderRadius: width * 0.125,
    marginBottom: 10,
    borderWidth: 3,
    borderColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  avatarPlaceholder: {
    width: width * 0.25,
    height: width * 0.25,
    borderRadius: width * 0.125,
    backgroundColor: "#E0E0E0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
    borderWidth: 3,
    borderColor: "#fff",
  },
  avatarText: {
    fontSize: width * 0.12,
    fontWeight: "700",
    color: "#777",
  },
  changeAvatarText: {
    color: "#FF6B8B",
    fontWeight: "600",
    fontSize: 14,
  },
  card: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 15,
    marginBottom: 15,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 5,
    color: "#555",
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    padding: 12,
    borderRadius: 10,
    fontSize: 16,
    color: "#333",
  },
  rtlInput: {
    textAlign: "right",
  },
  button: {
    backgroundColor: "#FF6B8B",
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 18,
  },

  adminButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#101426",
    paddingVertical: 17,
    paddingHorizontal: 18,
    borderRadius: 12,
    marginTop: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#D4AF37",
  },

  adminButtonText: {
    flex: 1,
    marginLeft: 12,
    color: "#D4AF37",
    fontSize: 16,
    fontWeight: "700",
  },

  deleteAccountButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 24,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e74c3c",
    backgroundColor: "#fff5f5",
  },
  deleteAccountText: {
    color: "#e74c3c",
    fontWeight: "600",
    fontSize: 15,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "80%",
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
  },
  langOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    paddingHorizontal: 20,
  },
  langOptionSelected: {
    backgroundColor: "#FFF5F7",
  },
  langOptionFlag: {
    fontSize: 24,
    marginRight: 15,
  },
  langOptionText: {
    fontSize: 16,
    flex: 1,
    color: "#333",
  },
  langOptionTextSelected: {
    color: "#FF6B8B",
    fontWeight: "600",
  },
  separator: {
    height: 1,
    backgroundColor: "#eee",
    marginHorizontal: 20,
  },
});
