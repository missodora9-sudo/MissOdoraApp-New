import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Animated,
  Easing,
  Dimensions,
  Platform,
} from "react-native";
import { useAuth } from "../context/AuthContext";
import { LinearGradient } from "expo-linear-gradient";

const { width, height } = Dimensions.get("window");

// RATIO RESPONSIVE GLOBAL
const SCALE = width / 390; // iPhone 12 width = 390px

// Composant particule flottante
const Particle = ({ size, color, duration, delay, startX, startY }) => {
  const opacityValue = useRef(new Animated.Value(0)).current;
  const positionValue = useRef(new Animated.ValueXY({ x: startX, y: startY }))
    .current;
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

// Générateur de particules
const FloatingParticles = ({ count = 12 }) => {
  const particles = Array.from({ length: count }).map((_, i) => {
    const size = 5 + Math.random() * 10;
    const colors = [
      "rgba(255,182,193,0.6)",
      "rgba(147,112,219,0.5)",
      "rgba(255,215,0,0.4)",
      "rgba(173,216,230,0.5)",
      "rgba(152,251,152,0.4)",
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

  const scaleValue = useRef(new Animated.Value(1)).current;
  const rotateValue = useRef(new Animated.Value(0)).current;
  const fadeValue = useRef(new Animated.Value(0)).current;
  const slideValue = useRef(new Animated.Value(50)).current;
  const glowValue = useRef(new Animated.Value(0.5)).current;
  const creatorFadeValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const scaleAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(scaleValue, {
          toValue: 1.08,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(scaleValue, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    );

    const rotateAnim = Animated.loop(
      Animated.timing(rotateValue, {
        toValue: 1,
        duration: 15000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const glowAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(glowValue, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: false,
        }),
        Animated.timing(glowValue, {
          toValue: 0.5,
          duration: 1500,
          useNativeDriver: false,
        }),
      ])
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

  const handleEnter = () => {
    enterAppAsGuest();
  };

  // LOGO DIMENSIONS RESPONSIVES
  const LOGO_OUTER = 220 * SCALE;
  const LOGO_MIDDLE = 200 * SCALE;
  const LOGO_INNER = 160 * SCALE;

  return (
    <LinearGradient
      colors={["#f8f9fa", "#e9ecef", "#f8f9fa"]}
      style={styles.container}
    >
      <FloatingParticles />

      <Animated.View style={[styles.glowEffect, { opacity: glowValue }]} />

      <Animated.View
        style={[
          styles.content,
          { opacity: fadeValue, transform: [{ translateY: slideValue }] },
        ]}
      >
        <View
          style={[
            styles.logoOuterContainer,
            { width: LOGO_OUTER, height: LOGO_OUTER, borderRadius: LOGO_OUTER },
          ]}
        >
          <Animated.View
            style={[
              styles.logoMiddleContainer,
              {
                width: LOGO_MIDDLE,
                height: LOGO_MIDDLE,
                borderRadius: LOGO_MIDDLE,
                transform: [{ rotate }],
              },
            ]}
          >
            <View
              style={[
                styles.logoInnerContainer,
                {
                  width: LOGO_INNER,
                  height: LOGO_INNER,
                  borderRadius: LOGO_INNER,
                },
              ]}
            >
              <Animated.Image
                source={require("../assets/MissOdoraLogo.png")}
                resizeMode="contain"
                style={{
                  width: LOGO_INNER * 0.75,
                  height: LOGO_INNER * 0.75,
                  transform: [{ scale: scaleValue }],
                }}
              />
            </View>
          </Animated.View>
        </View>

        <Text style={styles.title}>Bienvenue chez MissOdora</Text>
        <Text style={styles.subtitle}>
          Découvrez l'univers des parfums d'exception
        </Text>

        {/* Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.button}
            onPress={() => navigation.navigate("Register")}
          >
            <LinearGradient
              colors={["#667eea", "#764ba2"]}
              style={styles.gradientButton}
            >
              <Text style={styles.buttonText}>Créer un compte</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.button}
            onPress={() => navigation.navigate("Login")}
          >
            <LinearGradient
              colors={["#f093fb", "#f5576c"]}
              style={styles.gradientButton}
            >
              <Text style={styles.buttonText}>Se connecter</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={handleEnter}>
            <LinearGradient
              colors={["#4facfe", "#00f2fe"]}
              style={styles.gradientButton}
            >
              <Text style={styles.buttonText}>Explorer en invité</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Créatrice */}
        <Animated.View
          style={[
            styles.creatorContainer,
            {
              opacity: creatorFadeValue,
              transform: [
                {
                  translateY: creatorFadeValue.interpolate({
                    inputRange: [0, 1],
                    outputRange: [20, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.creatorContent}>
            <View style={styles.photoContainer}>
              <Image
                source={require("../assets/sonia-bouhouta.jpg")}
                style={styles.creatorPhoto}
                resizeMode="cover"
              />
            </View>
            <View style={styles.creatorInfo}>
              <Text style={styles.creatorBy}>Développé par</Text>
              <Text style={styles.creatorName}>Sonia Bouhouta</Text>
            </View>
          </View>
        </Animated.View>
      </Animated.View>
    </LinearGradient>
  );
}

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 25 * SCALE,
    justifyContent: "center",
    alignItems: "center",
  },

  content: { alignItems: "center", width: "100%" },

  particle: { position: "absolute" },

  glowEffect: {
    position: "absolute",
    width: 260 * SCALE,
    height: 260 * SCALE,
    borderRadius: 200,
    backgroundColor: "rgba(255, 107, 139, 0.1)",
    top: height * 0.16,
  },

  // LOGO
  logoOuterContainer: {
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.8)",
    backgroundColor: "white",
    marginBottom: 20 * SCALE,
  },

  logoMiddleContainer: {
    borderWidth: 3,
    borderColor: "transparent",
    borderLeftColor: "#FF6B8B",
    borderRightColor: "#667eea",
    borderTopColor: "#4facfe",
    borderBottomColor: "#f093fb",
    justifyContent: "center",
    alignItems: "center",
  },

  logoInnerContainer: {
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },

  logo: { width: "80%", height: "80%" },

  // Textes
  title: {
    fontSize: 28 * SCALE,
    fontWeight: "800",
    marginTop: 10 * SCALE,
    marginBottom: 8 * SCALE,
    textAlign: "center",
    color: "#2d3748",
  },

  subtitle: {
    fontSize: 15 * SCALE,
    textAlign: "center",
    color: "#718096",
    marginBottom: 30 * SCALE,
  },

  // Buttons
  buttonContainer: { width: "100%", alignItems: "center" },

  button: {
    width: "85%",
    marginBottom: 14 * SCALE,
    borderRadius: 25,
    overflow: "hidden",
  },

  gradientButton: {
    paddingVertical: 14 * SCALE,
    justifyContent: "center",
    alignItems: "center",
  },

  buttonText: {
    color: "white",
    fontSize: 17 * SCALE,
    fontWeight: "700",
  },

  // Créatrice
  creatorContainer: {
    marginTop: 25 * SCALE,
    padding: 14 * SCALE,
    borderRadius: 18,
    backgroundColor: "white",
    elevation: 3,
  },

  creatorContent: { flexDirection: "row", alignItems: "center" },

  photoContainer: {
    width: 60 * SCALE,
    height: 60 * SCALE,
    borderRadius: 40,
    overflow: "hidden",
    marginRight: 12,
  },

  creatorPhoto: { width: "100%", height: "100%" },

  creatorBy: { fontSize: 12 * SCALE, color: "#718096" },

  creatorName: {
    fontSize: 15 * SCALE,
    fontWeight: "700",
    color: "#2d3748",
  },
});
