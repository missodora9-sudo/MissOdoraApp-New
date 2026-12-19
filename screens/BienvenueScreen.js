import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Animated,
  Easing,
  Dimensions,
  StatusBar,
  Alert,
  Linking,
  ScrollView,
} from "react-native";
import { useAuth } from "../context/AuthContext";
import { LanguageContext } from "../context/LanguageContext";
import { LinearGradient } from "expo-linear-gradient";
import Icon from "react-native-vector-icons/MaterialIcons";
import BrandButton from "../src/ui/BrandButton";
import { brandConfig } from "../src/ui/theme";
import { useAppTranslation } from "../hooks/useAppTranslation";

const { width, height } = Dimensions.get("window");
const SCALE = Math.min(width / 430, height / 900, 0.75);

const LOGO_URL =
  "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/MissOdoraLogo.png";
const DUBAI_BG_URL =
  "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/fond6.png";
const SONIA_PHOTO_URL =
  "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/sonia-bouhouta.jpg";
const PRIVACY_POLICY_URL = "https://missodora9-sudo.github.io/missodora-legal/";
const TERMS_OF_SERVICE_URL =
  "https://missodora9-sudo.github.io/missodora-legal/terms.html";

const Particle = ({ size, color, duration, delay, startX, startY }) => {
  const opacityValue = useRef(new Animated.Value(0)).current;
  const positionValue = useRef(
    new Animated.ValueXY({ x: startX, y: startY }),
  ).current;
  const scaleValue = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animate = () => {
      Animated.parallel([
        Animated.sequence([
          Animated.timing(opacityValue, {
            toValue: 0.8,
            duration: duration * 0.3,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(opacityValue, {
            toValue: 0,
            duration: duration * 0.7,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(positionValue, {
          toValue: {
            x: startX + (Math.random() - 0.5) * 100,
            y: startY - 200 - Math.random() * 100,
          },
          duration,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(scaleValue, {
            toValue: 1,
            duration: duration * 0.4,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(scaleValue, {
            toValue: 0.5,
            duration: duration * 0.6,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => {
        opacityValue.setValue(0);
        positionValue.setValue({ x: startX, y: startY });
        scaleValue.setValue(0.3);
        setTimeout(animate, Math.random() * 2000);
      });
    };
    const timer = setTimeout(animate, delay);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Animated.View
      style={[
        styles.particle,
        {
          width: size,
          height: size,
          backgroundColor: color,
          borderRadius: size / 2,
          opacity: opacityValue,
          transform: [
            { translateX: positionValue.x },
            { translateY: positionValue.y },
            { scale: scaleValue },
          ],
        },
      ]}
    />
  );
};

const FloatingParticles = ({ count = 12 }) => {
  const particles = Array.from({ length: count }).map((_, i) => {
    const size = 3 + Math.random() * 6;
    const colors = [
      "rgba(255, 215, 0, 0.5)",
      "rgba(255, 215, 0, 0.3)",
      "rgba(192, 192, 192, 0.4)",
      "rgba(173, 216, 230, 0.3)",
      "rgba(64, 224, 208, 0.2)",
    ];
    return (
      <Particle
        key={i}
        size={size}
        color={colors[Math.floor(Math.random() * colors.length)]}
        duration={4000 + Math.random() * 4000}
        delay={Math.random() * 6000}
        startX={Math.random() * width}
        startY={height + Math.random() * 100}
      />
    );
  });
  return <View style={StyleSheet.absoluteFill}>{particles}</View>;
};

export default function BienvenueScreen({ navigation }) {
  const { enterAppAsGuest } = useAuth();
  const { language, changeLanguage } = React.useContext(LanguageContext);
  const { t } = useAppTranslation();
  const [logoError, setLogoError] = useState(false);
  const [bgError, setBgError] = useState(false);
  const [soniaPhotoError, setSoniaPhotoError] = useState(false);
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);
  const scaleValue = useRef(new Animated.Value(1)).current;
  const rotateValue = useRef(new Animated.Value(0)).current;
  const fadeValue = useRef(new Animated.Value(0)).current;
  const slideValue = useRef(new Animated.Value(50)).current;
  const glowValue = useRef(new Animated.Value(0.2)).current;
  const creatorFadeValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const scaleAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(scaleValue, {
          toValue: 1.05,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(scaleValue, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
      ]),
    );

    const rotateAnim = Animated.loop(
      Animated.timing(rotateValue, {
        toValue: 1,
        duration: 15000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    const glowAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(glowValue, {
          toValue: 0.5,
          duration: 2000,
          useNativeDriver: false,
        }),
        Animated.timing(glowValue, {
          toValue: 0.2,
          duration: 2000,
          useNativeDriver: false,
        }),
      ]),
    );

    Animated.parallel([
      Animated.timing(fadeValue, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(slideValue, {
        toValue: 0,
        duration: 1000,
        useNativeDriver: true,
      }),
    ]).start();

    setTimeout(() => {
      Animated.timing(creatorFadeValue, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();
    }, 1200);

    scaleAnim.start();
    rotateAnim.start();
    glowAnim.start();
  }, []);

  const rotate = rotateValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const handleEnter = async () => {
    try {
      await enterAppAsGuest();
    } catch (error) {
      Alert.alert(t("guestLoginErrorTitle"), t("guestLoginErrorMessage"));
    }
  };

  const LOGO_SIZE = 60 * SCALE;
  const LOGO_IMAGE_SIZE = 50 * SCALE;

  return (
    <View style={styles.container}>
      {bgError ? (
        <LinearGradient
          colors={["#0c2461", "#1e3799", "#4a69bd"]}
          style={styles.gradientBackground}
        />
      ) : (
        <>
          <Image
            source={{ uri: DUBAI_BG_URL }}
            style={styles.backgroundImage}
            resizeMode="cover"
            onError={() => setBgError(true)}
          />
          <LinearGradient
            colors={[
              "rgba(12, 36, 97, 0.25)",
              "rgba(30, 55, 153, 0.15)",
              "transparent",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.lightOverlay}
          />
        </>
      )}

      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />
      <FloatingParticles />
      <Animated.View style={[styles.glowEffect, { opacity: glowValue }]} />
      <View style={styles.languageTopLeftContainer}>
        <TouchableOpacity
          style={styles.languagePickerButton}
          onPress={() => setShowLanguageMenu(!showLanguageMenu)}
        >
          <Icon name="language" size={16 * SCALE} color="#FFD700" />
          <Text style={styles.languagePickerText}>
            {language.toUpperCase()}
          </Text>
          <Icon
            name={showLanguageMenu ? "arrow-drop-up" : "arrow-drop-down"}
            size={20 * SCALE}
            color="#FFD700"
          />
        </TouchableOpacity>

        {showLanguageMenu && (
          <View style={styles.languageDropdown}>
            <ScrollView
              style={styles.languageScroll}
              showsVerticalScrollIndicator={true}
              nestedScrollEnabled={true}
            >
              {[
                { code: "fr", label: "🇫🇷 Français" },
                { code: "en", label: "🇬🇧 English" },
                { code: "ar", label: "🇸🇦 العربية" },
                { code: "de", label: "🇩🇪 Deutsch" },
                { code: "es", label: "🇪🇸 Español" },
                { code: "it", label: "🇮🇹 Italiano" },
                { code: "pt", label: "🇵🇹 Português" },
                { code: "ru", label: "🇷🇺 Русский" },
                { code: "tr", label: "🇹🇷 Türkçe" },
                { code: "fa", label: "🇮🇷 فارسی" },
                { code: "zh", label: "🇨🇳 中文" },
              ].map((lang) => (
                <TouchableOpacity
                  key={lang.code}
                  style={[
                    styles.languageItem,
                    language === lang.code && styles.languageItemActive,
                  ]}
                  onPress={() => {
                    changeLanguage(lang.code);
                    setShowLanguageMenu(false);
                  }}
                >
                  <Text
                    style={[
                      styles.languageItemText,
                      language === lang.code && styles.languageItemTextActive,
                    ]}
                  >
                    {lang.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      <Animated.View
        style={[
          styles.logoTopRightContainer,
          {
            transform: [{ rotate }, { scale: scaleValue }],
          },
        ]}
      >
        <View
          style={[
            styles.logoTopRightFrame,
            {
              width: LOGO_SIZE,
              height: LOGO_SIZE,
              borderRadius: LOGO_SIZE / 2,
            },
          ]}
        >
          <View
            style={[
              styles.logoTopRightInner,
              {
                width: LOGO_IMAGE_SIZE,
                height: LOGO_IMAGE_SIZE,
                borderRadius: LOGO_IMAGE_SIZE / 2,
              },
            ]}
          >
            {logoError ? (
              <View style={styles.logoTopRightPlaceholder}>
                <Icon name="spa" size={30} color="#FFD700" />
              </View>
            ) : (
              <Image
                source={{ uri: LOGO_URL }}
                style={[
                  styles.logoTopRightImage,
                  {
                    width: LOGO_IMAGE_SIZE,
                    height: LOGO_IMAGE_SIZE,
                    borderRadius: LOGO_IMAGE_SIZE / 2,
                  },
                ]}
                resizeMode="cover"
                onError={() => setLogoError(true)}
              />
            )}
          </View>
        </View>
      </Animated.View>

      <Animated.View
        style={[
          styles.content,
          { opacity: fadeValue, transform: [{ translateY: slideValue }] },
        ]}
      >
        <View style={styles.titleContainer}>
          <Text style={styles.smallTitle}>{t("welcomeTo")}</Text>
          <Text style={styles.mainTitle}>{t("appName")}</Text>
          <Text style={styles.subtitle}>{t("excellenceInPerfumes")}</Text>
        </View>

        <View style={styles.buttonContainer}>
          {brandConfig.enabled ? (
            <>
              <BrandButton
                title={t("createAccount")}
                variant="gold"
                onPress={() => navigation.navigate("Register")}
                style={styles.buttonWrapper}
                left={<Icon name="person-add" size={18} color="#0c2461" />}
                right={<Icon name="arrow-forward" size={16} color="#0c2461" />}
              />
              <BrandButton
                title={t("login")}
                variant="blue"
                onPress={() => navigation.navigate("Login")}
                style={styles.buttonWrapper}
                left={<Icon name="login" size={18} color="#FFD700" />}
                right={<Icon name="arrow-forward" size={16} color="#FFD700" />}
                textStyle={{ color: "#FFD700" }}
              />
              <BrandButton
                title={t("exploreAsGuest")}
                variant="blue"
                onPress={handleEnter}
                style={styles.buttonWrapper}
                left={<Icon name="explore" size={18} color="#fff" />}
                right={<Icon name="arrow-forward" size={16} color="#fff" />}
              />
            </>
          ) : (
            <>
              <TouchableOpacity
                style={styles.buttonWrapper}
                onPress={() => navigation.navigate("Register")}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={["#FFD700", "#FFC400", "#D4AF37"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.gradientButton}
                >
                  <Icon
                    name="person-add"
                    size={18}
                    color="#0c2461"
                    style={styles.buttonIcon}
                  />
                  <Text style={styles.buttonText}>{t("createAccount")}</Text>
                  <Icon name="arrow-forward" size={16} color="#0c2461" />
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.buttonWrapper}
                onPress={() => navigation.navigate("Login")}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={["#0c2461", "#1e3799", "#4a69bd"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.gradientButton}
                >
                  <Icon
                    name="login"
                    size={18}
                    color="#FFD700"
                    style={styles.buttonIcon}
                  />
                  <Text style={[styles.buttonText, { color: "#FFD700" }]}>
                    {t("login")}
                  </Text>
                  <Icon name="arrow-forward" size={16} color="#FFD700" />
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.buttonWrapper}
                onPress={handleEnter}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={["#0c2461", "#FFD700"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.gradientButton}
                >
                  <Icon
                    name="explore"
                    size={18}
                    color="#fff"
                    style={styles.buttonIcon}
                  />
                  <Text style={[styles.buttonText, { color: "#fff" }]}>
                    {t("exploreAsGuest")}
                  </Text>
                  <Icon name="arrow-forward" size={16} color="#fff" />
                </LinearGradient>
              </TouchableOpacity>
            </>
          )}
        </View>

        <Animated.View
          style={[
            styles.creatorContainer,
            {
              opacity: creatorFadeValue,
              transform: [
                {
                  translateY: creatorFadeValue.interpolate({
                    inputRange: [0, 1],
                    outputRange: [15, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.creatorContent}>
            <View style={styles.photoContainer}>
              {soniaPhotoError ? (
                <View style={styles.photoPlaceholder}>
                  <Icon name="person" size={22} color="#FFD700" />
                </View>
              ) : (
                <Image
                  source={{ uri: SONIA_PHOTO_URL }}
                  style={styles.creatorPhoto}
                  resizeMode="cover"
                  onError={() => setSoniaPhotoError(true)}
                />
              )}
            </View>
            <View style={styles.creatorInfo}>
              <Text style={styles.creatorBy}>{t("developedBy")}</Text>
              <Text style={styles.creatorName}>Sonia Bouhouta</Text>
              <Text style={styles.creatorRole}>{t("fullStackDeveloper")}</Text>
            </View>
            <Icon name="star" size={16} color="#FFD700" />
          </View>
        </Animated.View>
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            <Icon name="star" size={12} color="#FFD700" /> {t("artDuParfum")}{" "}
            <Icon name="star" size={12} color="#FFD700" />
          </Text>

          {/* Liens légaux accessibles aux invités */}
          <View style={styles.legalLinksRow}>
            <TouchableOpacity
              onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
            >
              <Text style={styles.legalLinkText}>
                {t("privacyPolicy") || "Politique de confidentialité"}
              </Text>
            </TouchableOpacity>

            <Text style={styles.legalSeparator}>•</Text>

            <TouchableOpacity
              onPress={() => Linking.openURL(TERMS_OF_SERVICE_URL)}
            >
              <Text style={styles.legalLinkText}>
                {t("termsOfService") || "Conditions d'utilisation"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradientBackground: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },
  backgroundImage: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },
  lightOverlay: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },
  particle: {
    position: "absolute",
  },
  glowEffect: {
    position: "absolute",
    width: 200 * SCALE,
    height: 200 * SCALE,
    borderRadius: 100,
    backgroundColor: "rgba(255, 215, 0, 0.08)",
    top: height * 0.2,
    alignSelf: "center",
  },

  logoTopRightContainer: {
    position: "absolute",
    top: height * 0.05,
    right: width * 0.05,
    zIndex: 10,
  },
  logoTopRightFrame: {
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "rgba(255, 215, 0, 0.5)",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    shadowColor: "#FFD700",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  logoTopRightInner: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderWidth: 2,
    borderColor: "rgba(255, 215, 0, 0.4)",
    overflow: "hidden",
  },
  logoTopRightImage: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
  },
  logoTopRightPlaceholder: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
  },

  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    paddingHorizontal: 30 * SCALE,
    paddingBottom: 40 * SCALE,
  },

  titleContainer: {
    alignItems: "center",
    marginBottom: 40 * SCALE,
    marginTop: 390 * SCALE,
  },
  smallTitle: {
    fontSize: 14 * SCALE,
    color: "rgba(255, 255, 255, 0.95)",
    letterSpacing: 1.5,
    marginBottom: 8 * SCALE,
    fontWeight: "500",
    textShadowColor: "rgba(0, 0, 0, 0.6)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  mainTitle: {
    fontSize: 28 * SCALE,
    fontWeight: "700",
    color: "#FFD700",
    textAlign: "center",
    letterSpacing: 1.2,
    textShadowColor: "rgba(0, 0, 0, 0.7)",
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 6,
    marginBottom: 10 * SCALE,
  },
  subtitle: {
    fontSize: 13 * SCALE,
    color: "rgba(255, 255, 255, 0.85)",
    fontStyle: "italic",
    fontWeight: "400",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
    maxWidth: "80%",
  },

  buttonContainer: {
    width: "100%",
    alignItems: "center",
    gap: 12 * SCALE,
    marginBottom: 20 * SCALE,
  },
  buttonWrapper: {
    width: "85%",
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  gradientButton: {
    paddingVertical: 14 * SCALE,
    paddingHorizontal: 20 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  buttonIcon: {
    marginRight: 4,
  },
  buttonText: {
    fontSize: 14 * SCALE,
    fontWeight: "700",
    flex: 1,
    textAlign: "center",
    letterSpacing: 0.3,
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },

  creatorContainer: {
    width: "100%",
    marginTop: 25 * SCALE,
    paddingHorizontal: 20 * SCALE,
  },
  creatorContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12 * SCALE,
  },
  photoContainer: {
    width: 55 * SCALE,
    height: 65 * SCALE,
    borderRadius: 27.5 * SCALE,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255, 215, 0, 0.3)",
  },
  creatorPhoto: {
    width: "100%",
    height: "100%",
    borderRadius: 27.5 * SCALE,
  },
  photoPlaceholder: {
    width: "100%",
    height: "100%",
    borderRadius: 27.5 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255, 215, 0, 0.15)",
  },
  creatorInfo: {
    flex: 1,
    maxWidth: "65%",
  },
  creatorBy: {
    fontSize: 11 * SCALE,
    color: "rgba(255, 255, 255, 0.9)",
    marginBottom: 1,
    fontWeight: "400",
    textShadowColor: "rgba(0, 0, 0, 0.4)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  creatorName: {
    fontSize: 14 * SCALE,
    fontWeight: "600",
    color: "#FFD700",
    marginBottom: 2,
    textShadowColor: "rgba(0, 0, 0, 0.4)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  creatorRole: {
    fontSize: 10 * SCALE,
    color: "rgba(255, 255, 255, 0.8)",
    fontStyle: "italic",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  languageTopLeftContainer: {
    position: "absolute",
    top: height * 0.22, // juste sous "MissOdora DUBAI"
    left: width * 0.05,
    zIndex: 20,
    alignItems: "flex-start",
  },
  languagePickerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8 * SCALE,
    paddingHorizontal: 16 * SCALE,
    paddingVertical: 8 * SCALE,
    borderRadius: 12 * SCALE,
    backgroundColor: "rgba(12, 36, 97, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.4)",
  },
  languagePickerText: {
    fontSize: 13 * SCALE,
    fontWeight: "700",
    color: "#FFD700",
    letterSpacing: 0.5,
  },
  languageDropdown: {
    marginTop: 6 * SCALE,
    backgroundColor: "rgba(12, 36, 97, 0.95)",
    borderRadius: 12 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(255, 215, 0, 0.4)",
    overflow: "hidden",
    minWidth: 200 * SCALE,
    maxHeight: 320 * SCALE,
  },
  languageScroll: {
    // ← AJOUT
    maxHeight: 300 * SCALE,
  },
  languageItem: {
    paddingHorizontal: 16 * SCALE,
    paddingVertical: 10 * SCALE,
    borderBottomWidth: 0.5,
    borderBottomColor: "rgba(255, 215, 0, 0.15)",
  },
  languageItemActive: {
    backgroundColor: "rgba(255, 215, 0, 0.2)",
  },
  languageItemText: {
    fontSize: 13 * SCALE,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  languageItemTextActive: {
    color: "#FFD700",
    fontWeight: "800",
  },
  footer: {
    marginTop: 20 * SCALE,
    padding: 10 * SCALE,
    width: "100%",
  },
  footerText: {
    fontSize: 15 * SCALE,
    color: "#FFD700",
    textAlign: "center",
    fontWeight: "600",
    letterSpacing: 0.8,
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  legalLinksRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10 * SCALE,
    flexWrap: "wrap",
    gap: 8,
  },
  legalLinkText: {
    fontSize: 14 * SCALE,
    color: "#FFD700",
    fontWeight: "600",
    textDecorationLine: "underline",
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  legalSeparator: {
    fontSize: 11 * SCALE,
    color: "rgba(255, 255, 255, 0.6)",
  },
});
