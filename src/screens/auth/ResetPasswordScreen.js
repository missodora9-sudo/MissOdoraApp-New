import React, { useState } from 'react';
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
} from 'react-native';
import { useAuth } from '../../../context/AuthContext';

export default function ResetPasswordScreen({ navigation }) {
  const { sendPasswordResetEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleResetPassword = async () => {
    console.log("🔍 Étape 1 - Bouton cliqué, email:", email);

    if (!email) {
      console.log("❌ Étape 2 - Email vide");
      Alert.alert('Erreur', 'Veuillez saisir votre email.');
      return;
    }

    // Validation email simple
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      console.log("❌ Étape 2b - Email invalide:", email);
      Alert.alert('Erreur', 'Veuillez saisir une adresse email valide.');
      return;
    }

    console.log("✅ Étape 3 - Email valide, début envoi");
    setLoading(true);

    try {
      console.log("🔍 Étape 4 - Appel via AuthContext...");
      await sendPasswordResetEmail(email.trim());
      console.log("✅ Étape 5 - Email envoyé avec succès");

      Alert.alert(
        'Email envoyé 📧',
        `Un lien a été envoyé à : ${email}\n\nVérifiez vos spams.`,
        [{ text: 'Compris', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      console.log("❌ Erreur lors de l'envoi:", err.message || err);
      Alert.alert(
        'Erreur',
        `Impossible d'envoyer le lien de réinitialisation.\n${err.message || ''}`
      );
    } finally {
      console.log("🔍 Étape 6 - Fin du processus");
      setLoading(false);
    }
  };

  return (
    <ImageBackground 
      source={require('../../../assets/bg-gradient.jpg')}
      style={styles.bg} 
      imageStyle={{ opacity: 0.9 }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.card}>
            <Text style={styles.title}>Réinitialiser le mot de passe</Text>
            <Text style={styles.subtitle}>
              Entrez votre email pour recevoir un lien de réinitialisation
            </Text>

            <TextInput
              placeholder="Votre email"
              value={email}
              onChangeText={setEmail}
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              editable={!loading}
            />

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleResetPassword}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Envoyer le lien de réinitialisation</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={() => navigation.goBack()}
              disabled={loading}
            >
              <Text style={[styles.buttonText, styles.cancelButtonText]}>Annuler / Retour</Text>
            </TouchableOpacity>

            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                💡 Astuce : Les emails de réinitialisation peuvent arriver dans les courriers indésirables. Vérifiez ce dossier !
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  container: { padding: 24, justifyContent: 'center', flexGrow: 1 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#374151',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    marginBottom: 16,
    backgroundColor: '#fff',
  },
  button: {
    backgroundColor: '#111827',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  cancelButton: { backgroundColor: '#f3f4f6', marginTop: 10 },
  cancelButtonText: { color: '#111827' },
  infoBox: { backgroundColor: '#f0f9ff', borderLeftWidth: 4, borderLeftColor: '#0ea5e9', padding: 12, borderRadius: 8, marginTop: 20 },
  infoText: { color: '#0369a1', fontSize: 13, lineHeight: 18 },
});
