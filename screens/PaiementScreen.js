import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Alert
} from 'react-native';
import { useCommandes } from '../context/CommandesContext';
import { useAuth } from '../context/AuthContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as MailComposer from 'expo-mail-composer';
import * as Print from 'expo-print';
import { serverTimestamp } from 'firebase/firestore';
import { CardField, useStripe } from '@stripe/stripe-react-native';

export default function PaiementScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { commande } = route.params;
  const { mettreAJourCommande } = useCommandes();
  const { user, isGuest, loading: authLoading } = useAuth();
  const { confirmPayment } = useStripe();

  // ⭐ REFS pour la navigation fluide entre champs
  const villeRef = useRef();
  const codePostalRef = useRef();
  const codePromoRef = useRef();
  const scrollViewRef = useRef();

  // États INITIAUX vides
  const initialFormState = { adresse: '', ville: '', codePostal: '' };
  const [formData, setFormData] = useState(initialFormState);
  const [loading, setLoading] = useState(false);
  const [cardDetails, setCardDetails] = useState(null);
  const [codePromo, setCodePromo] = useState('');
  const [reduction, setReduction] = useState(0);
  const [verifyingPromo, setVerifyingPromo] = useState(false);
  const [cardFieldFocused, setCardFieldFocused] = useState(false);

  const TVA = 0.2;
  const montantHT = commande?.total || 0;
  const montantTVA = montantHT * TVA;
  const totalTTC = montantHT * (1 + TVA);
  const totalTTCAvecReduction = totalTTC * (1 - reduction / 100);

  // --- Fonction pour RÉINITIALISER TOUS LES CHAMPS ---
  const resetAllFields = () => {
    console.log('🔄 Réinitialisation de tous les champs du formulaire');
    
    // Réinitialiser le formulaire d'adresse
    setFormData(initialFormState);
    
    // Réinitialiser les détails de la carte bancaire
    setCardDetails(null);
    
    // Réinitialiser le code promo
    setCodePromo('');
    setReduction(0);
    
    // Réinitialiser le focus
    setCardFieldFocused(false);
    
    // Scroll vers le haut pour une meilleure expérience
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    
    // Réinitialiser l'état de vérification
    setVerifyingPromo(false);
  };

  // --- Effets pour pré-remplissage (UNIQUEMENT au chargement) ---
  useEffect(() => {
    if (authLoading) return;

    if (user && !isGuest && user.adresse) {
      setFormData({
        adresse: user.adresse.adresse || '',
        ville: user.adresse.ville || '',
        codePostal: user.adresse.codePostal || '',
      });
    } else {
      setFormData(initialFormState);
    }
  }, [user, isGuest, commande, authLoading]);

  // --- Fonction pour scroller automatiquement vers le champ actif ---
  const handleFieldFocus = (fieldName) => {
    setTimeout(() => {
      let scrollPosition = 0;
      
      switch(fieldName) {
        case 'adresse':
          scrollPosition = 100;
          break;
        case 'ville':
          scrollPosition = 150;
          break;
        case 'codePostal':
          scrollPosition = 200;
          break;
        case 'carte':
          scrollPosition = 350;
          break;
        case 'codePromo':
          scrollPosition = 500;
          break;
        default:
          scrollPosition = 0;
      }
      
      scrollViewRef.current?.scrollTo({ y: scrollPosition, animated: true });
    }, 300);
  };

  useEffect(() => {
    if (cardFieldFocused) {
      handleFieldFocus('carte');
    }
  }, [cardFieldFocused]);

  // --- Vérification code promo ---
  const verifierCodePromo = async () => {
    if (!codePromo.trim()) {
      Alert.alert('Erreur', 'Veuillez entrer un code promo');
      return;
    }
    
    console.log('🔄 Vérification code promo:', codePromo);
    setVerifyingPromo(true);
    
    try {
      const SERVER_URL = 'https://missodora-backend-server.onrender.com';
      
      const response = await fetch(`${SERVER_URL}/verify-promo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ code: codePromo }),
      });
      
      if (!response.ok) {
        const responseText = await response.text();
        throw new Error(`Erreur HTTP: ${response.status} - ${responseText}`);
      }

      const result = await response.json();
      
      if (result.valid) {
        setReduction(result.reduction);
        Alert.alert('Code promo appliqué ✅', result.message);
      } else {
        setReduction(0);
        Alert.alert('Code promo invalide ❌', result.message);
      }
    } catch (error) {
      console.error('Erreur:', error);
      Alert.alert(
        'Erreur de Connexion',
        'Impossible de vérifier le code promo. Vérifiez votre connexion internet.'
      );
    } finally {
      setVerifyingPromo(false);
    }
  };

  // --- Génération facture PDF ---
  const genererFacturePDF = async () => {
    const dateFacture = new Date().toLocaleDateString('fr-FR');
    const numeroFacture = `FAC-${commande.id}-${Date.now()}`;

    const produitsHTML = (commande.articles || []).map((item, index) => `
      <tr style="${index % 2 === 0 ? 'background-color: #f8f9fa;' : 'background-color: #ffffff;'}">
        <td style="padding: 12px 8px; border-bottom: 1px solid #dee2e6;">${item.nom}</td>
        <td style="padding: 12px 8px; border-bottom: 1px solid #dee2e6; text-align: center;">${item.quantite}</td>
        <td style="padding: 12px 8px; border-bottom: 1px solid #dee2e6; text-align: right;">${(item.prix || 0).toFixed(2)} €</td>
        <td style="padding: 12px 8px; border-bottom: 1px solid #dee2e6; text-align: right; font-weight: bold;">${((item.prix || 0) * (item.quantite || 1)).toFixed(2)} €</td>
      </tr>
    `).join('');

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
      body { font-family: 'Helvetica', 'Arial', sans-serif; margin: 0; padding: 40px; color: #333; background-color: #ffffff; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 2px solid #4c669f; }
      .logo-section { flex: 1; }
      .company-name { font-size: 28px; font-weight: bold; color: #4c669f; margin-bottom: 5px; }
      .company-details { font-size: 12px; color: #666; line-height: 1.4; }
      .invoice-info { text-align: right; flex: 1; }
      .invoice-title { font-size: 32px; font-weight: bold; color: #2c3e50; marginBottom: 10px; }
      .invoice-number { font-size: 16px; color: #7f8c8d; marginBottom: 5px; }
      .client-info { background-color: #f8f9fa; padding: 20px; border-radius: 8px; marginBottom: 30px; }
      .client-title { font-weight: bold; color: #4c669f; marginBottom: 10px; font-size: 16px; }
      table { width: 100%; border-collapse: collapse; margin: 25px 0; box-shadow: 0 2px 8px rgba(0,0,0,0.1); border-radius: 8px; overflow: hidden; }
      th { background-color: #4c669f; color: white; padding: 16px 8px; text-align: left; font-weight: bold; font-size: 14px; }
      td { padding: 12px 8px; border-bottom: 1px solid #dee2e6; }
      .totals { marginTop: 30px; text-align: right; }
      .total-line { display: flex; justify-content: space-between; marginBottom: 10px; padding: 0 20px; }
      .total-label { font-weight: bold; color: #555; }
      .total-amount { font-weight: bold; min-width: 120px; text-align: right; }
      .total-ttc { font-size: 20px; color: #27ae60; border-top: 2px solid #34495e; paddingTop: 10px; marginTop: 10px; }
      .footer { marginTop: 50px; text-align: center; color: #7f8c8d; font-size: 12px; border-top: 1px solid #bdc3c7; paddingTop: 20px; }
      .thank-you { text-align: center; marginTop: 30px; font-style: italic; color: #4c669f; font-size: 16px; }
    </style></head><body>
      <div class="header">
        <div class="logo-section">
          <div class="company-name">MissOdora</div>
          <div class="company-details">
            123 Avenue des Parfums<br>75001 Paris, France<br>Tél: +33 1 23 45 67 89<br>Email: contact@missodora.com<br>SIRET: 123 456 789 00012
          </div>
        </div>
        <div class="invoice-info">
          <div class="invoice-title">FACTURE</div>
          <div class="invoice-number">N° ${numeroFacture}</div>
          <div>Date: ${dateFacture}</div>
          <div>Commande: ${commande.id}</div>
        </div>
      </div>
      <div class="client-info">
        <div class="client-title">CLIENT</div>
        <div><strong>${user?.prenom || 'Invité'} ${user?.nom || ''}</strong></div>
        <div>${user?.email || 'Non renseigné'}</div>
        <div>${formData.adresse || 'Non renseignée'}</div>
        <div>${formData.codePostal || ''} ${formData.ville || ''}</div>
      </div>
      <table>
        <thead>
          <tr>
            <th>PRODUIT</th>
            <th style="text-align: center;">QUANTITÉ</th>
            <th style="text-align: right;">PRIX UNITAIRE</th>
            <th style="text-align: right;">SOUS-TOTAL</th>
          </tr>
        </thead>
        <tbody>${produitsHTML}</tbody>
      </table>
      <div class="totals">
        <div class="total-line"><span class="total-label">Sous-total HT:</span><span class="total-amount">${montantHT.toFixed(2)} €</span></div>
        <div class="total-line"><span class="total-label">TVA (20%):</span><span class="total-amount">${montantTVA.toFixed(2)} €</span></div>
        ${reduction > 0 ? `<div class="total-line"><span class="total-label">Réduction (${reduction}%):</span><span class="total-amount">-${(totalTTC * (reduction/100)).toFixed(2)} €</span></div>` : ''}
        <div class="total-line total-ttc"><span class="total-label">TOTAL TTC:</span><span class="total-amount">${totalTTCAvecReduction.toFixed(2)} €</span></div>
      </div>
      <div class="thank-you">Merci pour votre confiance et à bientôt chez MissOdora !</div>
      <div class="footer">MissOdora - SAS au capital de 50 000 € - TVA FR 12 345678901<br>Facture électronique - Cette facture fait foi d'original</div>
    </body></html>`;

    try {
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      return uri;
    } catch (error) {
      throw error;
    }
  };

  const envoyerFactureParMail = async () => {
    if (!user?.email) return;
    try {
      const uri = await genererFacturePDF();
      await MailComposer.composeAsync({
        recipients: [user.email],
        subject: `Votre facture MissOdora - Commande ${commande.id}`,
        body: `Bonjour ${user.prenom || ''},\nVotre commande a été confirmée avec succès.\nMerci pour votre achat chez MissOdora.`,
        attachments: [uri],
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleInscription = () => {
    navigation.navigate('Register', { 
      commande, 
      returnTo: 'Paiement'
    });
  };

  // --- Paiement Stripe ---
  const handlePaiement = async () => {
    if (isGuest) {
      handleInscription();
      return;
    }

    if (!formData.adresse || !formData.ville || !formData.codePostal) {
      Alert.alert("Erreur", "Veuillez compléter votre adresse de livraison.");
      return;
    }

    if (!cardDetails?.complete) {
      Alert.alert("Erreur", "Veuillez compléter les informations de votre carte.");
      return;
    }

    setLoading(true);

    try {
      const SERVER_URL = 'https://missodora-backend-server.onrender.com';
      const amountInCents = Math.round(totalTTCAvecReduction * 100);

      const response = await fetch(`${SERVER_URL}/create-payment-intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amountInCents, currency: 'eur' }),
      });

      const responseText = await response.text();
      if (!response.ok) throw new Error(`Erreur serveur: ${response.status} - ${responseText}`);

      const { clientSecret } = JSON.parse(responseText);

      const { paymentIntent, error } = await confirmPayment(clientSecret, {
        paymentMethodType: 'Card',
        paymentMethodData: {
          billingDetails: {
            name: `${user.prenom || ''} ${user.nom || ''}`.trim() || 'Client MissOdora',
            email: user.email || '',
            address: { 
              line1: formData.adresse, 
              postalCode: formData.codePostal, 
              city: formData.ville, 
              country: 'FR' 
            },
          },
        },
      });

      if (error) {
        Alert.alert("Erreur de paiement", error.message || "Une erreur est survenue.");
      } else if (paymentIntent) {
        // ✅ Mise à jour Firestore
        const donneesMaj = {
          statut: 'payée',
          adresseLivraison: { ...formData },
          totalTTC: totalTTCAvecReduction,
          datePaiement: serverTimestamp(),
          stripePaymentIntentId: paymentIntent.id,
          codePromo: codePromo || null,
          reductionAppliquee: reduction,
        };

        await mettreAJourCommande(commande.id, donneesMaj);
        
        // ⭐ RÉINITIALISER TOUS LES CHAMPS APRÈS PAIEMENT RÉUSSI
        resetAllFields();
        
        Alert.alert(
          "Paiement réussi ✅",
          "Votre commande a été confirmée avec succès !",
          [
            { 
              text: "Voir mes commandes", 
              onPress: () => navigation.navigate('MesCommandes') 
            },
            { 
              text: "Recevoir la facture", 
              onPress: async () => { 
                await envoyerFactureParMail(); 
                navigation.navigate('MesCommandes'); 
              } 
            }
          ]
        );
      }
    } catch (err) {
      console.error('Erreur paiement:', err);
      Alert.alert("Erreur", "Une erreur est survenue lors du paiement. Veuillez réessayer.");
    }

    setLoading(false);
  };

  return (
    <ScrollView 
      ref={scrollViewRef}
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="on-drag"
    >
      <Text style={styles.title}>Paiement Sécurisé</Text>

      {isGuest && (
        <View style={styles.guestWarning}>
          <Text style={styles.guestWarningText}>
            ⚠️ Vous devez créer un compte pour finaliser votre achat
          </Text>
          <TouchableOpacity style={styles.inscriptionButton} onPress={handleInscription}>
            <Text style={styles.inscriptionButtonText}>Créer un compte gratuit</Text>
          </TouchableOpacity>
        </View>
      )}

      {!isGuest && (
        <>
          <View style={styles.section}>
            <Text style={styles.label}>Adresse de livraison</Text>
            <TextInput 
              style={styles.input} 
              placeholder="Adresse complète" 
              value={formData.adresse} 
              onChangeText={text => setFormData({ ...formData, adresse: text })}
              returnKeyType="next"
              onSubmitEditing={() => villeRef.current?.focus()}
              blurOnSubmit={false}
              onFocus={() => handleFieldFocus('adresse')}
            />
            <TextInput 
              ref={villeRef}
              style={styles.input} 
              placeholder="Ville" 
              value={formData.ville} 
              onChangeText={text => setFormData({ ...formData, ville: text })}
              returnKeyType="next"
              onSubmitEditing={() => codePostalRef.current?.focus()}
              blurOnSubmit={false}
              onFocus={() => handleFieldFocus('ville')}
            />
            <TextInput 
              ref={codePostalRef}
              style={styles.input} 
              placeholder="Code postal" 
              keyboardType="numeric" 
              value={formData.codePostal} 
              onChangeText={text => setFormData({ ...formData, codePostal: text })}
              returnKeyType="next"
              onSubmitEditing={() => setCardFieldFocused(true)}
              onFocus={() => handleFieldFocus('codePostal')}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Carte bancaire</Text>
            <TouchableOpacity 
              style={styles.cardFieldContainer}
              activeOpacity={1}
              onPress={() => {
                setCardFieldFocused(true);
                handleFieldFocus('carte');
              }}
            >
              <CardField
                postalCodeEnabled={false}
                placeholder={{ number: '4242 4242 4242 4242' }}
                cardStyle={{ 
                  backgroundColor: '#FFFFFF', 
                  textColor: '#000000', 
                  borderWidth: 1, 
                  borderColor: cardFieldFocused ? '#4C669F' : '#DDDDDD',
                  borderRadius: 8, 
                  fontSize: 16, 
                  placeholderColor: '#999999' 
                }}
                style={{ 
                  width: '100%', 
                  height: 50, 
                  marginVertical: 20 
                }}
                onCardChange={(cardDetails) => {
                  setCardDetails(cardDetails);
                  if (cardDetails.complete !== undefined) {
                    setCardFieldFocused(true);
                  }
                }}
                onFocus={() => {
                  setCardFieldFocused(true);
                  handleFieldFocus('carte');
                }}
                onBlur={() => setCardFieldFocused(false)}
              />
            </TouchableOpacity>
            {cardFieldFocused && (
              <Text style={styles.cardHelpText}>
                💡 Tapez sur le champ pour saisir votre carte
              </Text>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Code promo</Text>
            <TextInput 
              ref={codePromoRef}
              style={styles.input} 
              placeholder="Entrez votre code promo" 
              value={codePromo} 
              onChangeText={setCodePromo}
              returnKeyType="done"
              onFocus={() => handleFieldFocus('codePromo')}
            />
            <TouchableOpacity 
              style={[styles.promoButton, reduction > 0 && styles.promoButtonApplied, verifyingPromo && styles.buttonDisabled]} 
              onPress={verifierCodePromo} 
              disabled={verifyingPromo}
            >
              {verifyingPromo ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.promoButtonText}>
                  {reduction > 0 ? `Réduction ${reduction}% appliquée` : 'Appliquer le code promo'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}

      <View style={styles.section}>
        <Text style={styles.label}>Résumé de la commande</Text>
        <View style={styles.summaryRow}><Text>Sous-total HT:</Text><Text>{montantHT.toFixed(2)} €</Text></View>
        <View style={styles.summaryRow}><Text>TVA (20%):</Text><Text>{montantTVA.toFixed(2)} €</Text></View>
        {reduction > 0 && (
          <View style={styles.summaryRow}>
            <Text style={{color: '#27ae60', fontWeight: 'bold'}}>Réduction ({reduction}%):</Text>
            <Text style={{color: '#27ae60', fontWeight: 'bold'}}>-{(totalTTC * (reduction/100)).toFixed(2)} €</Text>
          </View>
        )}
        <View style={[styles.summaryRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total TTC:</Text>
          <Text style={styles.totalAmount}>{totalTTCAvecReduction.toFixed(2)} €</Text>
        </View>
      </View>

      <TouchableOpacity 
        style={[styles.button, loading && styles.buttonDisabled]} 
        onPress={handlePaiement} 
        disabled={loading || (!isGuest && !cardDetails?.complete)}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>
            {isGuest ? 'Créer un compte pour payer' : `Payer ${totalTTCAvecReduction.toFixed(2)} €`}
          </Text>
        )}
      </TouchableOpacity>

      {!isGuest && (
        <View style={styles.securityInfo}>
          <Text style={styles.securityText}>🔒 Paiement 100% sécurisé par Stripe</Text>
          <Text style={styles.securitySubText}>
            Vos données bancaires sont cryptées et ne sont jamais stockées sur nos serveurs
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  scrollContent: { padding: 20, paddingBottom: 100 },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 20, textAlign: 'center', color: '#4C669F' },
  guestWarning: { backgroundColor: '#FFF3CD', padding: 15, borderRadius: 8, marginBottom: 20, borderLeftWidth: 4, borderLeftColor: '#FFC107' },
  guestWarningText: { color: '#856404', fontWeight: '500', textAlign: 'center', marginBottom: 10 },
  inscriptionButton: { backgroundColor: '#4C669F', padding: 12, borderRadius: 8, alignItems: 'center' },
  inscriptionButtonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 16 },
  section: { marginBottom: 20, backgroundColor: '#FFFFFF', padding: 20, borderRadius: 12, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 3 },
  label: { fontWeight: 'bold', marginBottom: 15, fontSize: 18, color: '#2C3E50' },
  input: { borderWidth: 1, borderColor: '#DDDDDD', borderRadius: 8, padding: 15, marginBottom: 12, fontSize: 16, backgroundColor: '#FAFAFA' },
  cardFieldContainer: {
    borderWidth: 1,
    borderColor: '#DDDDDD',
    borderRadius: 8,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 15,
    marginBottom: 12,
  },
  cardHelpText: {
    fontSize: 12,
    color: '#4C669F',
    textAlign: 'center',
    marginTop: -10,
    marginBottom: 10,
    fontStyle: 'italic'
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#ECF0F1' },
  totalRow: { borderBottomWidth: 0, marginTop: 10, paddingTop: 15, borderTopWidth: 2, borderTopColor: '#BDC3C7' },
  totalLabel: { fontWeight: 'bold', fontSize: 18, color: '#2C3E50' },
  totalAmount: { fontWeight: 'bold', fontSize: 20, color: '#27AE60' },
  button: { backgroundColor: '#4C669F', padding: 18, borderRadius: 12, alignItems: 'center', marginBottom: 20, shadowColor: '#000000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 6 },
  buttonDisabled: { backgroundColor: '#BDC3C7' },
  buttonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 18 },
  promoButton: { backgroundColor: '#27AE60', padding: 15, borderRadius: 8, alignItems: 'center' },
  promoButtonApplied: { backgroundColor: '#2ECC71' },
  promoButtonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 16 },
  securityInfo: { backgroundColor: '#E7F3FF', padding: 15, borderRadius: 8, alignItems: 'center', marginBottom: 30 },
  securityText: { fontWeight: 'bold', color: '#0066CC', marginBottom: 5 },
  securitySubText: { fontSize: 12, color: '#666666', textAlign: 'center' }
});