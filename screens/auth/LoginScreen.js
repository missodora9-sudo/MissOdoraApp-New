import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ActivityIndicator,
  ScrollView,
  Dimensions,
  Image,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import Icon from "react-native-vector-icons/MaterialIcons";
import { LinearGradient } from "expo-linear-gradient";
import { useAppTranslation } from "../../hooks/useAppTranslation";
import { SafeAreaView } from "react-native-safe-area-context";

import BrandButton from "../../src/ui/BrandButton";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";
import * as AppleAuthentication from "expo-apple-authentication";

const getImage = (nom) =>
  `https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/${nom}.png`;

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen({ navigation }) {
  const { t } = useAppTranslation();

  const { login, enterAppAsGuest, loginWithGoogleIdToken, loginWithAppleIdToken } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const [error, setError] = useState("");

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const logoScale = useRef(new Animated.Value(0.8)).current;

  const GOOGLE_WEB = Constants.expoConfig?.extra?.google?.webClientId;
  const GOOGLE_ANDROID = Constants.expoConfig?.extra?.google?.androidClientId;
  const GOOGLE_IOS = Constants.expoConfig?.extra?.google?.iosClientId;

  const isExpoGo = Constants.appOwnership === "expo";
  const shouldUseProxy = isExpoGo || __DEV__;

  const redirectUri = AuthSession.makeRedirectUri({
    scheme: "missodora",
    useProxy: shouldUseProxy,
  });

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    expoClientId: GOOGLE_WEB,
    androidClientId: GOOGLE_ANDROID,
    iosClientId: GOOGLE_IOS,
    redirectUri,
    responseType: "id_token",
    scopes: ["openid", "profile", "email"],
  });

  useEffect(() => {
    if (!isExpoGo) return;

    if (response?.type === "success") {
      const idToken = response?.params?.id_token;

      if (!idToken) {
        setError(t("loginError"));
        setIsGoogleLoading(false);
        return;
      }

      handleGoogleCallback(idToken);
    } else if (response?.type === "error") {
      setError(t("loginError"));
      setIsGoogleLoading(false);
    } else if (response?.type === "dismiss" || response?.type === "cancel") {
      setIsGoogleLoading(false);
    }
  }, [response, isExpoGo]);

  // ✅ Fonction 1 : callback Google (Expo Go)

  // Fonction 1 : callback Google (Expo Go)
  const handleGoogleCallback = async (idToken) => {
    try {
      await loginWithGoogleIdToken(idToken);
      // App.js gère automatiquement la vérification
      // et la destination après connexion.
    } catch (e) {
      setError(e.message || t("loginError"));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // ✅ Fonction 2 : login Google (bouton)
  // Fonction 2 : connexion Google
  const handleGoogleLogin = async () => {
    try {
      setError("");
      setIsGoogleLoading(true);

      if (isExpoGo) {
        await promptAsync({ useProxy: shouldUseProxy });
        return;
      }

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
        throw new Error(t("loginError"));
      }

      await loginWithGoogleIdToken(idToken);

      // App.js gère la vérification et la redirection.
    } catch (e) {
      setError(e.message || t("loginError"));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleAppleLogin = async () => {
    try {
      setError("");
      if (Platform.OS !== "ios") {
        setError("Sign in with Apple est disponible uniquement sur iOS.");
        return;
      }
      const available = await AppleAuthentication.isAvailableAsync();
      if (!available) {
        setError("Sign in with Apple n'est pas disponible sur cet appareil.");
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
      setError(e.message || "Erreur de connexion Apple.");
    }
  };
  const images = {
    bg: getImage("dubai-burj-khalifa"),
    logo: getImage("MissOdoraLogo"),
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        useNativeDriver: true,
      }),
    ]).start();

    Image.prefetch(
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond5.png",
    ).catch(() => {});
    Image.prefetch(
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/MissOdoraLogo.png",
    ).catch(() => {});
  }, []);

  // Fonction 3 : login email/password
  const handleLogin = async () => {
    if (!email || !password) {
      setError(t("fillAllFields"));
      return;
    }

    setIsLoggingIn(true);
    setError("");

    try {
      console.log("🟢 [LoginScreen] Avant login()");
      const result = await login(email.trim(), password);

      console.log("🟢 [LoginScreen] Après login() — result:", {
        success: result?.success,
        redirectTo: result?.redirectTo,
        uid: result?.user?.uid,
        prenom: result?.user?.prenom,
        isGuest: result?.user?.isGuest,
        hasAvatar: !!result?.user?.avatar,
      });

      // App.js gère automatiquement :
      // - la vérification de l'adresse e-mail ;
      // - l'accès à l'accueil ;
      // - la reprise du paiement ;
      // - la vidéo de bienvenue.
    } catch (err) {
      console.log("🔴 [LoginScreen] Erreur login:", err);

      if (err.code === "auth/user-disabled") {
        setError(
          "Votre compte MissOdora a été bloqué par notre administrateur. Veuillez contacter notre service client pour obtenir de l'aide.",
        );
      } else {
        setError(err.message || t("loginError"));
      }
    } finally {
      console.log("🟢 [LoginScreen] finally — isLoggingIn false");
      setIsLoggingIn(false);
    }
  };

  const handleGuestMode = async () => {
    try {
      await enterAppAsGuest();
    } catch (e) {
      setError(t("guestLoginErrorMessage"));
    }
  };

  return (
    <ImageBackground
      source={{ uri: images.bg }}
      style={styles.bgImage}
      resizeMode="cover"
    >
      <LinearGradient
        colors={["rgba(12,36,97,0.85)", "rgba(30,55,153,0.75)"]}
        style={styles.overlayDark}
      >
        <LinearGradient
          colors={["rgba(255,248,235,0.95)", "rgba(255,240,220,0.90)"]}
          style={styles.overlayLight}
        >
          <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
            <View
              style={{
                paddingHorizontal: 16,
                paddingTop: 8,
                paddingBottom: 8,
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  if (navigation.canGoBack()) navigation.goBack();
                  else navigation.navigate("Bienvenue");
                }}
                style={{ flexDirection: "row", alignItems: "center" }}
              >
                <Ionicons name="arrow-back" size={20} color="#0c2461" />
                <Text
                  style={{ marginLeft: 8, color: "#0c2461", fontWeight: "600" }}
                >
                  {t("back")}
                </Text>
              </TouchableOpacity>
            </View>

            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === "ios" ? "padding" : "height"}
            >
              <ScrollView
                contentContainerStyle={styles.container}
                keyboardShouldPersistTaps="handled"
              >
                <Animated.Image
                  source={{ uri: images.logo }}
                  style={[styles.logo, { transform: [{ scale: logoScale }] }]}
                />

                <View style={styles.card}>
                  <Text style={styles.title}>{t("appName")}</Text>

                  <Text style={styles.subtitle}>{t("loginSubtitle")}</Text>

                  {error ? <Text style={styles.error}>{error}</Text> : null}

                  <TextInput
                    style={styles.input}
                    placeholder={t("email")}
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />

                  <View style={styles.passwordContainer}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder={t("password")}
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
                    />

                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      style={styles.eyeIcon}
                    >
                      <Ionicons
                        name={showPassword ? "eye-off" : "eye"}
                        size={20}
                        color="#666"
                      />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={styles.loginButton}
                    onPress={handleLogin}
                    disabled={isLoggingIn}
                  >
                    {isLoggingIn ? (
                      <ActivityIndicator color="#FFF" />
                    ) : (
                      <Text style={styles.loginText}>{t("login")}</Text>
                    )}
                  </TouchableOpacity>

                  <View style={styles.separator} />

                  <TouchableOpacity
                    style={[
                      styles.googleButton,
                      (isGoogleLoading || !request) &&
                        styles.googleButtonDisabled,
                    ]}
                    onPress={handleGoogleLogin}
                    disabled={isGoogleLoading || !request}
                  >
                    {isGoogleLoading ? (
                      <ActivityIndicator color="#DB4437" />
                    ) : (
                      <>
                        <Ionicons
                          name="logo-google"
                          size={22}
                          color="#DB4437"
                        />
                        <Text style={styles.googleText}>
                          {t("continueWithGoogle")}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>


                  {Platform.OS === "ios" && (
                    <AppleAuthentication.AppleAuthenticationButton
                      buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                      cornerRadius={12}
                      style={{ width: "100%", height: 50, marginTop: 12 }}
                      onPress={handleAppleLogin}
                    />
                  )}
                  <View style={{ marginTop: 15 }}>
                    <BrandButton
                      title={t("createAccount")}
                      variant="gold"
                      onPress={() => navigation.navigate("Register")}
                      left={
                        <Icon name="person-add" size={18} color="#0c2461" />
                      }
                      right={
                        <Icon name="arrow-forward" size={16} color="#0c2461" />
                      }
                      style={{ marginBottom: 10 }}
                    />

                    <BrandButton
                      title={t("resetPasswordTitle")}
                      variant="blue"
                      onPress={() => navigation.navigate("ResetPassword")}
                      left={
                        <Icon name="lock-reset" size={18} color="#FFD700" />
                      }
                      textStyle={{ color: "#FFD700" }}
                    />
                  </View>

                  <TouchableOpacity
                    style={styles.guestButton}
                    onPress={handleGuestMode}
                  >
                    <Text style={styles.guestText}>{t("guestMode")}</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </LinearGradient>
      </LinearGradient>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bgImage: {
    flex: 1,
  },
  overlayDark: {
    flex: 1,
  },
  overlayLight: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  logo: {
    width: 80,
    height: 80,
    alignSelf: "center",
    marginBottom: 20,
  },
  card: {
    backgroundColor: "#FFF",
    padding: 20,
    borderRadius: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    textAlign: "center",
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  eyeIcon: {
    position: "absolute",
    right: 12,
    padding: 8,
  },
  loginButton: {
    backgroundColor: "#C9A86A",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
  },
  loginText: {
    color: "#FFF",
    fontWeight: "700",
  },
  separator: {
    height: 1,
    backgroundColor: "#EEE",
    marginVertical: 20,
  },
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 10,
  },
  googleButtonDisabled: {
    opacity: 0.7,
  },
  googleText: {
    marginLeft: 10,
    fontWeight: "600",
  },
  guestButton: {
    marginTop: 15,
    alignItems: "center",
  },
  guestText: {
    color: "#888",
  },
  error: {
    color: "red",
    marginBottom: 10,
    textAlign: "center",
  },
});
