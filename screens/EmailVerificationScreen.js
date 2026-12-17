
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";

export default function EmailVerificationScreen() {
  const {
    user,
    envoyerVerificationEmail,
    confirmerVerificationEmail,
  } = useAuth();

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const initialSendRef = useRef(false);

  const email = user?.email || "";

  // Envoi automatique du premier code
  useEffect(() => {
    if (initialSendRef.current) return;

    initialSendRef.current = true;

    const sendCode = async () => {
      try {
        const result = await envoyerVerificationEmail();

        if (result?.alreadyVerified) {
          setMessage("Votre adresse email est déjà vérifiée.");
        } else {
          setMessage("Un code de vérification vient de vous être envoyé.");
        }
      } catch (e) {
        setError(e.message || "Impossible d'envoyer le code.");
      } finally {
        setSending(false);
      }
    };

    sendCode();
  }, []);

 const handleConfirm = async () => {
  if (!/^\d{6}$/.test(code.trim())) {
    setError("Veuillez saisir les 6 chiffres du code reçu.");
    return;
  }

  try {
    setLoading(true);
    setError("");
    setMessage("");

    await confirmerVerificationEmail(code.trim());

    setMessage("Votre adresse email a été vérifiée avec succès.");

    // AppStack doit maintenant réafficher l'application
    // et permettre la reprise du paiement.
  } catch (e) {
    setError(e.message || "Code incorrect ou expiré.");
    setLoading(false);
  }
};


  const handleResend = async () => {
    try {
      setSending(true);
      setError("");
      setMessage("");

      const result = await envoyerVerificationEmail();

      if (result?.alreadyVerified) {
        setMessage("Votre adresse email est déjà vérifiée.");
      } else {
        setMessage("Un nouveau code vient de vous être envoyé.");
      }
    } catch (e) {
      setError(e.message || "Impossible de renvoyer le code.");
    } finally {
      setSending(false);
    }
  };

  return (
    <LinearGradient
      colors={["#0c0f2e", "#172653", "#0c0f2e"]}
      style={styles.background}
    >
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.card}>
              <View style={styles.iconCircle}>
                <Ionicons name="mail-outline" size={38} color="#D8B46A" />
              </View>

              <Text style={styles.title}>Vérification de votre email</Text>

              <Text style={styles.description}>
                Pour sécuriser votre compte MissOdora, nous devons vérifier
                votre adresse email avant de poursuivre.
              </Text>

              <Text style={styles.email}>{email}</Text>

              <Text style={styles.instruction}>
                Saisissez le code à 6 chiffres reçu dans votre boîte mail.
              </Text>

              <TextInput
                style={styles.codeInput}
                value={code}
                onChangeText={(value) =>
                  setCode(value.replace(/[^0-9]/g, "").slice(0, 6))
                }
                placeholder="000000"
                placeholderTextColor="#999"
                keyboardType="number-pad"
                maxLength={6}
                textAlign="center"
                editable={!loading}
              />

              {error ? <Text style={styles.error}>{error}</Text> : null}

              {message ? (
                <Text style={styles.message}>{message}</Text>
              ) : null}

              <TouchableOpacity
                style={[
                  styles.button,
                  (loading || code.length !== 6) && styles.disabledButton,
                ]}
                onPress={handleConfirm}
                disabled={loading || code.length !== 6}
              >
                {loading ? (
                  <ActivityIndicator color="#0c0f2e" />
                ) : (
                  <Text style={styles.buttonText}>
                    Vérifier mon adresse
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.resendButton}
                onPress={handleResend}
                disabled={sending || loading}
              >
                {sending ? (
                  <ActivityIndicator color="#D8B46A" />
                ) : (
                  <Text style={styles.resendText}>
                    Recevoir un nouveau code
                  </Text>
                )}
              </TouchableOpacity>

              <Text style={styles.help}>
                Pensez à vérifier vos courriers indésirables (spams).
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 22,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 24,
    alignItems: "center",
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#0c0f2e",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: {
    color: "#0c0f2e",
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 14,
  },
  description: {
    color: "#555",
    textAlign: "center",
    lineHeight: 22,
  },
  email: {
    color: "#A27B35",
    fontWeight: "800",
    marginTop: 14,
    marginBottom: 18,
    textAlign: "center",
  },
  instruction: {
    color: "#333",
    textAlign: "center",
    marginBottom: 14,
  },
  codeInput: {
    width: "100%",
    borderWidth: 1.5,
    borderColor: "#D8B46A",
    borderRadius: 12,
    padding: 15,
    fontSize: 27,
    fontWeight: "800",
    letterSpacing: 10,
    color: "#0c0f2e",
    marginBottom: 14,
  },
  button: {
    width: "100%",
    backgroundColor: "#D8B46A",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginTop: 8,
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonText: {
    color: "#0c0f2e",
    fontWeight: "800",
    fontSize: 16,
  },
  resendButton: {
    padding: 16,
    alignItems: "center",
  },
  resendText: {
    color: "#A27B35",
    fontWeight: "700",
  },
  error: {
    color: "#C62828",
    textAlign: "center",
    marginBottom: 8,
  },
  message: {
    color: "#287A45",
    textAlign: "center",
    marginBottom: 8,
  },
  help: {
    color: "#777",
    fontSize: 12,
    textAlign: "center",
    marginTop: 8,
  },
});
