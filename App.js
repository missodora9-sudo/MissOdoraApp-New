import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Ionicons } from '@expo/vector-icons';

// Contexts
import { AuthProvider, useAuth } from './context/AuthContext';
import { PanierProvider, usePanier } from './context/PanierContext';
import { CommandesProvider, useCommandes } from './context/CommandesContext';
import { StockProvider } from './context/StockContext';

// Screens
import BienvenueScreen from './screens/BienvenueScreen';
import RegisterScreen from './src/screens/auth/RegisterScreen';
import LoginScreen from './screens/auth/LoginScreen';
import ResetPasswordScreen from './src/screens/auth/ResetPasswordScreen';
import MarquesScreen from './screens/MarquesScreen';
import CatalogueScreen from './screens/CatalogueScreen';
import PanierScreen from './screens/PanierScreen';
import PaiementScreen from './screens/PaiementScreen';
import MesCommandesScreen from './screens/MesCommandesScreen';
import ProduitScreen from './screens/ProduitScreen';
import DetailCommandeScreen from './screens/DetailCommandeScreen';
import CloneCatalogueScreen from './screens/CloneCatalogueScreen';
import ProfilEditScreen from './screens/ProfilEditScreen';
import VenteFlashScreen from './screens/VenteFlashScreen';
import DiverseScreen from './screens/DiverseScreen';
import AccueilScreen from './screens/AccueilScreen';

const Stack = createNativeStackNavigator();

// --- Header Icons (version FIXE avec taille constante) ---
function HeaderIcons({ navigation, route, showProfileIcon = false }) {
  const { getCommandesEnAttente } = useCommandes();
  const { panier } = usePanier();

  const commandesEnAttente = getCommandesEnAttente();
  const totalArticlesPanier = panier.reduce((total, item) => total + (item.quantite || 1), 0);

  return (
    <View style={styles.headerIconsContainer}>
      <TouchableOpacity style={styles.iconCompact} onPress={() => navigation.navigate('VenteFlash')}>
        <Text style={styles.iconTextSmall}>⚡</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.iconCompact} onPress={() => navigation.navigate('Diverse')}>
        <Text style={styles.iconTextSmall}>🛍</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.iconCompact} onPress={() => navigation.navigate('MesCommandes')}>
        <Text style={styles.iconTextSmall}>📦</Text>
        {commandesEnAttente.length > 0 && (
          <View style={[styles.badgeSmall, styles.badgeCommandes]}>
            <Text style={styles.badgeTextSmall}>{commandesEnAttente.length}</Text>
          </View>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.iconCompact} onPress={() => navigation.navigate('Panier')}>
        <Text style={styles.iconTextSmall}>🛒</Text>
        {totalArticlesPanier > 0 && (
          <View style={[styles.badgeSmall, styles.badgePanier]}>
            <Text style={styles.badgeTextSmall}>
              {totalArticlesPanier > 99 ? '99+' : totalArticlesPanier}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      {/* 🔥 CORRECTION: Bouton profil conditionnel mais toujours avec la même taille */}
      {showProfileIcon && (
        <TouchableOpacity style={styles.iconCompact} onPress={() => navigation.navigate('Profil')}>
          <Ionicons name="settings-outline" size={20} color="#333" />
        </TouchableOpacity>
      )}
    </View>
  );
}

// --- Auth Stack ---
function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Bienvenue" component={BienvenueScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
    </Stack.Navigator>
  );
}

// --- App Stack ---
function AppStack() {
  const { user } = useAuth();
  
  const screensWithRetour = [
    'Marques',
    'Catalogue',
    'Produit',
    'VenteFlash',
    'Diverse',
    'Panier',
    'Paiement',
    'MesCommandes',
    'DetailCommande',
    'CloneCatalogue',
    'Profil',
    'Register',
  ];

  const screenComponents = {
    Marques: MarquesScreen,
    Catalogue: CatalogueScreen,
    Produit: ProduitScreen,
    VenteFlash: VenteFlashScreen,
    Diverse: DiverseScreen,
    Panier: PanierScreen,
    Paiement: PaiementScreen,
    MesCommandes: MesCommandesScreen,
    DetailCommande: DetailCommandeScreen,
    CloneCatalogue: CloneCatalogueScreen,
    Profil: ProfilEditScreen,
    Register: RegisterScreen,
  };

  return (
    <Stack.Navigator>
      {/* 🔥 CORRECTION: Écran Accueil avec bouton profil SI connecté (pas invité) */}
      <Stack.Screen
        name="Accueil"
        component={AccueilScreen}
        options={({ navigation, route }) => ({
          title: '',
          headerRight: () => (
            <HeaderIcons 
              navigation={navigation} 
              route={route} 
              showProfileIcon={user && !user.isGuest} // 🔥 Profil seulement pour les utilisateurs connectés
            />
          ),
        })}
      />

      {screensWithRetour.map((name) => (
        <Stack.Screen
          key={name}
          name={name}
          component={screenComponents[name]}
          options={({ navigation, route }) => ({
            title: '',
            // Flèche retour à gauche
            headerLeft: () => (
              <TouchableOpacity 
                style={{ marginLeft: 10 }}
                onPress={() => navigation.goBack()}
              >
                <Ionicons name="arrow-back" size={24} color="#2196F3" />
              </TouchableOpacity>
            ),
            // Bouton Accueil + icônes (SANS bouton profil sur les autres écrans)
            headerRight: () => (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TouchableOpacity 
                  style={{ marginRight: 10 }}
                  onPress={() => navigation.navigate('Accueil')}
                >
                  <Ionicons name="home-outline" size={24} color="#2196F3" />
                </TouchableOpacity>
                
                {/* 🔥 CORRECTION: Icônes SANS bouton profil sur les autres écrans */}
                <HeaderIcons 
                  navigation={navigation} 
                  route={route} 
                  showProfileIcon={false} // 🔥 Pas de profil ailleurs que sur l'Accueil
                />
              </View>
            ),
          })}
        />
      ))}
    </Stack.Navigator>
  );
}

// --- Root Navigator ---
function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4c669f" />
        <Text style={styles.loadingText}>Chargement...</Text>
      </View>
    );
  }

  return user ? <AppStack /> : <AuthStack />;
}

// --- App Content ---
function AppContent() {
  return (
    <PanierProvider>
      <StockProvider>
        <CommandesProvider>
          <NavigationContainer>
            <RootNavigator />
          </NavigationContainer>
        </CommandesProvider>
      </StockProvider>
    </PanierProvider>
  );
}

// --- App Principal ---
export default function App() {
  return (
    <StripeProvider
      publishableKey="pk_test_51SOP501JwFGcWQXFtRhOaIAYtPML7a7lZ7p4BlVMaTDvqxoeArEzbNqqTNWIrzR1c6voRNaYha3Z7gH984hb9C2K00uSLVTfL5"
      merchantIdentifier="merchant.com.salssa.MissOdoraAppNew"
      urlScheme="missodoraappnew"
    >
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </StripeProvider>
  );
}

// --- Styles (version fixe) ---
const styles = StyleSheet.create({
  headerIconsContainer: { 
    flexDirection: 'row', 
    alignItems: 'center',
    minHeight: 40, // 🔥 Hauteur minimale constante
    justifyContent: 'center'
  },
  iconCompact: { 
    marginLeft: 12, 
    position: 'relative', 
    padding: 6,
    width: 40, // 🔥 Largeur fixe
    height: 40, // 🔥 Hauteur fixe
    justifyContent: 'center',
    alignItems: 'center'
  },
  iconTextSmall: { 
    fontSize: 18,
    textAlign: 'center'
  },
  badgeSmall: {
    position: 'absolute',
    top: -2,
    right: -2,
    borderRadius: 9,
    width: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fff'
  },
  badgeCommandes: { 
    backgroundColor: '#ff9500' 
  },
  badgePanier: { 
    backgroundColor: '#ff3b30' 
  },
  badgeTextSmall: { 
    color: '#fff', 
    fontSize: 10, 
    fontWeight: 'bold' 
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5'
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#4c669f'
  },
});