import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  LogBox,
  Image,
  Animated,
  Easing,
  Modal,
  ActivityIndicator,
} from "react-native";
import {
  NavigationContainer,
  createNavigationContainerRef,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StripeProvider } from "@stripe/stripe-react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "./src/firebaseConfig";
import { useVideoPlayer, VideoView } from "expo-video";
import {
  SafeAreaProvider,
  SafeAreaInsetsContext,
  SafeAreaFrameContext,
  useSafeAreaInsets,
  useSafeAreaFrame,
} from "react-native-safe-area-context";
import { I18nextProvider } from "react-i18next";
import i18n from "./i18n";
import * as SplashScreen from "expo-splash-screen";

// Désactiver l'agrandissement automatique des polices
Text.defaultProps = Text.defaultProps || {};
Text.defaultProps.allowFontScaling = false;

// Contexts
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ProduitsProvider } from "./context/ProduitsContext";
import { PanierProvider } from "./context/PanierContext";
import { DisponibiliteProvider } from "./context/DisponibiliteContext";
import { StockFlashProvider } from "./context/StockFlashContext";
import { CommandesProvider } from "./context/CommandesContext";
import { StockProvider } from "./context/StockContext";
import { LanguageProvider, LanguageContext } from "./context/LanguageContext";

// Screens
import BienvenueScreen from "./screens/BienvenueScreen";
import EmailVerificationScreen from "./screens/EmailVerificationScreen";
import RegisterScreen from "./src/screens/auth/RegisterScreen";
import LoginScreen from "./screens/auth/LoginScreen";
import ResetPasswordScreen from "./src/screens/auth/ResetPasswordScreen";
import MarquesScreen from "./screens/MarquesScreen";
import HommeScreen from "./screens/HommeScreen";
import FemmeScreen from "./screens/FemmeScreen";
import CatalogueScreen from "./screens/CatalogueScreen";
import NouveautesScreen from "./screens/NouveautesScreen";
import PanierScreen from "./screens/PanierScreen";
import PaiementScreen from "./screens/PaiementScreen";
import MesCommandesScreen from "./screens/MesCommandesScreen";
import ProduitScreen from "./screens/ProduitScreen";
import DetailCommandeScreen from "./screens/DetailCommandeScreen";
import CloneCatalogueScreen from "./screens/CloneCatalogueScreen";
import ProfilEditScreen from "./screens/ProfilEditScreen";
import VenteFlashScreen from "./screens/VenteFlashScreen";
import DiverseScreen from "./screens/DiverseScreen";
import AccueilScreen from "./screens/AccueilScreen";
import AdminScreen from "./screens/AdminScreen";

const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef();

const navTheme = {
  dark: true,
  colors: {
    primary: "#FFD700",
    background: "transparent",
    card: "transparent",
    text: "#ffffff",
    border: "transparent",
    notification: "#FFD700",
  },
};

LogBox.ignoreLogs([
  "SafeAreaView has been deprecated",
  "ViewPropTypes will be removed",
]);

function SafeAreaWithNoBottom({ children }) {
  const insets = useSafeAreaInsets();
  const frame = useSafeAreaFrame();
  const insetsNoBottom = React.useMemo(
    () => ({ ...insets, bottom: 0 }),
    [insets],
  );

  return (
    <SafeAreaFrameContext.Provider value={frame}>
      <SafeAreaInsetsContext.Provider value={insetsNoBottom}>
        {children}
      </SafeAreaInsetsContext.Provider>
    </SafeAreaFrameContext.Provider>
  );
}

function CustomLoader() {
  const progress = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1800,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      }),
    ).start();
  }, [progress]);

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["10%", "88%"],
  });

  return (
    <View style={styles.loaderContainer}>
      <View style={styles.logoOuter}>
        <Image
          source={require("./assets/MissOdoraLogo.png")}
          style={styles.loaderLogo}
          resizeMode="cover"
        />
      </View>

      <Text style={styles.loaderTitle}>Chargement...</Text>

      <View style={styles.progressTrack}>
        <Animated.View
          style={[styles.progressFill, { width: progressWidth }]}
        />
      </View>
    </View>
  );
}

// 🎬 Vidéo de bienvenue affichée après connexion
const getLoginVideoUri = (lang) => {
  const baseUrl =
    "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend/main/assets/";
  switch (lang) {
    case "en":
      return `${baseUrl}bienvenue_en.mp4`;
    case "ar":
      return `${baseUrl}bienvenue_ar.mp4`;
    case "de":
      return `${baseUrl}bienvenue_de.mp4`;
    case "es":
      return `${baseUrl}bienvenue_es.mp4`;
    case "it":
      return `${baseUrl}bienvenue_it.mp4`;
    case "pt":
      return `${baseUrl}bienvenue_pt.mp4`;
    case "tr":
      return `${baseUrl}bienvenue_tr.mp4`;
    case "fa":
      return `${baseUrl}bienvenue_fa.mp4`;
    case "zh":
      return `${baseUrl}bienvenue_zh.mp4`;
    case "ru":
      return `${baseUrl}bienvenue_ru.mp4`;
    default:
      return `${baseUrl}bienvenue_fr.mp4`;
  }
};

function LoginVideoOverlay() {
  const { showLoginVideo, dismissLoginVideo } = useAuth();
  const { language } = React.useContext(LanguageContext);

  const [isVideoLoading, setIsVideoLoading] = React.useState(true);
  const [hasError, setHasError] = React.useState(false);

  const finishedRef = React.useRef(false);
  const finishVideoRef = React.useRef(null);
  const errorTimerRef = React.useRef(null);

  const player = useVideoPlayer(null, (player) => {
    player.muted = false;
    player.volume = 1;
    player.audioMixingMode = "doNotMix";
    player.preservesPitch = true;
  });

  const finishVideo = () => {
    if (finishedRef.current) return;

    finishedRef.current = true;

    try {
      player.pause();
    } catch (_) {}

    dismissLoginVideo();
  };

  finishVideoRef.current = finishVideo;

  const handleVideoError = (error) => {
    console.warn("Erreur chargement vidéo bienvenue:", error);

    setHasError(true);
    setIsVideoLoading(false);

    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
    }

    errorTimerRef.current = setTimeout(() => {
      finishVideoRef.current?.();
    }, 800);
  };

  React.useEffect(() => {
    const endSubscription = player.addListener("playToEnd", () => {
      finishVideoRef.current?.();
    });

    const statusSubscription = player.addListener(
      "statusChange",
      ({ status, error }) => {
        if (status === "error") {
          handleVideoError(error);
        }
      },
    );

    return () => {
      endSubscription.remove();
      statusSubscription.remove();

      if (errorTimerRef.current) {
        clearTimeout(errorTimerRef.current);
      }
    };
  }, [player]);

  React.useEffect(() => {
    if (!showLoginVideo) {
      player.pause();
      return;
    }

    finishedRef.current = false;
    setIsVideoLoading(true);
    setHasError(false);

    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
    }

    player
      .replaceAsync(getLoginVideoUri(language))
      .then(() => {
        if (!finishedRef.current) {
          player.play();
        }
      })
      .catch(handleVideoError);

    return () => {
      player.pause();
    };
  }, [showLoginVideo, language, player]);

  if (!showLoginVideo) return null;

  return (
    <Modal
      visible={true}
      transparent={false}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={finishVideo}
    >
      <View style={styles.videoOverlayContainer}>
        <VideoView
          player={player}
          style={styles.videoPlayer}
          contentFit="cover"
          nativeControls={false}
          fullscreenOptions={{ enable: false }}
          onFirstFrameRender={() => setIsVideoLoading(false)}
        />

        <TouchableOpacity
          style={styles.videoCloseButton}
          onPress={finishVideo}
          activeOpacity={0.8}
        >
          <Ionicons name="close" size={28} color="#FFD700" />
        </TouchableOpacity>

        {isVideoLoading && !hasError && (
          <View style={styles.videoLoadingOverlay}>
            <ActivityIndicator size="large" color="#FFD700" />
            <Text style={styles.videoLoadingText}>Chargement...</Text>
          </View>
        )}

        {hasError && (
          <View style={styles.videoErrorOverlay}>
            <Ionicons name="alert-circle-outline" size={48} color="#FFD700" />
            <Text style={styles.videoErrorText}>Vidéo indisponible</Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

// --- APP ---
export default function App() {
  React.useEffect(() => {
    SplashScreen.preventAutoHideAsync();
  }, []);

  return (
    <I18nextProvider i18n={i18n}>
      <SafeAreaProvider>
        <SafeAreaWithNoBottom>
          <LanguageProvider>
            <StripeProvider
              publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY}
              merchantIdentifier="merchant.com.salssa.MissOdoraAppNew"
              urlScheme="missodora"
            >
              <AuthProvider>
                <ProduitsProvider>
                  <DisponibiliteProvider>
                    <StockFlashProvider>
                      <PanierProvider>
                        <StockProvider>
                          <CommandesProvider>
                            <NavContainer navigationRef={navigationRef} />
                          </CommandesProvider>
                        </StockProvider>
                      </PanierProvider>
                    </StockFlashProvider>
                  </DisponibiliteProvider>
                </ProduitsProvider>
              </AuthProvider>
            </StripeProvider>
          </LanguageProvider>
        </SafeAreaWithNoBottom>
      </SafeAreaProvider>
    </I18nextProvider>
  );
}

function NavContainer({ navigationRef }) {
  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      <RootNavigator />
    </NavigationContainer>
  );
}

function AuthStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "transparent", flex: 1 },
        navigationBarHidden: true,
      }}
    >
      <Stack.Screen name="Bienvenue" component={BienvenueScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <Stack.Screen name="App" component={AppStack} />
    </Stack.Navigator>
  );
}

function AppStack() {
  const {
    user,
    emailVerificationRequired,
    redirectAfterLogin,
    pendingCommande,
  } = useAuth();
  const [isAdmin, setIsAdmin] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    const checkAdmin = async () => {
      const currentUser = auth.currentUser;
      if (
        !currentUser ||
        !user ||
        user.isGuest === true ||
        String(user.uid || "").startsWith("guest_")
      ) {
        if (!cancelled) setIsAdmin(false);
        return;
      }
      try {
        const tokenResult = await currentUser.getIdTokenResult();
        if (!cancelled) setIsAdmin(tokenResult.claims.admin === true);
      } catch (_) {
        if (!cancelled) setIsAdmin(false);
      }
    };
    checkAdmin();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const hasPendingPayment =
    redirectAfterLogin === "Paiement" && !!pendingCommande;

  const mustVerifyBeforePayment =
    emailVerificationRequired && hasPendingPayment;

  const appScreens = [
    { name: "Accueil", component: AccueilScreen },
    { name: "Homme", component: HommeScreen },
    { name: "Femme", component: FemmeScreen },
    { name: "Register", component: RegisterScreen },
    { name: "Login", component: LoginScreen },
    { name: "ResetPassword", component: ResetPasswordScreen },
    { name: "Marques", component: MarquesScreen },
    { name: "Catalogue", component: CatalogueScreen },
    { name: "Nouveautes", component: NouveautesScreen },
    { name: "VenteFlash", component: VenteFlashScreen },
    { name: "Diverse", component: DiverseScreen },
    { name: "Panier", component: PanierScreen },
    { name: "MesCommandes", component: MesCommandesScreen },
    { name: "Profil", component: ProfilEditScreen },
    { name: "Produit", component: ProduitScreen },
    { name: "DetailCommande", component: DetailCommandeScreen },
    { name: "CloneCatalogue", component: CloneCatalogueScreen },
    { name: "Paiement", component: PaiementScreen },
        ...(isAdmin ? [{ name: "Admin", component: AdminScreen }] : []),
  ];

  return (
    <Stack.Navigator
      initialRouteName={mustVerifyBeforePayment ? "Profil" : "Accueil"}
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: "transparent",
          flex: 1,
        },
        navigationBarHidden: true,
      }}
    >
      {appScreens.map((screen) => (
        <Stack.Screen
          key={screen.name}
          name={screen.name}
          component={screen.component}
          initialParams={
            screen.name === "Paiement" && hasPendingPayment
              ? { commande: pendingCommande }
              : screen.name === "Profil" && mustVerifyBeforePayment
                ? { showVerificationGuide: true }
                : undefined
          }
        />
      ))}
    </Stack.Navigator>
  );
}

function RootNavigator() {
  const {
    user,
    isGuest,
    loading,
    emailVerificationRequired,
    redirectAfterLogin,
    pendingCommande,
    showLoginVideo,
  } = useAuth();

  const { ready: languageReady } = React.useContext(LanguageContext);
  const [showLoader, setShowLoader] = React.useState(true);

  const isAuthenticated = !!user || isGuest;
  const sessionIdentity = !user?.uid
    ? "none"
    : isGuest || user.isGuest === true || String(user.uid).startsWith("guest_")
      ? `guest:${user.uid}`
      : `user:${user.uid}`;
  const sessionIdentityRef = React.useRef(sessionIdentity);
  sessionIdentityRef.current = sessionIdentity;

  const hasPendingPayment =
    redirectAfterLogin === "Paiement" && !!pendingCommande;

  const mustVerifyBeforePayment =
    emailVerificationRequired && hasPendingPayment;

  const verificationNavigationDone = React.useRef(false);
  const paymentNavigationDone = React.useRef(false);
  const navigationIdentityRef = React.useRef(sessionIdentity);
  if (navigationIdentityRef.current !== sessionIdentity) {
    navigationIdentityRef.current = sessionIdentity;
    verificationNavigationDone.current = false;
    paymentNavigationDone.current = false;
  }

  React.useEffect(() => {
    const prepare = async () => {
      try {
        await SplashScreen.hideAsync();
      } catch (_) {}

      if (!loading && languageReady) {
        setTimeout(() => setShowLoader(false), 900);
      }
    };

    prepare();
  }, [loading, languageReady]);

  // Redirection automatique vers le profil pour vérifier l'e-mail
  React.useEffect(() => {
    if (!mustVerifyBeforePayment || !isAuthenticated) {
      verificationNavigationDone.current = false;
      return;
    }

    if (verificationNavigationDone.current) return;

    if (showLoader || loading || !languageReady) return;

    const scheduledIdentity = sessionIdentity;
    let timer = 0;
    let retried = false;
    const attempt = () => {
      if (scheduledIdentity !== sessionIdentityRef.current) return;
      if (verificationNavigationDone.current) return;
      if (!navigationRef.isReady()) {
        if (!retried) {
          retried = true;
          timer = setTimeout(attempt, 300);
        }
        return;
      }
      if (scheduledIdentity !== sessionIdentityRef.current) return;

      verificationNavigationDone.current = true;

      if (__DEV__) console.log("🔐 REDIRECTION AUTOMATIQUE VERS PROFIL");

      navigationRef.navigate("App", {
        screen: "Profil",
        params: {
          showVerificationGuide: true,
        },
      });
    };

    timer = setTimeout(attempt, 300);
    return () => clearTimeout(timer);
  }, [
    mustVerifyBeforePayment,
    isAuthenticated,
    sessionIdentity,
    showLoader,
    loading,
    languageReady,
  ]);

  // 💳 Reprise automatique du paiement après la connexion et la vidéo
  React.useEffect(() => {
    if (
      !isAuthenticated ||
      isGuest ||
      showLoginVideo ||
      loading ||
      !hasPendingPayment ||
      mustVerifyBeforePayment
    ) {
      paymentNavigationDone.current = false;
      return;
    }

    if (paymentNavigationDone.current) return;

    if (showLoader || loading || !languageReady) return;

    const scheduledIdentity = sessionIdentity;
    let timer = 0;
    let retried = false;
    const attempt = () => {
      if (scheduledIdentity !== sessionIdentityRef.current) return;
      if (paymentNavigationDone.current) return;
      if (!navigationRef.isReady()) {
        if (!retried) {
          retried = true;
          timer = setTimeout(attempt, 500);
        }
        return;
      }
      if (scheduledIdentity !== sessionIdentityRef.current) return;

      paymentNavigationDone.current = true;

      if (__DEV__) console.log("💳 REDIRECTION AUTOMATIQUE VERS PAIEMENT");

      navigationRef.navigate("App", {
        screen: "Paiement",
        params: {
          commande: pendingCommande,
        },
      });
    };

    timer = setTimeout(attempt, 500);
    return () => clearTimeout(timer);
  }, [
    isAuthenticated,
    isGuest,
    showLoginVideo,
    loading,
    hasPendingPayment,
    mustVerifyBeforePayment,
    pendingCommande,
    sessionIdentity,
    showLoader,
    languageReady,
  ]);

  if (showLoader || loading || !languageReady) {
    return <CustomLoader />;
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: {
            backgroundColor: "transparent",
            flex: 1,
          },
          navigationBarHidden: true,
        }}
      >
        {isAuthenticated ? (
          <Stack.Screen
            name="App"
            component={AppStack}
            navigationKey={sessionIdentity}
          />
        ) : (
          <Stack.Screen name="Auth" component={AuthStack} />
        )}
      </Stack.Navigator>

      <LoginVideoOverlay />
    </View>
  );
}

const styles = StyleSheet.create({
  appContainer: { flex: 1, backgroundColor: "transparent" },

  loaderContainer: {
    flex: 1,
    backgroundColor: "#0c0f2e",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  logoOuter: {
    width: 180,
    height: 180,
    borderRadius: 90,
    overflow: "hidden",
    backgroundColor: "#ffffff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
    shadowColor: "#FFD700",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
  },
  loaderLogo: { width: "100%", height: "100%", borderRadius: 90 },
  loaderTitle: {
    color: "#FFD700",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 18,
    letterSpacing: 0.4,
  },
  progressTrack: {
    width: "72%",
    height: 12,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,215,0,0.45)",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#FFD700",
  },

  // 🎬 Vidéo
  videoOverlayContainer: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
  },
  videoCloseButton: {
    position: "absolute",
    top: 45,
    right: 20,
    zIndex: 9999,
    elevation: 15,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(0,0,0,0.75)",
    borderWidth: 1,
    borderColor: "#FFD700",
    justifyContent: "center",
    alignItems: "center",
  },
  videoPlayer: { width: "100%", height: "100%" },
  videoLoadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  videoLoadingText: {
    color: "#FFD700",
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  videoErrorOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#0c0f2e",
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  videoErrorText: { color: "#FFD700", fontSize: 16, fontWeight: "600" },
  videoBottomGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  videoBottomLogo: { width: 80, height: 80, opacity: 0.9 },
});
