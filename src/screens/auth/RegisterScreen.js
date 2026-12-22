import React, { useState, useRef } from "react";
import {
  View,
  Text,
  Alert,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ImageBackground,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Dimensions,
  Image,
  Linking,
} from "react-native";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";
import * as AppleAuthentication from "expo-apple-authentication";
import { SafeAreaView, SafeAreaProvider } from "react-native-safe-area-context";
import BrandButton from "../../ui/BrandButton";
import { brandConfig } from "../../ui/theme";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../../context/AuthContext";
import { useCommandes } from "../../../context/CommandesContext";
import { LinearGradient } from "expo-linear-gradient";
import { useAppTranslation } from "../../../hooks/useAppTranslation";

const { width, height } = Dimensions.get("window");
const SCALE = Math.min(width / 390, height / 844);

const getImage = (nomFichier) => {
  return `https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/${nomFichier}.png`;
};

export default function RegisterScreen({ navigation, route }) {
  const { t } = useAppTranslation();
  const {
    register,
    loginWithGoogleIdToken,
    loginWithAppleIdToken,
    enterAppAsGuest,
    redirectAfterLogin,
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

  WebBrowser.maybeCompleteAuthSession();

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    expoClientId: GOOGLE_WEB,
    androidClientId: GOOGLE_ANDROID,
    iosClientId: GOOGLE_IOS,
    redirectUri,
    responseType: "id_token",
    scopes: ["openid", "profile", "email"],
  });

  const { rechargerCommandes } = useCommandes();
  const commande = route.params?.commande;
  const redirectTo = route.params?.redirectTo;

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    prenom: "",
    nom: "",
    email: "",
    telephone: "",
    adresse: "",
    ville: "",
    codePostal: "",
    password: "",
    passwordConfirm: "",
  });

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const successAnim = useRef(new Animated.Value(0)).current;

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const nomRef = useRef();
  const emailRef = useRef();
  const telephoneRef = useRef();
  const villeRef = useRef();
  const codePostalRef = useRef();
  const passwordConfirmRef = useRef();

  const missodoraImages = {
    bg1: "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-burj-khalifa.png",
    bg2: "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-oud-royal.png",
    bg3: "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-gold-elixir.png",
    logo: "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/MissOdoraLogo.png",
    defaultBg:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-skyline.png",
  };

  const currentBackground =
    missodoraImages[`bg${step}`] || missodoraImages.defaultBg;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const registerButtonLabel =
    redirectTo === "Paiement" || redirectAfterLogin === "Paiement"
      ? t("createAccountToPay")
      : t("createAccount");

  const phoneMask = (text) => {
    const nums = text.replace(/\D/g, "");
    let out = "";
    for (let i = 0; i < nums.length && i < 10; i += 2) {
      if (i > 0) out += " ";
      out += nums.substring(i, i + 2);
    }
    return out;
  };

  const validateStep = () => {
    const e = {};

    if (step === 1) {
      if (!form.prenom.trim()) e.prenom = t("firstNameRequired");
      if (!form.nom.trim()) e.nom = t("lastNameRequired");
      if (!form.telephone.trim()) e.telephone = t("phoneRequired");
      if (!/^\d{2} \d{2} \d{2} \d{2} \d{2}$/.test(form.telephone)) {
        e.telephone = t("phoneInvalid");
      }
      if (
        !form.email.trim() ||
        !/^[\w.-]+@[\w.-]+\.[A-Za-z]{2,6}$/.test(form.email)
      ) {
        e.email = t("emailInvalid");
      }
    }

    if (step === 2) {
      if (!form.adresse.trim()) e.adresse = t("addressRequired");
      if (!form.ville.trim()) e.ville = t("cityRequired");
      if (!form.codePostal.trim()) e.codePostal = t("postalCodeRequired");
      else if (!/^\d{5}$/.test(form.codePostal))
        e.codePostal = t("postalCodeInvalid");
    }

    if (step === 3) {
      if (form.password.length < 8) e.password = t("passwordMinLength");
      if (form.password !== form.passwordConfirm)
        e.passwordConfirm = t("passwordsNotMatch");
      if (!acceptTerms)
        e.terms =
          t("mustAcceptTerms") ||
          "Vous devez accepter les conditions pour continuer.";
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const nextStep = () => {
    if (validateStep()) {
      Animated.timing(slideAnim, {
        toValue: -width,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        setStep(step + 1);
        slideAnim.setValue(width);
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }).start();
      });
    }
  };

  const handleGoogleContinue = async () => {
    try {
      if (isExpoGo) {
        const res = await promptAsync({ useProxy: shouldUseProxy });

        if (res?.type === "success" && res?.params?.id_token) {
          await loginWithGoogleIdToken(res.params.id_token);
          // App.js gère la vérification et la destination.
        } else if (res?.type !== "dismiss" && res?.type !== "cancel") {
          alert(t("loginError"));
        }

        return;
      }

      const { GoogleSignin } =
        await import("@react-native-google-signin/google-signin");

      GoogleSignin.configure({ webClientId: GOOGLE_WEB });

      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });

      const resultGoogle = await GoogleSignin.signIn();
      const idToken = resultGoogle?.data?.idToken;

      if (!idToken) {
        throw new Error(t("loginError"));
      }

      await loginWithGoogleIdToken(idToken);

      // App.js gère la vérification et la destination.
    } catch (e) {
      alert(e.message || t("loginError"));
    }
  };

  const handleAppleContinue = async () => {
    try {
      if (Platform.OS !== "ios") {
        alert("Sign in with Apple est disponible uniquement sur iOS.");
        return;
      }
      const available = await AppleAuthentication.isAvailableAsync();
      if (!available) {
        alert("Sign in with Apple n'est pas disponible sur cet appareil.");
        return;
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
      await loginWithAppleIdToken(appleCredential.identityToken, appleCredential.nonce);
    } catch (e) {
      if (e && e.code === "ERR_REQUEST_CANCELED") return;
      alert(e.message || "Erreur de connexion Apple.");
    }
  };
  const prevStep = () => {
    Animated.timing(slideAnim, {
      toValue: width,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      setStep(step - 1);
      slideAnim.setValue(-width);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    });
  };

  const handleGuestContinue = async () => {
    Alert.alert(
      "Vous êtes déjà connecté !",
      "Vous utilisez actuellement MissOdora en mode invité. Vous pouvez continuer à profiter de l’application sans créer de compte.",
      [
        {
          text: "Compris",
          style: "default",
        },
      ],
    );
  };

  const handleRegister = async () => {
    // Vérification des conditions
    if (!acceptTerms) {
      Alert.alert(
        t("termsRequiredTitle") || "Conditions requises",
        t("mustAcceptTerms") ||
          "Vous devez accepter les conditions pour continuer.",
        [{ text: "OK" }],
      );
      return;
    }

    if (!validateStep()) return;

    setLoading(true);

    try {
      const result = await register(
        form.email.trim(),
        form.password,
        form.prenom.trim(),
        form.nom,
        form.telephone.trim(),
        {
          adresse: form.adresse.trim(),
          ville: form.ville.trim(),
          codePostal: form.codePostal.trim(),
        },
      );

      // Rechargement des commandes après création du compte
      if (result?.user?.uid) {
        await rechargerCommandes();
      }

      // Animation de confirmation, sans navigation manuelle
      Animated.sequence([
        Animated.spring(successAnim, {
          toValue: 1,
          friction: 8,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.delay(1500),
        Animated.timing(successAnim, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]).start();

      // App.js prend automatiquement le relais :
      // vérification e-mail, puis reprise du paiement si nécessaire.
    } catch (err) {
      if (err?.code === "auth/email-already-in-use") {
        setErrors({ global: t("emailAlreadyInUse") });
      } else if (err?.message) {
        setErrors({ global: err.message });
      } else {
        setErrors({ global: t("registrationError") });
      }
    } finally {
      setLoading(false);
    }
  };

  const renderStepIndicator = () => (
    <View style={styles.stepIndicatorContainer}>
      {[1, 2, 3].map((stepNum) => (
        <View key={stepNum} style={styles.stepItem}>
          <LinearGradient
            colors={
              stepNum === step
                ? ["#C9A86A", "#D4B483"]
                : stepNum < step
                  ? ["#34C759", "#30D158"]
                  : ["#F5F5F5", "#E0E0E0"]
            }
            style={[
              styles.stepCircle,
              stepNum < step && styles.stepCircleCompleted,
            ]}
          >
            {stepNum < step ? (
              <Ionicons name="checkmark" size={18 * SCALE} color="#FFF" />
            ) : (
              <Text
                style={[
                  styles.stepNumber,
                  stepNum === step && styles.stepNumberActive,
                ]}
              >
                {stepNum}
              </Text>
            )}
          </LinearGradient>

          <Text
            style={[
              styles.stepLabel,
              stepNum === step && styles.stepLabelActive,
              stepNum < step && styles.stepLabelCompleted,
            ]}
          >
            {stepNum === 1
              ? t("stepIdentity")
              : stepNum === 2
                ? t("stepAddress")
                : t("stepSecurity")}
          </Text>

          {stepNum < 3 && (
            <View
              style={[
                styles.stepLine,
                stepNum < step && styles.stepLineCompleted,
              ]}
            />
          )}
        </View>
      ))}
    </View>
  );

  const getNavButtonsStyle = () => {
    return step === 1
      ? { justifyContent: "flex-end" }
      : { justifyContent: "space-between" };
  };

  return (
    <SafeAreaProvider>
      <ImageBackground
        source={{ uri: currentBackground }}
        style={styles.bg}
        resizeMode="cover"
      >
        <LinearGradient
          colors={["rgba(0, 0, 0, 0.4)", "rgba(0, 0, 0, 0.6)"]}
          style={styles.overlayDark}
        >
          <LinearGradient
            colors={["rgba(255, 248, 235, 0.92)", "rgba(255, 240, 220, 0.88)"]}
            style={styles.overlayLight}
          >
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              style={styles.keyboardView}
              keyboardVerticalOffset={Platform.OS === "ios" ? 20 : 0}
            >
              <SafeAreaView
                style={styles.safeArea}
                edges={["top", "left", "right"]}
              >
                <ScrollView
                  contentContainerStyle={styles.scrollContainer}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <View style={styles.header}>
                    <TouchableOpacity
                      onPress={() => navigation.goBack()}
                      style={styles.backButtonPremium}
                    >
                      <Ionicons
                        name="arrow-back"
                        size={22 * SCALE}
                        color="#C9A86A"
                      />
                    </TouchableOpacity>

                    <View style={styles.headerCenter}>
                      <Image
                        source={{ uri: missodoraImages.logo }}
                        style={styles.logo}
                        resizeMode="contain"
                      />
                      <LinearGradient
                        colors={[
                          "rgba(201, 168, 106, 0.9)",
                          "rgba(212, 180, 131, 0.8)",
                        ]}
                        style={styles.headerTitleContainer}
                      >
                        <Text style={styles.headerTitle}>
                          {t("createAccountTitle")}
                        </Text>
                        <Text style={styles.headerSubtitle}>
                          {t("appSubtitle")}
                        </Text>
                      </LinearGradient>
                    </View>

                    <TouchableOpacity
                      onPress={() => navigation.goBack()}
                      style={styles.cancelButton}
                    >
                      <Text style={styles.cancelText}>{t("cancel")}</Text>
                    </TouchableOpacity>
                  </View>

                  {renderStepIndicator()}

                  <Animated.View
                    style={[
                      styles.card,
                      {
                        transform: [{ translateX: slideAnim }],
                      },
                    ]}
                  >
                    {commande && (
                      <LinearGradient
                        colors={[
                          "rgba(201, 168, 106, 0.1)",
                          "rgba(212, 180, 131, 0.05)",
                        ]}
                        style={styles.commandeInfoPremium}
                      >
                        <Ionicons
                          name="diamond-outline"
                          size={22 * SCALE}
                          color="#C9A86A"
                        />
                        <View style={styles.commandeTextContainer}>
                          <Text style={styles.commandeTitle}>
                            {t("orderTransfer")}
                          </Text>
                          <Text style={styles.commandeInfoTextPremium}>
                            {t("orderTransferDescription")}
                          </Text>
                        </View>
                      </LinearGradient>
                    )}

                    {errors.global ? (
                      <View style={styles.errorContainerPremium}>
                        <Ionicons
                          name="warning"
                          size={20 * SCALE}
                          color="#FF6B6B"
                        />
                        <Text style={styles.errorPremium}>{errors.global}</Text>
                      </View>
                    ) : null}

                    {step === 1 && (
                      <View style={styles.stepContainer}>
                        <Text style={styles.stepTitle}>
                          {t("yourIdentity")}
                        </Text>
                        <Text style={styles.stepDescription}>
                          {t("identityDescription")}
                        </Text>

                        <View style={styles.inputGroup}>
                          <Ionicons
                            name="person-outline"
                            size={20 * SCALE}
                            color="#C9A86A"
                            style={styles.inputIcon}
                          />
                          <TextInput
                            style={[
                              styles.inputPremium,
                              errors.prenom && styles.inputErrorPremium,
                            ]}
                            placeholder={`${t("firstName")} *`}
                            placeholderTextColor="#999"
                            value={form.prenom}
                            onChangeText={(t) =>
                              setForm({ ...form, prenom: t })
                            }
                            returnKeyType="next"
                            onSubmitEditing={() => nomRef.current?.focus()}
                          />
                        </View>
                        {errors.prenom ? (
                          <Text style={styles.errorText}>{errors.prenom}</Text>
                        ) : null}

                        <View style={styles.inputGroup}>
                          <Ionicons
                            name="people-outline"
                            size={20 * SCALE}
                            color="#C9A86A"
                            style={styles.inputIcon}
                          />
                          <TextInput
                            ref={nomRef}
                            style={[
                              styles.inputPremium,
                              errors.nom && styles.inputErrorPremium,
                            ]}
                            placeholder={`${t("lastName")} *`}
                            placeholderTextColor="#999"
                            value={form.nom}
                            onChangeText={(t) => setForm({ ...form, nom: t })}
                            returnKeyType="next"
                            onSubmitEditing={() => emailRef.current?.focus()}
                          />
                        </View>
                        {errors.nom ? (
                          <Text style={styles.errorText}>{errors.nom}</Text>
                        ) : null}

                        <View style={styles.inputGroup}>
                          <Ionicons
                            name="mail-outline"
                            size={20 * SCALE}
                            color="#C9A86A"
                            style={styles.inputIcon}
                          />
                          <TextInput
                            ref={emailRef}
                            style={[
                              styles.inputPremium,
                              errors.email && styles.inputErrorPremium,
                            ]}
                            placeholder={`${t("email")} *`}
                            placeholderTextColor="#999"
                            keyboardType="email-address"
                            autoCapitalize="none"
                            value={form.email}
                            onChangeText={(t) => setForm({ ...form, email: t })}
                            returnKeyType="next"
                            onSubmitEditing={() =>
                              telephoneRef.current?.focus()
                            }
                          />
                        </View>
                        {errors.email ? (
                          <Text style={styles.errorText}>{errors.email}</Text>
                        ) : null}

                        <View style={styles.inputGroup}>
                          <Ionicons
                            name="call-outline"
                            size={20 * SCALE}
                            color="#C9A86A"
                            style={styles.inputIcon}
                          />
                          <TextInput
                            ref={telephoneRef}
                            style={[
                              styles.inputPremium,
                              errors.telephone && styles.inputErrorPremium,
                            ]}
                            placeholder={`${t("phone")} *`}
                            placeholderTextColor="#999"
                            keyboardType="phone-pad"
                            value={form.telephone}
                            onChangeText={(t) =>
                              setForm({ ...form, telephone: phoneMask(t) })
                            }
                            maxLength={14}
                            returnKeyType="done"
                          />
                        </View>
                        {errors.telephone ? (
                          <Text style={styles.errorText}>
                            {errors.telephone}
                          </Text>
                        ) : null}
                      </View>
                    )}

                    {step === 2 && (
                      <View style={styles.stepContainer}>
                        <Text style={styles.stepTitle}>{t("yourAddress")}</Text>
                        <Text style={styles.stepDescription}>
                          {t("addressDescription")}
                        </Text>

                        <View style={styles.inputGroup}>
                          <Ionicons
                            name="location-outline"
                            size={20 * SCALE}
                            color="#C9A86A"
                            style={styles.inputIcon}
                          />
                          <TextInput
                            style={[
                              styles.inputPremium,
                              errors.adresse && styles.inputErrorPremium,
                            ]}
                            placeholder={`${t("address")} *`}
                            placeholderTextColor="#999"
                            value={form.adresse}
                            onChangeText={(t) =>
                              setForm({ ...form, adresse: t })
                            }
                            returnKeyType="next"
                            onSubmitEditing={() => villeRef.current?.focus()}
                          />
                        </View>
                        {errors.adresse ? (
                          <Text style={styles.errorText}>{errors.adresse}</Text>
                        ) : null}

                        <View style={styles.inputGroup}>
                          <Ionicons
                            name="business-outline"
                            size={20 * SCALE}
                            color="#C9A86A"
                            style={styles.inputIcon}
                          />
                          <TextInput
                            ref={villeRef}
                            style={[
                              styles.inputPremium,
                              errors.ville && styles.inputErrorPremium,
                            ]}
                            placeholder={`${t("city")} *`}
                            placeholderTextColor="#999"
                            value={form.ville}
                            onChangeText={(t) => setForm({ ...form, ville: t })}
                            returnKeyType="next"
                            onSubmitEditing={() =>
                              codePostalRef.current?.focus()
                            }
                          />
                        </View>
                        {errors.ville ? (
                          <Text style={styles.errorText}>{errors.ville}</Text>
                        ) : null}

                        <View style={styles.inputGroup}>
                          <Ionicons
                            name="navigate-outline"
                            size={20 * SCALE}
                            color="#C9A86A"
                            style={styles.inputIcon}
                          />
                          <TextInput
                            ref={codePostalRef}
                            style={[
                              styles.inputPremium,
                              errors.codePostal && styles.inputErrorPremium,
                            ]}
                            placeholder={`${t("postalCode")} *`}
                            placeholderTextColor="#999"
                            keyboardType="number-pad"
                            maxLength={5}
                            value={form.codePostal}
                            onChangeText={(t) =>
                              setForm({ ...form, codePostal: t })
                            }
                            returnKeyType="done"
                          />
                        </View>
                        {errors.codePostal ? (
                          <Text style={styles.errorText}>
                            {errors.codePostal}
                          </Text>
                        ) : null}
                      </View>
                    )}

                    {step === 3 && (
                      <View style={styles.stepContainer}>
                        <Text style={styles.stepTitle}>
                          {t("accountSecurity")}
                        </Text>
                        <Text style={styles.stepDescription}>
                          {t("securityDescription")}
                        </Text>

                        {/* Mot de passe */}
                        <View style={styles.inputGroup}>
                          <Ionicons
                            name="lock-closed-outline"
                            size={20 * SCALE}
                            color="#C9A86A"
                            style={styles.inputIcon}
                          />
                          <TextInput
                            style={[
                              styles.inputPremium,
                              errors.password && styles.inputErrorPremium,
                              { flex: 1 },
                            ]}
                            placeholder={`${t("passwordMinLength")} *`}
                            placeholderTextColor="#999"
                            secureTextEntry={!showPassword}
                            value={form.password}
                            onChangeText={(t) =>
                              setForm({ ...form, password: t })
                            }
                            returnKeyType="next"
                            onSubmitEditing={() =>
                              passwordConfirmRef.current?.focus()
                            }
                          />
                          <TouchableOpacity
                            onPress={() => setShowPassword(!showPassword)}
                            style={styles.eyeButtonPremium}
                          >
                            <Ionicons
                              name={showPassword ? "eye-off" : "eye"}
                              size={22 * SCALE}
                              color="#C9A86A"
                            />
                          </TouchableOpacity>
                        </View>
                        {errors.password ? (
                          <Text style={styles.errorText}>
                            {errors.password}
                          </Text>
                        ) : null}

                        {/* Confirmation mot de passe */}
                        <View style={styles.inputGroup}>
                          <Ionicons
                            name="shield-checkmark-outline"
                            size={20 * SCALE}
                            color="#C9A86A"
                            style={styles.inputIcon}
                          />
                          <TextInput
                            ref={passwordConfirmRef}
                            style={[
                              styles.inputPremium,
                              errors.passwordConfirm &&
                                styles.inputErrorPremium,
                              { flex: 1 },
                            ]}
                            placeholder={t("confirmPassword")}
                            placeholderTextColor="#999"
                            secureTextEntry={!showConfirmPassword}
                            value={form.passwordConfirm}
                            onChangeText={(t) =>
                              setForm({ ...form, passwordConfirm: t })
                            }
                            returnKeyType="done"
                          />
                          <TouchableOpacity
                            onPress={() =>
                              setShowConfirmPassword(!showConfirmPassword)
                            }
                            style={styles.eyeButtonPremium}
                          >
                            <Ionicons
                              name={showConfirmPassword ? "eye-off" : "eye"}
                              size={22 * SCALE}
                              color="#C9A86A"
                            />
                          </TouchableOpacity>
                        </View>
                        {errors.passwordConfirm ? (
                          <Text style={styles.errorText}>
                            {errors.passwordConfirm}
                          </Text>
                        ) : null}

                        {/* Info sécurité */}
                        <View style={styles.securityInfo}>
                          <Ionicons
                            name="information-circle"
                            size={18 * SCALE}
                            color="#34C759"
                          />
                          <Text style={styles.securityText}>
                            {t("securityInfo")}
                          </Text>
                        </View>

                        {/* ✅ Case à cocher conditions */}
                        <View style={styles.termsContainer}>
                          <TouchableOpacity
                            style={styles.checkbox}
                            onPress={() => setAcceptTerms(!acceptTerms)}
                            activeOpacity={0.7}
                          >
                            <Ionicons
                              name={acceptTerms ? "checkbox" : "square-outline"}
                              size={22 * SCALE}
                              color={acceptTerms ? "#C9A86A" : "#999"}
                            />
                          </TouchableOpacity>

                          <Text style={styles.termsText}>
                            {t("iAcceptThe") || "J'accepte les"}{" "}
                            <Text
                              style={styles.termsLink}
                              onPress={() =>
                                Linking.openURL(
                                  "https://missodora9-sudo.github.io/missodora-legal/terms.html",
                                )
                              }
                            >
                              {t("termsOfService") ||
                                "Conditions d'utilisation"}
                            </Text>{" "}
                            {t("and") || "et la"}{" "}
                            <Text
                              style={styles.termsLink}
                              onPress={() =>
                                Linking.openURL(
                                  "https://missodora9-sudo.github.io/missodora-legal/",
                                )
                              }
                            >
                              {t("privacyPolicy") ||
                                "Politique de confidentialité"}
                            </Text>
                          </Text>
                        </View>
                      </View>
                    )}

                    <View style={[styles.navButtons, getNavButtonsStyle()]}>
                      {step > 1 && (
                        <TouchableOpacity
                          style={styles.backButtonStep}
                          onPress={prevStep}
                        >
                          <Ionicons
                            name="arrow-back"
                            size={20 * SCALE}
                            color="#C9A86A"
                          />
                          <Text style={styles.backButtonText}>{t("back")}</Text>
                        </TouchableOpacity>
                      )}

                      {step < 3 ? (
                        step === 1 ? (
                          <TouchableOpacity
                            style={styles.nextLinkButton}
                            onPress={nextStep}
                          >
                            <Text style={styles.nextLinkText}>
                              {t("continueToAddress")}
                            </Text>
                            <Ionicons
                              name="arrow-forward"
                              size={20 * SCALE}
                              color="#C9A86A"
                            />
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            style={styles.nextLinkButtonStep}
                            onPress={nextStep}
                          >
                            <Text style={styles.nextLinkStepText}>
                              {t("continueToSecurity")}
                            </Text>
                            <Ionicons
                              name="arrow-forward"
                              size={20 * SCALE}
                              color="#C9A86A"
                            />
                          </TouchableOpacity>
                        )
                      ) : brandConfig.enabled ? (
                        <BrandButton
                          title={registerButtonLabel}
                          variant="gold"
                          onPress={handleRegister}
                          disabled={loading}
                          left={
                            <Ionicons
                              name="person-add"
                              size={22 * SCALE}
                              color="#FFF"
                            />
                          }
                          style={[
                            styles.registerButton,
                            loading && styles.registerButtonDisabled,
                          ]}
                        />
                      ) : (
                        <TouchableOpacity
                          style={[
                            styles.registerButton,
                            loading && styles.registerButtonDisabled,
                          ]}
                          onPress={handleRegister}
                          disabled={loading}
                        >
                          <LinearGradient
                            colors={["#C9A86A", "#D4B483"]}
                            style={styles.registerGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                          >
                            {loading ? (
                              <ActivityIndicator color="#FFF" />
                            ) : (
                              <>
                                <Ionicons
                                  name="person-add"
                                  size={22 * SCALE}
                                  color="#FFF"
                                />
                                <Text style={styles.registerButtonText}>
                                  {registerButtonLabel}
                                </Text>
                              </>
                            )}
                          </LinearGradient>
                        </TouchableOpacity>
                      )}
                    </View>

                    <Animated.View
                      style={[
                        styles.successBadgePremium,
                        {
                          opacity: successAnim,
                          transform: [
                            {
                              scale: successAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.8, 1],
                              }),
                            },
                          ],
                        },
                      ]}
                    >
                      <LinearGradient
                        colors={["#34C759", "#30D158"]}
                        style={styles.successGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      >
                        <Ionicons
                          name="checkmark-done"
                          size={24 * SCALE}
                          color="#FFF"
                        />
                        <Text style={styles.successTextPremium}>
                          {t("accountCreatedSuccess")}
                        </Text>
                      </LinearGradient>
                    </Animated.View>

                    <View style={styles.bottomLinks}>
                      <View style={styles.separatorContainer}>
                        <View style={styles.separatorLine} />
                        <Text style={styles.separatorText}>{t("or")}</Text>
                        <View style={styles.separatorLine} />
                      </View>

                      <TouchableOpacity
                        onPress={handleGoogleContinue}
                        style={styles.socialButton}
                      >
                        <Ionicons
                          name="logo-google"
                          size={22 * SCALE}
                          color="#DB4437"
                        />
                        <Text style={styles.socialButtonText}>
                          {t("continueWithGoogle")}
                        </Text>
                      </TouchableOpacity>

                      {Platform.OS === "ios" && (
                        <AppleAuthentication.AppleAuthenticationButton
                          buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                          cornerRadius={12}
                          style={{ width: "100%", height: 50, marginTop: 12 }}
                          onPress={handleAppleContinue}
                        />
                      )}

                      <TouchableOpacity
                        style={styles.loginLink}
                        onPress={() => navigation.navigate("Login")}
                      >
                        <Text style={styles.loginText}>
                          {t("alreadyMember")}{" "}
                          <Text style={styles.loginHighlight}>
                            {t("login")}
                          </Text>
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.guestLink}
                        onPress={handleGuestContinue}
                      >
                        <Text style={styles.guestText}>
                          {t("continueWithoutAccount")}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </Animated.View>
                </ScrollView>
              </SafeAreaView>
            </KeyboardAvoidingView>
          </LinearGradient>
        </LinearGradient>
      </ImageBackground>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  overlayDark: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
  },
  overlayLight: {
    flex: 1,
    backgroundColor: "rgba(255, 248, 235, 0.92)",
  },
  keyboardView: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 6 * SCALE,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8 * SCALE,
    paddingTop: Platform.OS === "ios" ? 4 * SCALE : 10 * SCALE,
    paddingBottom: 8 * SCALE,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(201, 168, 106, 0.2)",
  },
  backButtonPremium: {
    padding: 6 * SCALE,
    backgroundColor: "rgba(201, 168, 106, 0.1)",
    borderRadius: 8 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.3)",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    marginHorizontal: 8 * SCALE,
  },
  logo: {
    width: 38 * SCALE,
    height: 38 * SCALE,
    marginBottom: 5 * SCALE,
  },
  headerTitleContainer: {
    paddingHorizontal: 20 * SCALE,
    paddingVertical: 8 * SCALE,
    borderRadius: 12 * SCALE,
    alignItems: "center",
    shadowColor: "#C9A86A",
    shadowOffset: { width: 0, height: 2 * SCALE },
    shadowOpacity: 0.25,
    shadowRadius: 4 * SCALE,
    elevation: 3,
    minWidth: 190 * SCALE,
  },
  headerTitle: {
    fontSize: 16 * SCALE,
    fontWeight: "700",
    color: "#FFF",
    textAlign: "center",
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 11 * SCALE,
    color: "#FFF",
    opacity: 0.9,
    letterSpacing: 0.8,
    marginTop: 2 * SCALE,
  },
  cancelButton: {
    padding: 8 * SCALE,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    borderRadius: 8 * SCALE,
  },
  cancelText: {
    color: "#888",
    fontWeight: "600",
    fontSize: 13 * SCALE,
  },
  stepIndicatorContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 6 * SCALE,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(201, 168, 106, 0.1)",
    marginBottom: 10 * SCALE,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    position: "relative",
  },
  stepCircle: {
    width: 32 * SCALE,
    height: 32 * SCALE,
    borderRadius: 16 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  stepCircleCompleted: {
    shadowColor: "#34C759",
    shadowOpacity: 0.25,
  },
  stepNumber: {
    color: "#666",
    fontWeight: "600",
    fontSize: 14 * SCALE,
  },
  stepNumberActive: {
    color: "#FFF",
    fontWeight: "700",
  },
  stepLabel: {
    fontSize: 10 * SCALE,
    color: "#999",
    position: "absolute",
    bottom: -18 * SCALE,
    width: 65 * SCALE,
    textAlign: "center",
    fontWeight: "500",
  },
  stepLabelActive: {
    color: "#C9A86A",
    fontWeight: "700",
  },
  stepLabelCompleted: {
    color: "#34C759",
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: "#E0E0E0",
    marginHorizontal: 2,
  },
  stepLineCompleted: {
    backgroundColor: "#34C759",
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.98)",
    borderRadius: 18 * SCALE,
    padding: 12 * SCALE,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 * SCALE },
    shadowOpacity: 0.08,
    shadowRadius: 8 * SCALE,
    elevation: 6,
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.2)",
    marginBottom: 12 * SCALE,
  },
  commandeInfoPremium: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(201, 168, 106, 0.08)",
    padding: 14 * SCALE,
    borderRadius: 12 * SCALE,
    marginBottom: 15 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.2)",
  },
  commandeTextContainer: {
    flex: 1,
    marginLeft: 12 * SCALE,
  },
  commandeTitle: {
    color: "#C9A86A",
    fontWeight: "700",
    fontSize: 14 * SCALE,
    marginBottom: 4 * SCALE,
  },
  commandeInfoTextPremium: {
    color: "#666",
    fontWeight: "500",
    fontSize: 12 * SCALE,
    lineHeight: 16 * SCALE,
  },
  stepContainer: {
    marginBottom: 10 * SCALE,
  },
  stepTitle: {
    fontSize: 22 * SCALE,
    fontWeight: "700",
    color: "#333",
    marginBottom: 4 * SCALE,
    textAlign: "center",
    letterSpacing: 0.5,
  },
  stepDescription: {
    fontSize: 13 * SCALE,
    color: "#666",
    textAlign: "center",
    marginBottom: 12 * SCALE,
    lineHeight: 16 * SCALE,
    paddingHorizontal: 6 * SCALE,
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10 * SCALE,
    backgroundColor: "#FFF",
    borderRadius: 12 * SCALE,
    borderWidth: 1,
    borderColor: "#EEE",
    paddingHorizontal: 10 * SCALE,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  inputIcon: {
    marginRight: 8 * SCALE,
  },
  inputPremium: {
    flex: 1,
    padding: 10 * SCALE,
    fontSize: 14 * SCALE,
    color: "#333",
  },
  inputErrorPremium: {
    borderColor: "#FF6B6B",
  },
  errorContainerPremium: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 107, 107, 0.1)",
    padding: 12 * SCALE,
    borderRadius: 10 * SCALE,
    marginBottom: 15 * SCALE,
    borderWidth: 1,
    borderColor: "#FF6B6B",
  },
  errorPremium: {
    color: "#FF6B6B",
    marginLeft: 10 * SCALE,
    flex: 1,
    fontSize: 14 * SCALE,
    fontWeight: "500",
  },
  errorText: {
    color: "#FF6B6B",
    fontSize: 12 * SCALE,
    marginTop: -10 * SCALE,
    marginBottom: 10 * SCALE,
    marginLeft: 42 * SCALE,
    fontWeight: "500",
  },
  eyeButtonPremium: {
    padding: 8 * SCALE,
  },
  securityInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(52, 199, 89, 0.1)",
    padding: 10 * SCALE,
    borderRadius: 10 * SCALE,
    marginTop: 10 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(52, 199, 89, 0.2)",
  },
  securityText: {
    color: "#34C759",
    fontSize: 12 * SCALE,
    marginLeft: 8 * SCALE,
    flex: 1,
    fontWeight: "500",
  },
  termsContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 15 * SCALE,
    marginBottom: 10 * SCALE,
    paddingHorizontal: 5 * SCALE,
  },
  checkbox: {
    marginRight: 10 * SCALE,
    marginTop: 2 * SCALE,
  },
  termsText: {
    flex: 1,
    fontSize: 13 * SCALE,
    color: "#666",
    lineHeight: 18 * SCALE,
  },
  termsLink: {
    color: "#C9A86A",
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  navButtons: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12 * SCALE,
  },
  backButtonStep: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 10 * SCALE,
    backgroundColor: "rgba(201, 168, 106, 0.1)",
    borderRadius: 12 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.3)",
    minWidth: 90 * SCALE,
    justifyContent: "center",
  },
  backButtonText: {
    color: "#C9A86A",
    fontWeight: "600",
    fontSize: 14 * SCALE,
    marginLeft: 6 * SCALE,
  },
  nextLinkButtonStep: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12 * SCALE,
    paddingVertical: 10 * SCALE,
    backgroundColor: "transparent",
    borderRadius: 12 * SCALE,
    minWidth: 90 * SCALE,
    justifyContent: "center",
  },
  nextLinkStepText: {
    color: "#C9A86A",
    fontWeight: "700",
    fontSize: 14 * SCALE,
    marginRight: 6 * SCALE,
    textAlign: "center",
  },
  nextButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#C9A86A",
    paddingHorizontal: 16 * SCALE,
    paddingVertical: 12 * SCALE,
    borderRadius: 12 * SCALE,
    justifyContent: "center",
    shadowColor: "#C9A86A",
    shadowOffset: { width: 0, height: 3 * SCALE },
    shadowOpacity: 0.2,
    shadowRadius: 5 * SCALE,
    elevation: 4,
    minWidth: 160 * SCALE,
  },
  nextButtonText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 16 * SCALE,
    marginRight: 8 * SCALE,
    textAlign: "center",
  },
  nextLinkButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 0,
    paddingVertical: 6 * SCALE,
    backgroundColor: "transparent",
    minWidth: 0,
    shadowOpacity: 0,
    elevation: 0,
  },
  nextLinkText: {
    color: "#C9A86A",
    fontWeight: "700",
    fontSize: 16 * SCALE,
    marginRight: 8 * SCALE,
    textAlign: "center",
  },
  registerButton: {
    flex: 1,
    borderRadius: 12 * SCALE,
    overflow: "hidden",
    shadowColor: "#C9A86A",
    shadowOffset: { width: 0, height: 3 * SCALE },
    shadowOpacity: 0.35,
    shadowRadius: 8 * SCALE,
    elevation: 6,
  },
  registerButtonDisabled: {
    opacity: 0.7,
  },
  registerGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16 * SCALE,
    borderRadius: 12 * SCALE,
  },
  registerButtonText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 16 * SCALE,
    marginLeft: 8 * SCALE,
  },
  successBadgePremium: {
    marginTop: 12 * SCALE,
    borderRadius: 15 * SCALE,
    overflow: "hidden",
    shadowColor: "#34C759",
    shadowOffset: { width: 0, height: 3 * SCALE },
    shadowOpacity: 0.35,
    shadowRadius: 6 * SCALE,
    elevation: 5,
  },
  successGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12 * SCALE,
  },
  successTextPremium: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 14 * SCALE,
    marginLeft: 8 * SCALE,
  },
  bottomLinks: {
    marginTop: 12 * SCALE,
    alignItems: "center",
  },
  loginLink: {
    marginBottom: 10 * SCALE,
  },
  loginText: {
    color: "#666",
    fontSize: 14 * SCALE,
    fontWeight: "500",
  },
  loginHighlight: {
    color: "#C9A86A",
    fontWeight: "700",
  },
  guestLink: {
    paddingVertical: 8 * SCALE,
  },
  guestText: {
    color: "#888",
    fontSize: 13 * SCALE,
    fontWeight: "500",
    textDecorationLine: "underline",
  },
  separatorContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 10 * SCALE,
  },
  separatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#EEE",
  },
  separatorText: {
    marginHorizontal: 12 * SCALE,
    color: "#999",
    fontSize: 13 * SCALE,
    fontWeight: "600",
  },
  socialButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 14 * SCALE,
    backgroundColor: "#FFF",
    borderRadius: 10 * SCALE,
    borderWidth: 1,
    borderColor: "#DDD",
    marginBottom: 15 * SCALE,
  },
  socialButtonText: {
    marginLeft: 10 * SCALE,
    fontWeight: "600",
    fontSize: 13 * SCALE,
    color: "#333",
  },
});
