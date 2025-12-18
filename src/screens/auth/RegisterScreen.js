import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  ImageBackground, Animated, KeyboardAvoidingView, Platform,
  ActivityIndicator, SafeAreaView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { useCommandes } from '../../../context/CommandesContext';

export default function RegisterScreen({ navigation, route }) {
  const { register } = useAuth();
  const { fusionnerCommandesInvité, mettreAJourCommande, ajouterCommande, rechargerCommandes } = useCommandes();
  const commande = route.params?.commande;
  const returnTo = route.params?.returnTo;

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    prenom: '',
    nom: '',
    email: '',
    telephone: '',
    adresse: '',
    ville: '',
    codePostal: '',
    password: '',
    passwordConfirm: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const successAnim = useRef(new Animated.Value(0)).current;

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // ⭐ REFS pour la navigation entre champs
  const nomRef = useRef();
  const emailRef = useRef();
  const telephoneRef = useRef();
  const villeRef = useRef();
  const codePostalRef = useRef();
  const passwordConfirmRef = useRef();

  const background = require('../../../assets/bg-gradient.jpg');

  // --- Masque téléphonique français --- 
  const phoneMask = (text) => {
    const nums = text.replace(/\D/g, '');
    let out = '';
    for (let i = 0; i < nums.length && i < 10; i += 2) {
      if (i > 0) out += ' ';
      out += nums.substring(i, i + 2);
    }
    return out;
  };

  // --- Validation des étapes ---
  const validateStep = () => {
    const e = {};
    if (step === 1) {
      if (!form.prenom.trim()) e.prenom = 'Prénom requis';
      if (!form.nom.trim()) e.nom = 'Nom requis';
      if (!form.telephone.trim()) e.telephone = 'Téléphone requis';
      if (!/^\d{2} \d{2} \d{2} \d{2} \d{2}$/.test(form.telephone)) e.telephone = 'Numéro de téléphone invalide';
      if (!form.email.trim() || !/^[\w.-]+@[\w.-]+\.[A-Za-z]{2,6}$/.test(form.email)) e.email = 'Email invalide';
    }
    if (step === 2) {
      if (!form.adresse.trim()) e.adresse = 'Adresse requise';
      if (!form.ville.trim()) e.ville = 'Ville requise';
      if (!form.codePostal.trim()) e.codePostal = 'Code postal requis';
      else if (!/^\d{5}$/.test(form.codePostal)) e.codePostal = 'Code postal invalide';
    }
    if (step === 3) {
      if (form.password.length < 8) e.password = '8 caractères minimum';
      if (form.password !== form.passwordConfirm) e.passwordConfirm = 'Les mots de passe ne correspondent pas';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const nextStep = () => { if (validateStep()) setStep(step + 1); };
  const prevStep = () => setStep(step - 1);

  // --- CORRIGÉ : Recréer la commande après inscription ---
  const recréerCommandeApresInscription = async (nouvelUserId) => {
    try {
      if (commande && commande.id) {
        console.log('🔄 RegisterScreen - Transfert commande invité vers compte:', {
          ancienId: commande.id,
          nouvelUserId: nouvelUserId
        });

        // ✅ CORRECTION : METTRE À JOUR LA COMMANDE EXISTANTE au lieu d'en créer une nouvelle
        const commandeMiseAJour = {
          ...commande,
          // ⚠️ NE PAS CHANGER L'ID - garder le même ID pour éviter la duplication
          userId: nouvelUserId, // Seulement changer l'userId
          statut: 'en_attente', // Remettre en attente pour le paiement
          dateMaj: new Date().toISOString(),
          transferredFromGuest: true,
          originalGuestOrderId: commande.id.startsWith('guest_') ? commande.id : null
        };

        console.log('✅ RegisterScreen - Commande mise à jour:', commandeMiseAJour.id);
        
        // Ajouter la commande mise à jour (avec le même ID)
        await ajouterCommande(commandeMiseAJour, nouvelUserId);
        return commandeMiseAJour;
      }
      return null;
    } catch (error) {
      console.error("❌ RegisterScreen - Erreur recréation commande:", error);
      return null;
    }
  };

  const nettoyerAncienneCommandeInvité = async () => {
    try {
      if (commande?.id && commande.id.startsWith('guest_')) {
        await mettreAJourCommande(commande.id, {
          statut: 'transférée',
          transferredTo: `CMD-${Date.now()}`
        });
      }
    } catch (error) {
      console.error("❌ RegisterScreen - Erreur nettoyage commande invité:", error);
    }
  };

  // --- CORRIGÉ : Gérer l'inscription ---
  const handleRegister = async () => {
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
        }
      );

      let commandeAFinaliser = commande;

      if (result.user?.uid) {
        console.log('🔄 RegisterScreen - Fusion commandes invité pour user:', result.user.uid);
        
        // 1. Fusionner les commandes invité
        await fusionnerCommandesInvité(result.user.uid, commande?.id);
        
        // 2. Recharger les commandes pour avoir les données fraîches
        await rechargerCommandes();
        
        // 3. Mettre à jour la commande existante au lieu d'en créer une nouvelle
        if (commande) {
          console.log('🔍 RegisterScreen - Commande avant mise à jour:', {
            id: commande.id,
            statut: commande.statut
          });
          
          commandeAFinaliser = await recréerCommandeApresInscription(result.user.uid);
          console.log('✅ RegisterScreen - Commande après mise à jour:', {
            id: commandeAFinaliser.id,
            statut: commandeAFinaliser.statut
          });
        }
      }

      Animated.sequence([
        Animated.timing(successAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(successAnim, { toValue: 0, duration: 600, delay: 1000, useNativeDriver: true }),
      ]).start(() => {
        if (returnTo === 'Paiement' && commandeAFinaliser) {
          console.log('🎯 RegisterScreen - Navigation vers Paiement avec commande:', commandeAFinaliser.id);
          navigation.replace('Paiement', { 
            commande: commandeAFinaliser,
            fromRegistration: true
          });
        } else {
          navigation.reset({ index: 0, routes: [{ name: 'Accueil' }] });
        }
      });
    } catch (err) {
      console.error("❌ RegisterScreen - Erreur inscription:", err);

      // ✅ Gestion spécifique de l'email déjà utilisé
      if (err?.code === "auth/email-already-in-use") {
        setErrors({ global: "⚠️ Cette adresse email est déjà utilisée. Essayez de vous connecter." });
      } else if (err?.message) {
        setErrors({ global: err.message });
      } else {
        setErrors({ global: "Erreur lors de l'inscription" });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground source={background} style={styles.bg} imageStyle={{ opacity: 0.9 }}>
      {/* ⭐ CORRIGÉ : keyboardVerticalOffset réduit */}
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0} // ⭐ RÉDUIT de 90 à 60
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }}>
          {/* ⭐ CORRIGÉ : Header avec meilleur espacement */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#333" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Créer un compte</Text>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={styles.cancelText}>Annuler</Text>
            </TouchableOpacity>
          </View>

          {/* ⭐ CORRIGÉ : ScrollView avec meilleur positionnement */}
          <ScrollView 
            contentContainerStyle={styles.scrollContainer}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="on-drag"
            bounces={false}
          >
            <Animated.View style={styles.card}>
              
              {commande && (
                <View style={styles.commandeInfo}>
                  <Text style={styles.commandeInfoText}>
                    Votre commande sera transférée à votre nouveau compte
                  </Text>
                </View>
              )}

              <Text style={styles.title}>Étape {step} sur 3</Text>

              {errors.global && <Text style={styles.error}>{errors.global}</Text>}

              {step === 1 && (
                <>
                  <TextInput
                    style={[styles.input, errors.prenom && styles.inputError]}
                    placeholder="Prénom *"
                    value={form.prenom}
                    onChangeText={(t) => setForm({ ...form, prenom: t })}
                    returnKeyType="next"
                    onSubmitEditing={() => nomRef.current?.focus()}
                    blurOnSubmit={false}
                  />
                  {errors.prenom && <Text style={styles.error}>{errors.prenom}</Text>}

                  <TextInput
                    ref={nomRef}
                    style={[styles.input, errors.nom && styles.inputError]}
                    placeholder="Nom *"
                    value={form.nom}
                    onChangeText={(t) => setForm({ ...form, nom: t })}
                    returnKeyType="next"
                    onSubmitEditing={() => emailRef.current?.focus()}
                    blurOnSubmit={false}
                  />
                  {errors.nom && <Text style={styles.error}>{errors.nom}</Text>}

                  <TextInput
                    ref={emailRef}
                    style={[styles.input, errors.email && styles.inputError]}
                    placeholder="Email *"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={form.email}
                    onChangeText={(t) => setForm({ ...form, email: t })}
                    returnKeyType="next"
                    onSubmitEditing={() => telephoneRef.current?.focus()}
                    blurOnSubmit={false}
                  />
                  {errors.email && <Text style={styles.error}>{errors.email}</Text>}

                  <TextInput
                    ref={telephoneRef}
                    style={[styles.input, errors.telephone && styles.inputError]}
                    placeholder="Téléphone *"
                    keyboardType="phone-pad"
                    value={form.telephone}
                    onChangeText={(t) => setForm({ ...form, telephone: phoneMask(t) })}
                    maxLength={14}
                    returnKeyType="done"
                  />
                  {errors.telephone && <Text style={styles.error}>{errors.telephone}</Text>}
                </>
              )}

              {step === 2 && (
                <>
                  <TextInput
                    style={[styles.input, errors.adresse && styles.inputError]}
                    placeholder="Adresse *"
                    value={form.adresse}
                    onChangeText={(t) => setForm({ ...form, adresse: t })}
                    returnKeyType="next"
                    onSubmitEditing={() => villeRef.current?.focus()}
                    blurOnSubmit={false}
                  />
                  {errors.adresse && <Text style={styles.error}>{errors.adresse}</Text>}

                  <TextInput
                    ref={villeRef}
                    style={[styles.input, errors.ville && styles.inputError]}
                    placeholder="Ville *"
                    value={form.ville}
                    onChangeText={(t) => setForm({ ...form, ville: t })}
                    returnKeyType="next"
                    onSubmitEditing={() => codePostalRef.current?.focus()}
                    blurOnSubmit={false}
                  />
                  {errors.ville && <Text style={styles.error}>{errors.ville}</Text>}

                  <TextInput
                    ref={codePostalRef}
                    style={[styles.input, errors.codePostal && styles.inputError]}
                    placeholder="Code Postal *"
                    keyboardType="number-pad"
                    maxLength={5}
                    value={form.codePostal}
                    onChangeText={(t) => setForm({ ...form, codePostal: t })}
                    returnKeyType="done"
                  />
                  {errors.codePostal && <Text style={styles.error}>{errors.codePostal}</Text>}
                </>
              )}

              {step === 3 && (
                <>
                  <View style={styles.passwordContainer}>
                    <TextInput
                      style={[styles.input, errors.password && styles.inputError, { flex: 1 }]}
                      placeholder="Mot de passe *"
                      secureTextEntry={!showPassword}
                      value={form.password}
                      onChangeText={(t) => setForm({ ...form, password: t })}
                      returnKeyType="next"
                      onSubmitEditing={() => passwordConfirmRef.current?.focus()}
                      blurOnSubmit={false}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeButton}>
                      <Ionicons name={showPassword ? "eye-off" : "eye"} size={24} color="#666" />
                    </TouchableOpacity>
                  </View>
                  {errors.password && <Text style={styles.error}>{errors.password}</Text>}

                  <View style={styles.passwordContainer}>
                    <TextInput
                      ref={passwordConfirmRef}
                      style={[styles.input, errors.passwordConfirm && styles.inputError, { flex: 1 }]}
                      placeholder="Confirmer le mot de passe *"
                      secureTextEntry={!showConfirmPassword}
                      value={form.passwordConfirm}
                      onChangeText={(t) => setForm({ ...form, passwordConfirm: t })}
                      returnKeyType="done"
                    />
                    <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeButton}>
                      <Ionicons name={showConfirmPassword ? "eye-off" : "eye"} size={24} color="#666" />
                    </TouchableOpacity>
                  </View>
                  {errors.passwordConfirm && <Text style={styles.error}>{errors.passwordConfirm}</Text>}
                </>
              )}

              <View style={styles.navButtons}>
                {step > 1 && (
                  <TouchableOpacity style={[styles.button, styles.backButton]} onPress={prevStep}>
                    <Text style={[styles.buttonText, { color: '#333' }]}>Retour</Text>
                  </TouchableOpacity>
                )}
                {step < 3 && (
                  <TouchableOpacity style={styles.button} onPress={nextStep}>
                    <Text style={styles.buttonText}>Suivant</Text>
                  </TouchableOpacity>
                )}
                {step === 3 && (
                  <TouchableOpacity style={styles.button} onPress={handleRegister} disabled={loading}>
                    {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Créer mon compte</Text>}
                  </TouchableOpacity>
                )}
              </View>

              <Animated.View style={[styles.successBadge, { opacity: successAnim }]}>
                <Text style={styles.successText}>Compte créé avec succès !</Text>
              </Animated.View>
            </Animated.View>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  // ⭐ CORRIGÉ : Header avec meilleur espacement
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    width: '100%', 
    paddingHorizontal: 10, 
    paddingTop: Platform.OS === 'ios' ? 10 : 20, // ⭐ AJUSTÉ
    paddingBottom: 10, // ⭐ AJOUTÉ
    marginBottom: 5 // ⭐ RÉDUIT
  },
  backButton: { padding: 6 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#333' },
  cancelText: { color: '#888', fontSize: 15 },
  // ⭐ CORRIGÉ : scrollContainer avec meilleur positionnement
  scrollContainer: { 
    flexGrow: 1, 
    justifyContent: 'flex-start', // ⭐ CHANGÉ
    alignItems: 'center', 
    padding: 24,
    paddingTop: 10, // ⭐ AJOUTÉ
    paddingBottom: 40
  },
  card: { 
    width: '100%', 
    maxWidth: 720, 
    backgroundColor: 'rgba(255,255,255,0.97)', 
    borderRadius: 16, 
    padding: 20, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 6 }, 
    shadowOpacity: 0.12, 
    shadowRadius: 12, 
    elevation: 10 
  },
  commandeInfo: { 
    backgroundColor: '#E7F3FF', 
    padding: 12, 
    borderRadius: 8, 
    marginBottom: 16, 
    borderLeftWidth: 4, 
    borderLeftColor: '#2E86DE' 
  },
  commandeInfoText: { 
    color: '#2E86DE', 
    fontWeight: '600', 
    fontSize: 14, 
    textAlign: 'center' 
  },
  title: { 
    fontSize: 18, 
    fontWeight: '700', 
    color: '#111', 
    textAlign: 'center', 
    marginBottom: 8 
  },
  input: { 
    borderWidth: 1, 
    borderColor: '#e6e7ee', 
    borderRadius: 10, 
    padding: 12, 
    fontSize: 16, 
    marginBottom: 8, 
    backgroundColor: '#fff' 
  },
  inputError: { borderColor: '#ef4444' },
  error: { color: '#ef4444', marginBottom: 8, fontSize: 13 },
  button: { 
    backgroundColor: '#2E86DE', 
    padding: 14, 
    borderRadius: 12, 
    alignItems: 'center', 
    marginTop: 8, 
    flex: 1, 
    marginHorizontal: 4 
  },
  navButtons: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    marginTop: 12 
  },
  successBadge: { 
    marginTop: 16, 
    alignSelf: 'center', 
    backgroundColor: '#ecfdf5', 
    paddingHorizontal: 14, 
    paddingVertical: 8, 
    borderRadius: 20, 
    borderWidth: 1, 
    borderColor: '#34d399' 
  },
  successText: { 
    color: '#065f46', 
    fontWeight: '700' 
  },
  passwordContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: 8 
  },
  eyeButton: { marginLeft: 10 }
});