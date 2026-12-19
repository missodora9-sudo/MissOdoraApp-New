import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  StatusBar,
  Image,
  ScrollView,
  Alert,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Icon from "react-native-vector-icons/MaterialIcons";

import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../src/runtimeConfig";
import { useAppTranslation } from "../hooks/useAppTranslation";
import PromoCarousel from "../components/PromoCarousel";

const { width } = Dimensions.get("window");
const SCREEN_HEIGHT = Dimensions.get("screen").height;
const SCALE = Math.min(width / 430, SCREEN_HEIGHT / 900, 0.75);

// 🌐 Backend Render (warm-up anti cold start)
const SERVER_URL = API_BASE_URL;
// 📅 ===== Jours ouvrables (France) =====

// Date de Pâques (algorithme de Meeus/Jones/Butcher)
const getEasterDate = (year) => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
};

const dateKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

const holidaysCache = {};
const getFrenchHolidays = (year) => {
  if (holidaysCache[year]) return holidaysCache[year];

  const easter = getEasterDate(year);
  const plusDays = (n) =>
    new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + n);

  const list = [
    new Date(year, 0, 1), // Jour de l'An
    plusDays(1), // Lundi de Pâques
    new Date(year, 4, 1), // Fête du Travail
    new Date(year, 4, 8), // Victoire 1945
    plusDays(39), // Ascension
    plusDays(50), // Lundi de Pentecôte
    new Date(year, 6, 14), // Fête nationale
    new Date(year, 7, 15), // Assomption
    new Date(year, 10, 1), // Toussaint
    new Date(year, 10, 11), // Armistice 1918
    new Date(year, 11, 25), // Noël
  ];

  holidaysCache[year] = new Set(list.map(dateKey));
  return holidaysCache[year];
};

// Jour ouvrable = ni dimanche, ni jour férié
const isBusinessDay = (d) =>
  d.getDay() !== 0 && !getFrenchHolidays(d.getFullYear()).has(dateKey(d));

// Ajoute N jours ouvrables à une date
const addBusinessDays = (start, n) => {
  const d = new Date(start);
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    if (isBusinessDay(d)) added++;
  }
  return d;
};

export default function AccueilScreen({ navigation }) {
  const { t, language } = useAppTranslation();
  const { user, logout, isGuest } = useAuth();

  const [imageError, setImageError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideUpAnim = useRef(new Animated.Value(30)).current;

  const logoUrl =
    "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/MissOdoraLogo.png";
  const marbleBgUrl =
    "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond5.png";

  const SUPPORT_EMAIL = "contact@missodora.com";
  const SUPPORT_WHATSAPP = "33788516274";

  // ✅ Warm-up anti cold start Render (anti-spam)
  const warmupInFlightRef = useRef(null);
  const lastWarmupRef = useRef(0);

  const warmUpBackend = useCallback(async (force = false) => {
    const now = Date.now();

    if (!force && now - lastWarmupRef.current < 2 * 60 * 1000) {
      return true;
    }

    if (warmupInFlightRef.current) {
      return warmupInFlightRef.current;
    }

    warmupInFlightRef.current = (async () => {
      try {
        const start = Date.now();
        const res = await fetch(`${SERVER_URL}/health`, {
          method: "GET",
          headers: { Accept: "application/json" },
        });

        if (res.ok) {
          lastWarmupRef.current = Date.now();
          if (__DEV__)
            console.log(`🔥 Warm-up backend OK (${Date.now() - start}ms)`);
          return true;
        }

        if (__DEV__) console.log(`⚠️ Warm-up backend status: ${res.status}`);
        return false;
      } catch (e) {
        if (__DEV__) console.log("⚠️ Warm-up backend failed:", e?.message);
        return false;
      } finally {
        warmupInFlightRef.current = null;
      }
    })();

    return warmupInFlightRef.current;
  }, []);

  useEffect(() => {
    warmUpBackend();
  }, [warmUpBackend]);

  useEffect(() => {
    const unsub = navigation.addListener("focus", () => {
      warmUpBackend();
    });
    return unsub;
  }, [navigation, warmUpBackend]);

  const localeMap = {
    fr: "fr-FR",
    en: "en-GB",
    ar: "ar-SA",
    de: "de-DE",
    es: "es-ES",
    it: "it-IT",
    pt: "pt-PT",
    ru: "ru-RU",
    tr: "tr-TR",
    fa: "fa-IR",
    zh: "zh-CN",
  };

  const currentLocale = localeMap[language] || "fr-FR";

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(slideUpAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideUpAnim]);

  const handleLogout = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(slideUpAnim, {
        toValue: 30,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => logout());
  };

  const openSupportPopup = () => {
    if (isGuest) {
      Alert.alert(
        t("support"),
        "Pour communiquer avec notre service support, vous devez posséder un compte MissOdora. Seuls les membres inscrits peuvent contacter notre équipe.",
      );
      return;
    }

    Alert.alert(t("support"), t("supportContactChoice"), [
      {
        text: t("sendEmail"),
        onPress: async () => {
          try {
            const emailUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
              t("supportEmailSubject"),
            )}`;
            const supported = await Linking.canOpenURL(emailUrl);
            if (supported) {
              await Linking.openURL(emailUrl);
            } else {
              Alert.alert(t("error"), t("noMailApp"));
            }
          } catch (e) {
            Alert.alert(t("error"), t("noMailApp"));
          }
        },
      },
      {
        text: t("whatsappMessage"),
        onPress: async () => {
          try {
            const message = encodeURIComponent(t("supportWhatsappText"));
            const whatsappUrl = `https://wa.me/${SUPPORT_WHATSAPP}?text=${message}`;
            const supported = await Linking.canOpenURL(whatsappUrl);
            if (supported) {
              await Linking.openURL(whatsappUrl);
            } else {
              Alert.alert(t("error"), t("whatsappUnavailable"));
            }
          } catch (e) {
            Alert.alert(t("error"), t("whatsappUnavailable"));
          }
        },
      },
      {
        text: t("cancel"),
        style: "cancel",
      },
    ]);
  };

  const renderMainCards = () => {
    const mainCards = [
      {
        title: t("menCatalog"),
        icon: "man",
        color: ["#1A365D", "#2C5282"],
        route: "Homme",
        subtitle: t("menCollection"),
      },
      {
        title: t("womenCatalog"),
        icon: "woman",
        color: ["#7B3F61", "#B5739C"],
        route: "Femme",
        subtitle: t("womenCollection"),
      },
      {
        title: t("news"),
        icon: "new-releases",
        color: ["#FF6B6B", "#FF8E53"],
        route: "Nouveautes",
        subtitle: t("discover2026"),
      },
      {
        title: t("flashSale"),
        icon: "flash-on",
        color: ["#3A506B", "#4A6491"],
        route: "VenteFlash",
        subtitle: t("limitedOffers"),
      },
      {
        title: t("dubaiPerfumes"),
        icon: "spa",
        color: ["#2D3748", "#4A5568"],
        route: "Marques",
        subtitle: t("collections"),
      },
      {
        title: t("misc"),
        icon: "category",
        color: ["#3A506B", "#5B7C8A"],
        route: "Diverse",
        subtitle: t("variedSelection"),
      },
    ];

    return (
      <View style={styles.mainCardsGrid}>
        {mainCards.map((card, index) => (
          <Animated.View
            key={index}
            style={[
              styles.mainCardWrapper,
              {
                opacity: fadeAnim,
                transform: [
                  {
                    translateY: slideUpAnim.interpolate({
                      inputRange: [0, 30],
                      outputRange: [0, index * 6],
                    }),
                  },
                ],
              },
            ]}
          >
            <TouchableOpacity
              style={styles.mainCard}
              onPress={() => navigation.navigate(card.route)}
              activeOpacity={0.9}
            >
              <LinearGradient
                colors={card.color}
                style={styles.mainCardGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={styles.iconContainer}>
                  <Icon name={card.icon} size={24 * SCALE} color="#E6E8EF" />
                </View>
                <Text style={styles.mainCardTitle}>{card.title}</Text>
                <Text style={styles.mainCardSubtitle}>{card.subtitle}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        ))}
      </View>
    );
  };

  const renderBenefits = () => {
    const benefitsList = [
      { icon: "local-shipping", text: t("delivery") },
      { icon: "security", text: t("securePayment") },
      { icon: "verified", text: t("authenticity") },
      { icon: "support-agent", text: t("support") },
    ];

    const haversineKm = (lat1, lon1, lat2, lon2) => {
      const toRad = (v) => (v * Math.PI) / 180;
      const R = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) *
          Math.cos(toRad(lat2)) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    };

    const estimateDays = (km) => {
      if (km <= 50) return 2;
      if (km <= 200) return 3;
      if (km <= 600) return 5;
      if (km <= 1200) return 7;
      return 10;
    };

    const handleLivraison = async () => {
      if (isGuest) {
        Alert.alert(t("delivery"), t("createAccountToSeeDelivery"), [
          { text: t("cancel") },
          {
            text: t("createAccount"),
            onPress: () => navigation.navigate("Register"),
          },
        ]);
        return;
      }

      try {
        const lyonLat = 45.764;
        const lyonLon = 4.8357;
        const hasAddress =
          user &&
          user.adresse &&
          (user.adresse.adresse ||
            user.adresse.ville ||
            user.adresse.codePostal);

        if (!hasAddress) {
          Alert.alert(t("delivery"), t("addressDescription"), [
            { text: t("cancel") },
            {
              text: t("editProfile"),
              onPress: () => navigation.navigate("Profil"),
            },
          ]);
          return;
        }

        const baseParts = [
          user.adresse.adresse || "",
          user.adresse.codePostal || "",
          user.adresse.ville || "",
        ].filter(Boolean);

        let km = null;
        let dateStr = null;

        const tryGeocode = async (text) => {
          const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
            text,
          )}`;
          const res = await fetch(url, {
            headers: { Accept: "application/json" },
          });
          const data = await res.json();
          const first = Array.isArray(data) && data.length > 0 ? data[0] : null;
          return first
            ? { lat: parseFloat(first.lat), lon: parseFloat(first.lon) }
            : null;
        };

        const addrText = `${baseParts.join(" ")} France`.trim();
        let coords = await tryGeocode(addrText);

        if (!coords && user.adresse.ville) {
          coords = await tryGeocode(`${user.adresse.ville} France`);
        }

        if (coords) {
          km = Math.round(
            haversineKm(lyonLat, lyonLon, coords.lat, coords.lon),
          );
          const days = estimateDays(km);
          const eta = addBusinessDays(new Date(), days);
          dateStr = eta.toLocaleDateString(currentLocale, {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          });
        } else {
          const eta = addBusinessDays(new Date(), 3);
          dateStr = eta.toLocaleDateString(currentLocale, {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          });
        }

        const distanceLine =
          km !== null
            ? t("distanceFromLyon", { km })
            : t("distanceUnavailable");

        Alert.alert(
          t("delivery"),
          `${t("deliveryAddressTitle")}: ${user.adresse.adresse || ""} ${
            user.adresse.codePostal || ""
          } ${user.adresse.ville || ""}\n\n${distanceLine}\n${t(
            "estimatedDate",
            {
              date: dateStr,
            },
          )}`,
        );
      } catch (e) {
        const eta = addBusinessDays(new Date(), 3);
        const dateStr = eta.toLocaleDateString(currentLocale, {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        });

        Alert.alert(t("delivery"), t("estimatedDate", { date: dateStr }));
      }
    };

    return (
      <View style={styles.benefitsGrid}>
        {benefitsList.map((benefit, index) => {
          if (benefit.icon === "local-shipping") {
            return (
              <TouchableOpacity
                key={index}
                style={styles.benefitItem}
                onPress={handleLivraison}
                activeOpacity={0.9}
              >
                <View style={styles.benefitIconContainer}>
                  <Icon name={benefit.icon} size={18 * SCALE} color="#E8CC96" />
                </View>
                <Text style={styles.benefitText}>{benefit.text}</Text>
              </TouchableOpacity>
            );
          }

          if (benefit.icon === "support-agent") {
            return (
              <TouchableOpacity
                key={index}
                style={styles.benefitItem}
                onPress={openSupportPopup}
                activeOpacity={0.9}
              >
                <View style={styles.benefitIconContainer}>
                  <Icon name={benefit.icon} size={18 * SCALE} color="#E8CC96" />
                </View>
                <Text style={styles.benefitText}>{benefit.text}</Text>
              </TouchableOpacity>
            );
          }

          return (
            <View key={index} style={styles.benefitItem}>
              <View style={styles.benefitIconContainer}>
                <Icon name={benefit.icon} size={22 * SCALE} color="#E8CC96" />
              </View>
              <Text style={styles.benefitText}>{benefit.text}</Text>
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {imageError ? (
        <LinearGradient
          colors={["#F5F7FA", "#E4E8F0"]}
          style={styles.gradientFallback}
        />
      ) : (
        <>
          <Image
            source={{ uri: marbleBgUrl }}
            style={styles.backgroundImage}
            resizeMode="cover"
            onError={() => setImageError(true)}
          />
          <LinearGradient
            colors={[
              "rgba(255, 255, 255, 0.1)",
              "rgba(255, 255, 255, 0.05)",
              "transparent",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.lightOverlay}
          />
        </>
      )}

      <StatusBar
        barStyle="dark-content"
        backgroundColor="transparent"
        translucent
      />

      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces
        >
          <Animated.View
            style={[
              styles.header,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideUpAnim }],
              },
            ]}
          >
            <View style={styles.logoContainer}>
              {logoError ? (
                <View style={styles.logoPlaceholder}>
                  <Icon name="spa" size={24 * SCALE} color="#2D3748" />
                </View>
              ) : (
                <Image
                  source={{ uri: logoUrl }}
                  style={styles.logo}
                  resizeMode="contain"
                  onError={() => setLogoError(true)}
                />
              )}

              <View style={styles.appInfo}>
                <Text style={styles.appTitle}>{t("appName")}</Text>
                <Text style={styles.appSubtitle}>{t("appSubtitle")}</Text>
              </View>
            </View>

            {user && (
              <View style={styles.headerActions}>
                <TouchableOpacity
                  onPress={() => navigation.navigate("Profil")}
                  style={styles.profileButton}
                  activeOpacity={0.8}
                >
                  <Icon
                    name="person-outline"
                    size={22 * SCALE}
                    color="#E8CC96"
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleLogout}
                  style={styles.logoutButton}
                  activeOpacity={0.8}
                >
                  <Icon name="logout" size={20 * SCALE} color="#E8CC96" />
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>

          {user && (
            <Animated.View
              style={[
                styles.welcomeBadge,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideUpAnim }],
                },
              ]}
            >
              <Text style={styles.welcomeText}>
                {t("welcome")}, {user.prenom || t("client")}
              </Text>
            </Animated.View>
          )}

          <Animated.View
            style={[
              styles.promoWrapper,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideUpAnim }],
              },
            ]}
          >
            <PromoCarousel navigation={navigation} />
          </Animated.View>

          <View style={styles.section}>{renderMainCards()}</View>

          <View style={styles.section}>
            <Animated.View
              style={[
                styles.orderCard,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideUpAnim }],
                },
              ]}
            >
              <TouchableOpacity
                style={styles.orderCardTouchable}
                onPress={() => navigation.navigate("MesCommandes")}
                activeOpacity={0.9}
              >
                <View style={styles.orderCardContent}>
                  <View style={styles.orderIconContainer}>
                    <Icon
                      name="shopping-bag"
                      size={24 * SCALE}
                      color="#E8CC96"
                    />
                  </View>
                  <View style={styles.orderCardTexts}>
                    <Text style={styles.orderCardTitle}>
                      {t("followOrders")}
                    </Text>
                    <Text style={styles.orderCardDesc}>{t("seeHistory")}</Text>
                  </View>
                  <Icon
                    name="chevron-right"
                    size={20 * SCALE}
                    color="#718096"
                  />
                </View>
              </TouchableOpacity>
            </Animated.View>
          </View>

          <View style={styles.section}>{renderBenefits()}</View>

          <LinearGradient
            colors={[
              "rgba(255, 215, 0, 0.22)",
              "rgba(255, 255, 255, 0.92)",
              "rgba(255, 215, 0, 0.18)",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.footerGlow}
          >
            <View style={styles.footerInnerGlow}>
              <Icon
                name="auto-awesome"
                size={16 * SCALE}
                color="#B8860B"
                style={styles.footerIcon}
              />
              <Text style={styles.footerGlowText}>{t("artDuParfum")}</Text>
            </View>
          </LinearGradient>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#101014",
  },

  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
  },

  backgroundImage: {
    position: "absolute",
    width: "100%",
    height: SCREEN_HEIGHT,
    resizeMode: "cover",
  },

  lightOverlay: {
    position: "absolute",
    width: "100%",
    height: SCREEN_HEIGHT,
    backgroundColor: "rgba(12, 10, 8, 0.12)",
  },

  gradientFallback: {
    position: "absolute",
    width: "100%",
    height: SCREEN_HEIGHT,
    backgroundColor: "#15120F",
  },

  scrollContent: {
    flexGrow: 1,
    paddingBottom: 25 * SCALE,
    paddingHorizontal: 18 * SCALE,
    paddingTop: 12 * SCALE,
  },

  // EN-TÊTE
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 18 * SCALE,
    marginTop: 8 * SCALE,
    backgroundColor: "rgba(16, 14, 12, 0.78)",
    paddingHorizontal: 16 * SCALE,
    borderRadius: 20 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(198, 161, 107, 0.55)",
    shadowColor: "#C6A16B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 5,
  },

  logoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14 * SCALE,
  },

  logo: {
    width: 48 * SCALE,
    height: 48 * SCALE,
    borderRadius: 24 * SCALE,
    backgroundColor: "#F5EBDD",
    borderWidth: 1.5,
    borderColor: "#D5B77B",
  },

  logoPlaceholder: {
    width: 48 * SCALE,
    height: 48 * SCALE,
    borderRadius: 24 * SCALE,
    backgroundColor: "#E8D5AF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#C6A16B",
  },

  appInfo: {
    flexShrink: 1,
  },

  appTitle: {
    fontSize: 21 * SCALE,
    fontWeight: "900",
    color: "#E8CC96",
    letterSpacing: 1.4,
    textShadowColor: "rgba(198, 161, 107, 0.45)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },

  appSubtitle: {
    fontSize: 11 * SCALE,
    color: "#F2E6D1",
    marginTop: 4 * SCALE,
    fontWeight: "500",
    letterSpacing: 0.8,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10 * SCALE,
  },

  profileButton: {
    width: 42 * SCALE,
    height: 42 * SCALE,
    borderRadius: 21 * SCALE,
    backgroundColor: "rgba(198, 161, 107, 0.18)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#C6A16B",
  },

  logoutButton: {
    width: 42 * SCALE,
    height: 42 * SCALE,
    borderRadius: 21 * SCALE,
    backgroundColor: "rgba(198, 161, 107, 0.18)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#C6A16B",
  },

  // BIENVENUE
  welcomeBadge: {
    backgroundColor: "rgba(20, 17, 13, 0.88)",
    borderRadius: 15 * SCALE,
    paddingVertical: 13 * SCALE,
    paddingHorizontal: 18 * SCALE,
    marginBottom: 62 * SCALE,
    borderWidth: 1,
    borderColor: "#C6A16B",
    shadowColor: "#C6A16B",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },

  welcomeText: {
    fontSize: 15 * SCALE,
    color: "#E8CC96",
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 0.5,
  },

  // CARROUSEL PROMOTIONNEL
  promoWrapper: {
    marginTop: -38 * SCALE,
    marginBottom: 18 * SCALE,
    marginHorizontal: -18 * SCALE,
  },

  section: {
    marginBottom: 13 * SCALE,
  },

  // CARTES PRINCIPALES
  mainCardsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12 * SCALE,
  },

  mainCardWrapper: {
    width: "48%",
    marginBottom: 10 * SCALE,
  },

  mainCard: {
    borderRadius: 19 * SCALE,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(220, 185, 120, 0.8)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 7,
  },

  mainCardGradient: {
    padding: 16 * SCALE,
    borderRadius: 19 * SCALE,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 140 * SCALE,
    borderWidth: 0.5,
    borderColor: "rgba(255, 235, 190, 0.25)",
  },

  iconContainer: {
    width: 48 * SCALE,
    height: 48 * SCALE,
    borderRadius: 24 * SCALE,
    backgroundColor: "rgba(198, 161, 107, 0.22)",
    borderWidth: 1,
    borderColor: "#D6B77C",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 11 * SCALE,
  },

  mainCardTitle: {
    fontSize: 13 * SCALE,
    fontWeight: "900",
    color: "#F5DDAA",
    marginBottom: 6 * SCALE,
    textAlign: "center",
    lineHeight: 17 * SCALE,
    letterSpacing: 0.5,
    textShadowColor: "rgba(0, 0, 0, 0.7)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },

  mainCardSubtitle: {
    fontSize: 10 * SCALE,
    color: "#F5EBDD",
    textAlign: "center",
    lineHeight: 15 * SCALE,
    fontWeight: "500",
  },

  // SUIVI DES COMMANDES
  orderCard: {
    borderRadius: 18 * SCALE,
    overflow: "hidden",
    backgroundColor: "rgba(19, 17, 14, 0.92)",
    borderWidth: 1,
    borderColor: "rgba(198, 161, 107, 0.75)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 9,
    elevation: 5,
  },

  orderCardTouchable: {
    borderRadius: 18 * SCALE,
  },

  orderCardContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 17 * SCALE,
  },

  orderIconContainer: {
    width: 46 * SCALE,
    height: 46 * SCALE,
    borderRadius: 23 * SCALE,
    backgroundColor: "rgba(198, 161, 107, 0.18)",
    borderWidth: 1,
    borderColor: "#C6A16B",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15 * SCALE,
  },

  orderCardTexts: {
    flex: 1,
  },

  orderCardTitle: {
    fontSize: 15 * SCALE,
    fontWeight: "800",
    color: "#E8CC96",
    marginBottom: 5 * SCALE,
  },

  orderCardDesc: {
    fontSize: 11 * SCALE,
    color: "#E5D8C5",
    lineHeight: 17 * SCALE,
  },

  // AVANTAGES
  benefitsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12 * SCALE,
  },

  benefitItem: {
    width: "48%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(19, 17, 14, 0.91)",
    borderRadius: 15 * SCALE,
    padding: 10 * SCALE,
    marginBottom: 9 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(198, 161, 107, 0.65)",
  },

  benefitIconContainer: {
    width: 34 * SCALE,
    height: 34 * SCALE,
    borderRadius: 17 * SCALE,
    backgroundColor: "rgba(198, 161, 107, 0.2)",
    borderWidth: 1,
    borderColor: "#C6A16B",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10 * SCALE,
  },

  benefitText: {
    fontSize: 11 * SCALE,
    color: "#E8CC96",
    fontWeight: "700",
    flex: 1,
    lineHeight: 16 * SCALE,
  },

  // SIGNATURE MISSODORA
  footerGlow: {
    borderRadius: 18 * SCALE,
    marginTop: 12 * SCALE,
    padding: 1.5,
    backgroundColor: "#C6A16B",
    shadowColor: "#D6B77C",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },

  footerInnerGlow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#17130F",
    borderRadius: 17 * SCALE,
    paddingVertical: 17 * SCALE,
    paddingHorizontal: 18 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(198, 161, 107, 0.6)",
  },

  footerIcon: {
    marginRight: 8 * SCALE,
  },

  footerGlowText: {
    fontSize: 13 * SCALE,
    color: "#E8CC96",
    textAlign: "center",
    lineHeight: 18 * SCALE,
    fontWeight: "900",
    letterSpacing: 1,
    textShadowColor: "rgba(198, 161, 107, 0.4)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 5,
  },
});
