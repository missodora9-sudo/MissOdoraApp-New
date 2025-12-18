import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ActivityIndicator,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from "../../context/AuthContext";

const { width } = Dimensions.get('window');

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState('');
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const { login } = useAuth();
  
  // Chemin corrigé - depuis screens/auth/LoginScreen.js vers assets/
  const background = require('../../assets/bg-gradient.jpg');

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 700,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Veuillez remplir tous les champs.');
      return;
    }

    setIsLoggingIn(true);
    setError('');

    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Erreur lors de la connexion');
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Image de fond avec chemin corrigé */}
      <Image
        source={background}
        style={styles.bgImage}
        resizeMode="cover"
      />

      <KeyboardAvoidingView 
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.card, { opacity: fadeAnim }]}>
            <Text style={styles.titre}>Connexion</Text>
            <Text style={styles.subtitle}>Heureux de vous revoir 👋</Text>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {/* EMAIL */}
            <TextInput
              style={styles.input}
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            {/* MOT DE PASSE + œil 👁️ */}
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.inputPassword}
                placeholder="Mot de passe"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={24}
                  color="#555"
                />
              </TouchableOpacity>
            </View>

            {/* MOT DE PASSE OUBLIÉ */}
            <TouchableOpacity
              onPress={() => navigation.navigate('ResetPassword')}
              style={styles.forgotPasswordButton}
            >
              <Text style={styles.forgotPasswordText}>Mot de passe oublié ?</Text>
            </TouchableOpacity>

            {/* BOUTON CONNEXION */}
            <TouchableOpacity 
              style={[styles.bouton, isLoggingIn && styles.boutonDisabled]} 
              onPress={handleLogin}
              disabled={isLoggingIn}
            >
              {isLoggingIn ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.boutonTexte}>Se connecter</Text>
              )}
            </TouchableOpacity>

            {/* BOUTON ANNULER */}
            <TouchableOpacity
              style={[styles.bouton, styles.cancelButton]}
              onPress={() => navigation.goBack()}
            >
              <Text style={[styles.boutonTexte, { color: '#111' }]}>
                Annuler / Retour
              </Text>
            </TouchableOpacity>

            {/* LIEN VERS INSCRIPTION */}
            <View style={styles.lienContainer}>
              <Text style={styles.text}>Nouveau chez Miss Odora ? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text style={styles.lien}>Créer un compte</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1,
  },
  bgImage: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    opacity: 0.9,
  },
  keyboardContainer: { 
    flex: 1 
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 25,
    paddingVertical: 40,
  },
  card: {
    width: width * 0.9,
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  titre: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 6,
    color: '#333',
  },
  subtitle: {
    fontSize: 15,
    color: '#374151',
    textAlign: 'center',
    marginBottom: 20,
  },
  input: {
    height: 55,
    borderColor: '#e5e7eb',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 15,
    marginBottom: 15,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    backgroundColor: '#fff',
    marginBottom: 15,
    paddingRight: 10,
  },
  inputPassword: {
    flex: 1,
    paddingHorizontal: 15,
    fontSize: 16,
    height: 55,
  },
  eyeButton: {
    paddingHorizontal: 4,
  },
  bouton: {
    backgroundColor: '#2196F3',
    height: 55,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  boutonDisabled: {
    backgroundColor: '#ccc',
  },
  boutonTexte: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  cancelButton: { 
    backgroundColor: '#f3f4f6',
  },
  error: { 
    color: '#ef4444', 
    marginBottom: 8, 
    textAlign: 'center', 
    fontSize: 14 
  },
  lienContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
  },
  text: {
    fontSize: 16,
    color: '#666',
  },
  lien: {
    fontSize: 16,
    color: '#2196F3',
    fontWeight: '600',
    marginLeft: 6,
  },
  forgotPasswordButton: { 
    alignItems: 'flex-end', 
    marginBottom: 15 
  },
  forgotPasswordText: { 
    color: '#2196F3', 
    fontWeight: '600',
    fontSize: 14,
  },
});