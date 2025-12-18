import React, { useEffect, useState } from 'react';
import { 
  View, Text, StyleSheet, FlatList, Image, TouchableOpacity, ActivityIndicator, TextInput,
  Alert
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';

// ⚡️ CONFIGURATION GITHUB
const GITHUB_USERNAME = "missodora9-sudo";
const GITHUB_REPO = "missodora-backend-server";
const GITHUB_BRANCH = "main";
const GITHUB_BASE_URL = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${GITHUB_REPO}/${GITHUB_BRANCH}/`;

const getTimerKey = (userId) => `@vente_flash_timer_${userId}`;
const VENTE_FLASH_DUREE = 86400; // secondes

export default function VenteFlashScreen({ navigation }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [produits, setProduits] = useState([]);
  const [filteredProduits, setFilteredProduits] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [timeLeft, setTimeLeft] = useState(VENTE_FLASH_DUREE);
  const [isTimerFinished, setIsTimerFinished] = useState(false);

  // Charger les produits
  useEffect(() => {
    setTimeout(() => {
      const initialProduits = [
        {
          id: '1',
          nom: 'Robe d’été élégante',
          prix: 29.99,
          ancienPrix: 59.99,
          description: 'Une robe légère et élégante pour toutes les occasions.',
          image: GITHUB_BASE_URL + "chanel_no5.png",
        },
        {
          id: '2',
          nom: 'Sac en cuir premium',
          prix: 49.99,
          ancienPrix: 99.99,
          description: 'Sac en cuir de qualité supérieure pour un style raffiné.',
          image: GITHUB_BASE_URL + "dubai.png",
        },
        {
          id: '3',
          nom: 'Sandales chic',
          prix: 19.99,
          ancienPrix: 39.99,
          description: 'Sandales confortables et élégantes pour l’été.',
          image: GITHUB_BASE_URL + "my_way.png",
        },
        {
          id: '4',
          nom: 'Chemisier fleuri',
          prix: 24.99,
          ancienPrix: 49.99,
          description: 'Chemisier léger avec un motif floral tendance.',
          image: GITHUB_BASE_URL + "twin.png",
        },
      ];
      setProduits(initialProduits);
      setFilteredProduits(initialProduits);
      setLoading(false);
    }, 1000);
  }, []);

  // ⭐ CHARGER LE TIMER SAUVEGARDÉ AU MONTAGE
  useEffect(() => {
    const chargerTimerSauvegarde = async () => {
      try {
        if (user?.uid) {
          const timerKey = getTimerKey(user.uid);
          const savedTime = await AsyncStorage.getItem(timerKey);
          
          if (savedTime) {
            const tempsSauvegarde = parseInt(savedTime);
            const maintenant = Math.floor(Date.now() / 1000);
            const derniereSauvegarde = await AsyncStorage.getItem(`@vente_flash_last_save_${user.uid}`);
            
            if (derniereSauvegarde) {
              const tempsEcoule = maintenant - parseInt(derniereSauvegarde);
              const nouveauTemps = Math.max(0, tempsSauvegarde - tempsEcoule);
              setTimeLeft(nouveauTemps);
              setIsTimerFinished(nouveauTemps === 0);
              console.log(`⏰ Timer chargé: ${nouveauTemps}s restants (${tempsEcoule}s écoulés)`);
            } else {
              setTimeLeft(tempsSauvegarde);
              setIsTimerFinished(tempsSauvegarde === 0);
              console.log(`⏰ Timer chargé: ${tempsSauvegarde}s restants`);
            }
          } else {
            setTimeLeft(VENTE_FLASH_DUREE);
            setIsTimerFinished(false);
            await AsyncStorage.setItem(timerKey, VENTE_FLASH_DUREE.toString());
            console.log(`⏰ Nouveau timer créé: ${VENTE_FLASH_DUREE}s`);
          }
        } else {
          setTimeLeft(VENTE_FLASH_DUREE);
          setIsTimerFinished(false);
        }
      } catch (error) {
        console.error('❌ Erreur chargement timer:', error);
        setTimeLeft(VENTE_FLASH_DUREE);
        setIsTimerFinished(false);
      }
    };

    chargerTimerSauvegarde();
  }, [user]);

  // ⭐ SAUVEGARDER LE TIMER À CHAQUE CHANGEMENT
  useEffect(() => {
    const sauvegarderTimer = async () => {
      try {
        if (user?.uid && timeLeft >= 0) {
          const timerKey = getTimerKey(user.uid);
          await AsyncStorage.setItem(timerKey, timeLeft.toString());
          await AsyncStorage.setItem(`@vente_flash_last_save_${user.uid}`, Math.floor(Date.now() / 1000).toString());
        }
      } catch (error) {
        console.error('❌ Erreur sauvegarde timer:', error);
      }
    };

    sauvegarderTimer();
  }, [timeLeft, user]);

  // ⭐ TIMER PRINCIPAL
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setIsTimerFinished(true);
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleVoirProduit = (produit) => {
    if (isTimerFinished) {
      Alert.alert("⏰ Vente Flash Terminée", "La vente flash est terminée.");
    } else {
      navigation.navigate('Produit', { 
        produit: {
          ...produit,
          // 🔥 AJOUTEZ CETTE LIGNE POUR PASSER L'URL DIRECTEMENT
          imageUrl: produit.image
        }
      });
    }
  };

  const handleSearch = (query) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setFilteredProduits(produits);
      return;
    }
    const filtered = produits.filter(p => p.nom.toLowerCase().includes(query.toLowerCase()));
    setFilteredProduits(filtered);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4c669f" />
        <Text style={styles.loadingText}>Chargement des ventes flash...</Text>
      </View>
    );
  }

  return (
    <LinearGradient colors={['#ffffff', '#e6ecff']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.titre}>🔥 Vente Flash du Jour 🔥</Text>
        {isTimerFinished ? (
          <View style={styles.timerFinishedContainer}>
            <Text style={styles.timerFinished}>❌ VENTE TERMINÉE</Text>
            <Text style={styles.timerFinishedMessage}>
              La vente flash est terminée. Revenez bientôt pour de nouvelles promotions !
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.timer}>⏰ Se termine dans {formatTime(timeLeft)}</Text>
            <Text style={styles.userInfo}>👤 Timer personnel pour {user?.email || 'Invité'}</Text>
          </>
        )}
      </View>

      <TextInput
        style={[styles.searchInput, isTimerFinished && styles.searchInputDisabled]}
        placeholder="Rechercher un produit..."
        value={searchQuery}
        onChangeText={handleSearch}
        editable={!isTimerFinished}
      />

      {isTimerFinished && (
        <View style={styles.warningBanner}>
          <Text style={styles.warningText}>⚠️ Les produits ne sont plus disponibles à l'achat</Text>
        </View>
      )}

      <FlatList
        data={filteredProduits}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.liste}
        renderItem={({ item }) => (
          <View style={[styles.card, isTimerFinished && styles.cardDisabled]}>
            <Image 
              source={{ uri: item.image }} 
              style={[styles.image, isTimerFinished && styles.imageDisabled]} 
            />
            <Text style={styles.nom}>{item.nom}</Text>
            <View style={styles.prixContainer}>
              <Text style={styles.prixPromo}>{item.prix.toFixed(2)} €</Text>
              <Text style={styles.ancienPrix}>{item.ancienPrix.toFixed(2)} €</Text>
            </View>
            <LinearGradient 
              colors={isTimerFinished ? ['#999', '#777', '#555'] : ['#4c669f', '#3b5998', '#192f6a']} 
              style={styles.bouton}
            >
              <TouchableOpacity onPress={() => handleVoirProduit(item)}>
                <Text style={styles.boutonTexte}>
                  {isTimerFinished ? '❌ Vente terminée' : 'Voir le produit'}
                </Text>
              </TouchableOpacity>
            </LinearGradient>
          </View>
        )}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 15 },
  header: { alignItems: 'center', marginBottom: 10, paddingHorizontal: 10 },
  titre: { fontSize: 22, fontWeight: 'bold', color: '#192f6a', marginBottom: 4, textAlign: 'center' },
  timer: { fontSize: 16, color: '#ff3b30', fontWeight: 'bold', marginBottom: 5 },
  timerFinishedContainer: { alignItems: 'center', marginBottom: 10 },
  timerFinished: { fontSize: 18, color: '#ff3b30', fontWeight: 'bold', marginBottom: 5 },
  timerFinishedMessage: { fontSize: 14, color: '#666', textAlign: 'center', fontStyle: 'italic' },
  userInfo: { fontSize: 12, color: '#666', fontStyle: 'italic', marginBottom: 5 },
  searchInput: { backgroundColor: '#fff', marginHorizontal: 10, marginBottom: 10, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#ccc' },
  searchInputDisabled: { backgroundColor: '#f5f5f5', color: '#999', borderColor: '#ddd' },
  warningBanner: { backgroundColor: '#fff3cd', marginHorizontal: 10, marginBottom: 10, padding: 12, borderRadius: 8, borderLeftWidth: 4, borderLeftColor: '#ffc107' },
  warningText: { color: '#856404', fontWeight: '500', textAlign: 'center' },
  liste: { paddingHorizontal: 10 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 15, alignItems: 'center', elevation: 3 },
  cardDisabled: { backgroundColor: '#f9f9f9', opacity: 0.7 },
  image: { width: 160, height: 160, borderRadius: 12 },
  imageDisabled: { opacity: 0.5 },
  nom: { fontSize: 16, fontWeight: '600', marginTop: 10, color: '#333', textAlign: 'center' },
  prixContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  prixPromo: { fontSize: 16, color: '#4c669f', fontWeight: 'bold', marginRight: 8 },
  ancienPrix: { fontSize: 14, color: '#999', textDecorationLine: 'line-through' },
  bouton: { marginTop: 10, borderRadius: 25, paddingVertical: 6, paddingHorizontal: 20 },
  boutonTexte: { color: '#fff', fontWeight: 'bold', textAlign: 'center' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 10, color: '#4c669f' },
});