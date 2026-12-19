import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ImageBackground,
  Dimensions,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../../context/AuthContext";
import { LinearGradient } from "expo-linear-gradient";
import { useAppTranslation } from "../../../hooks/useAppTranslation";
import { SafeAreaView } from "react-native-safe-area-context";
import BrandButton from "../../ui/BrandButton";
import { brandConfig } from "../../ui/theme";

const { width, height } = Dimensions.get("window");
const SCALE = Math.min(width / 390, height / 844);

const getImage = (nomFichier) => {
  return `https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/${nomFichier}.png`;
};

export default function ResetPasswordScreen({ navigation }) {
  const { t } = useAppTranslation();
  const { sendPasswordResetEmail } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState("");

  const missodoraImages = {
    bg: getImage("dubai-burj-khalifa"),
    logo: getImage("MissOdoraLogo"),
  };

  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      setEmailError(t("emailRequired"));
      return false;
    }
    if (!emailRegex.test(email)) {
      setEmailError(t("emailInvalid"));
      return false;
    }
    setEmailError("");
    return true;
  };

  const handleResetPassword = async () => {
    if (!validateEmail(email)) {
      return;
    }

    setLoading(true);

    try {
      await sendPasswordResetEmail(email.trim());

      Alert.alert(
        t("emailSentSuccess"),
        `${t("resetEmailSent")}\n${email}\n\n${t("checkInbox")}`,
        [
          {
            text: t("backToLogin"),
            onPress: () => navigation.navigate("Login"),
          },
          {
            text: t("ok"),
            style: "default",
          },
        ],
      );
    } catch (err) {
      let errorMessage = t("genericError");

      if (err?.code === "auth/user-not-found") {
        errorMessage = t("userNotFound");
      } else if (err?.code === "auth/invalid-email") {
        errorMessage = t("invalidEmail");
      } else if (err?.code === "auth/too-many-requests") {
        errorMessage = t("tooManyRequests");
      } else if (err?.message) {
        errorMessage = err.message;
      }

      Alert.alert(t("error"), errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground
      source={{ uri: missodoraImages.bg }}
      style={styles.bg}
      resizeMode="cover"
    >
      <LinearGradient
        colors={["rgba(0, 0, 0, 0.5)", "rgba(0, 0, 0, 0.7)"]}
        style={styles.overlayDark}
      >
        <LinearGradient
          colors={["rgba(255, 248, 235, 0.92)", "rgba(255, 240, 220, 0.88)"]}
          style={styles.overlayLight}
        >
          <SafeAreaView
            style={styles.safeArea}
            edges={["top", "left", "right"]}
          >
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              style={styles.keyboardView}
              keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
            >
              <ScrollView
                contentContainerStyle={styles.scrollContainer}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.header}>
                  <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={styles.backButton}
                  >
                    <Ionicons
                      name="arrow-back"
                      size={26 * SCALE}
                      color="#C9A86A"
                    />
                  </TouchableOpacity>

                  <Image
                    source={{ uri: missodoraImages.logo }}
                    style={styles.logo}
                    resizeMode="contain"
                  />

                  <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={styles.cancelButton}
                  >
                    <Text style={styles.cancelText}>{t("cancel")}</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.card}>
                  <View style={styles.headerCard}>
                    <View style={styles.iconContainer}>
                      <LinearGradient
                        colors={["#C9A86A", "#D4B483"]}
                        style={styles.iconCircle}
                      >
                        <Ionicons
                          name="key-outline"
                          size={32 * SCALE}
                          color="#FFF"
                        />
                      </LinearGradient>
                    </View>

                    <Text style={styles.title}>{t("resetPasswordTitle")}</Text>

                    <LinearGradient
                      colors={[
                        "rgba(201, 168, 106, 0.9)",
                        "rgba(212, 180, 131, 0.8)",
                      ]}
                      style={styles.brandContainer}
                    >
                      <Text style={styles.brandText}>{t("appSubtitle")}</Text>
                    </LinearGradient>

                    <Text style={styles.subtitle}>
                      {t("resetPasswordDescription")}
                    </Text>
                  </View>

                  <View style={styles.formContainer}>
                    <View style={styles.inputContainer}>
                      <Ionicons
                        name="mail-outline"
                        size={22 * SCALE}
                        color="#C9A86A"
                        style={styles.inputIcon}
                      />
                      <TextInput
                        placeholder={t("email")}
                        placeholderTextColor="#999"
                        value={email}
                        onChangeText={(text) => {
                          setEmail(text);
                          if (emailError) validateEmail(text);
                        }}
                        style={[styles.input, emailError && styles.inputError]}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoComplete="email"
                        autoCorrect={false}
                        editable={!loading}
                        returnKeyType="send"
                        onSubmitEditing={handleResetPassword}
                      />
                    </View>

                    {emailError ? (
                      <View style={styles.errorContainer}>
                        <Ionicons
                          name="alert-circle"
                          size={16 * SCALE}
                          color="#FF6B6B"
                        />
                        <Text style={styles.errorText}>{emailError}</Text>
                      </View>
                    ) : null}

                    {brandConfig.enabled ? (
                      <BrandButton
                        title={t("sendResetLink")}
                        variant="gold"
                        onPress={handleResetPassword}
                        disabled={loading}
                        style={[
                          styles.sendButton,
                          loading && styles.sendButtonDisabled,
                        ]}
                        left={
                          <Ionicons
                            name="paper-plane-outline"
                            size={22 * SCALE}
                            color="#FFF"
                          />
                        }
                      />
                    ) : (
                      <TouchableOpacity
                        style={[
                          styles.sendButton,
                          loading && styles.sendButtonDisabled,
                        ]}
                        onPress={handleResetPassword}
                        disabled={loading}
                      >
                        <LinearGradient
                          colors={["#C9A86A", "#D4B483"]}
                          style={styles.sendButtonGradient}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                        >
                          {loading ? (
                            <ActivityIndicator color="#FFF" />
                          ) : (
                            <>
                              <Ionicons
                                name="paper-plane-outline"
                                size={22 * SCALE}
                                color="#FFF"
                              />
                              <Text style={styles.sendButtonText}>
                                {t("sendResetLink")}
                              </Text>
                            </>
                          )}
                        </LinearGradient>
                      </TouchableOpacity>
                    )}

                    {brandConfig.enabled ? (
                      <BrandButton
                        title={t("backToLogin")}
                        variant="blue"
                        onPress={() => navigation.goBack()}
                        disabled={loading}
                        style={styles.cancelActionButton}
                        right={
                          <Ionicons
                            name="arrow-forward-circle"
                            size={16 * SCALE}
                            color="#FFD700"
                          />
                        }
                        textStyle={{ color: "#FFD700" }}
                      />
                    ) : (
                      <TouchableOpacity
                        style={styles.cancelActionButton}
                        onPress={() => navigation.goBack()}
                        disabled={loading}
                      >
                        <Text style={styles.cancelActionText}>
                          {t("backToLogin")}
                        </Text>
                      </TouchableOpacity>
                    )}

                    <View style={styles.instructionsContainer}>
                      <View style={styles.instructionItem}>
                        <Ionicons
                          name="checkmark-circle"
                          size={18 * SCALE}
                          color="#34C759"
                        />
                        <Text style={styles.instructionText}>
                          {t("checkInboxStep")}
                        </Text>
                      </View>

                      <View style={styles.instructionItem}>
                        <Ionicons
                          name="mail-open-outline"
                          size={18 * SCALE}
                          color="#C9A86A"
                        />
                        <Text style={styles.instructionText}>
                          {t("clickLinkStep")}
                        </Text>
                      </View>

                      <View style={styles.instructionItem}>
                        <Ionicons
                          name="lock-closed-outline"
                          size={18 * SCALE}
                          color="#C9A86A"
                        />
                        <Text style={styles.instructionText}>
                          {t("createPasswordStep")}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.noteContainer}>
                      <Ionicons
                        name="information-circle-outline"
                        size={18 * SCALE}
                        color="#F59E0B"
                      />
                      <Text style={styles.noteText}>
                        {t("checkSpamWarning")}
                      </Text>
                    </View>

                    <View style={styles.registerLink}>
                      <Text style={styles.registerText}>{t("noAccount")}</Text>
                      <TouchableOpacity
                        onPress={() => navigation.navigate("Register")}
                      >
                        <Text style={styles.registerLinkText}>
                          {t("createAccount")}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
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
  bg: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  overlayDark: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  overlayLight: {
    flex: 1,
    backgroundColor: "rgba(255, 248, 235, 0.92)",
  },
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 10 * SCALE,
    paddingVertical: 6 * SCALE,
    justifyContent: "flex-start",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 5 * SCALE,
    paddingTop: Platform.OS === "ios" ? 10 * SCALE : 20 * SCALE,
    paddingBottom: 15 * SCALE,
    marginBottom: 5 * SCALE,
  },
  backButton: {
    padding: 8 * SCALE,
    backgroundColor: "rgba(201, 168, 106, 0.1)",
    borderRadius: 10 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.3)",
  },
  logo: {
    width: 45 * SCALE,
    height: 45 * SCALE,
  },
  cancelButton: {
    padding: 8 * SCALE,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    borderRadius: 10 * SCALE,
  },
  cancelText: {
    color: "#888",
    fontWeight: "600",
    fontSize: 14 * SCALE,
  },

  card: {
    backgroundColor: "rgba(255, 255, 255, 0.98)",
    borderRadius: 20 * SCALE,
    padding: 20 * SCALE,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 * SCALE },
    shadowOpacity: 0.1,
    shadowRadius: 12 * SCALE,
    elevation: 10,
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.2)",
    marginTop: 0,
    marginBottom: 10 * SCALE,
    minHeight: height * 0.65,
  },

  headerCard: {
    alignItems: "center",
    marginBottom: 20 * SCALE,
  },
  iconContainer: {
    marginBottom: 15 * SCALE,
  },
  iconCircle: {
    width: 70 * SCALE,
    height: 70 * SCALE,
    borderRadius: 35 * SCALE,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#C9A86A",
    shadowOffset: { width: 0, height: 4 * SCALE },
    shadowOpacity: 0.4,
    shadowRadius: 8 * SCALE,
    elevation: 6,
  },
  title: {
    fontSize: 22 * SCALE,
    fontWeight: "800",
    color: "#333",
    textAlign: "center",
    marginBottom: 10 * SCALE,
    letterSpacing: 0.5,
    lineHeight: 26 * SCALE,
  },
  brandContainer: {
    paddingHorizontal: 18 * SCALE,
    paddingVertical: 8 * SCALE,
    borderRadius: 15 * SCALE,
    marginBottom: 12 * SCALE,
    shadowColor: "#C9A86A",
    shadowOffset: { width: 0, height: 3 * SCALE },
    shadowOpacity: 0.3,
    shadowRadius: 6 * SCALE,
    elevation: 5,
  },
  brandText: {
    fontSize: 14 * SCALE,
    fontWeight: "700",
    color: "#FFF",
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 13 * SCALE,
    color: "#666",
    textAlign: "center",
    lineHeight: 18 * SCALE,
    paddingHorizontal: 10 * SCALE,
  },

  formContainer: {
    marginBottom: 10 * SCALE,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 12 * SCALE,
    borderWidth: 1,
    borderColor: "#EEE",
    paddingHorizontal: 12 * SCALE,
    marginBottom: 10 * SCALE,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  inputIcon: {
    marginRight: 10 * SCALE,
  },
  input: {
    flex: 1,
    paddingVertical: 10 * SCALE,
    fontSize: 14 * SCALE,
    color: "#333",
  },
  inputError: {
    borderColor: "#FF6B6B",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10 * SCALE,
    marginLeft: 8 * SCALE,
  },
  errorText: {
    color: "#FF6B6B",
    fontSize: 13 * SCALE,
    marginLeft: 6 * SCALE,
    fontWeight: "500",
  },

  sendButton: {
    borderRadius: 12 * SCALE,
    overflow: "hidden",
    marginBottom: 12 * SCALE,
    shadowColor: "#C9A86A",
    shadowOffset: { width: 0, height: 3 * SCALE },
    shadowOpacity: 0.4,
    shadowRadius: 6 * SCALE,
    elevation: 5,
  },
  sendButtonDisabled: {
    opacity: 0.7,
  },
  sendButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16 * SCALE,
    borderRadius: 12 * SCALE,
  },
  sendButtonText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 16 * SCALE,
    marginLeft: 8 * SCALE,
  },

  cancelActionButton: {
    alignItems: "center",
    paddingVertical: 14 * SCALE,
    marginBottom: 15 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.3)",
    borderRadius: 12 * SCALE,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
  },
  cancelActionText: {
    color: "#C9A86A",
    fontWeight: "600",
    fontSize: 14 * SCALE,
  },

  instructionsContainer: {
    backgroundColor: "rgba(249, 250, 251, 0.8)",
    borderRadius: 12 * SCALE,
    padding: 14 * SCALE,
    marginBottom: 15 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(201, 168, 106, 0.1)",
  },
  instructionItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8 * SCALE,
  },
  instructionText: {
    color: "#555",
    fontSize: 13 * SCALE,
    marginLeft: 10 * SCALE,
    flex: 1,
  },

  noteContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    padding: 12 * SCALE,
    borderRadius: 10 * SCALE,
    marginBottom: 15 * SCALE,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.2)",
  },
  noteText: {
    color: "#92400E",
    fontSize: 13 * SCALE,
    marginLeft: 8 * SCALE,
    flex: 1,
    lineHeight: 18 * SCALE,
    fontWeight: "500",
  },

  registerLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10 * SCALE,
  },
  registerText: {
    color: "#666",
    fontSize: 14 * SCALE,
  },
  registerLinkText: {
    color: "#C9A86A",
    fontWeight: "700",
    fontSize: 14 * SCALE,
    marginLeft: 5 * SCALE,
  },
});
