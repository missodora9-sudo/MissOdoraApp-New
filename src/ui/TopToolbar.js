
import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Text,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePanier } from '../../context/PanierContext';
import { useCommandes } from '../../context/CommandesContext';
import { useAuth } from '../../context/AuthContext';

const { width, height } = Dimensions.get('window');
const SCALE = Math.min(width / 430, height / 900, 0.75);

export default function TopToolbar({ navigation, theme }) {
  const insets = useSafeAreaInsets();

  const { totalItems } = usePanier();
  const { getCommandesEnAttente } = useCommandes();
  const { isGuest } = useAuth();

  const enAttente = getCommandesEnAttente();
  const commandesCount = enAttente.length;

  const currentState = navigation.getState();
  const currentRoute = currentState?.routes?.[currentState.index]?.name;

  const renderItem = (route, icon, label, badge = null) => {
    const isActive = currentRoute === route;

    return (
      <TouchableOpacity
        key={route}
        style={[styles.item, isActive && styles.activeItem]}
        onPress={() => navigation.navigate(route)}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <View style={styles.iconWrapper}>
          <Icon
            name={icon}
            size={21 * SCALE}
            color={isActive ? '#10131D' : '#E7C98F'}
          />

          {badge !== null && badge > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {badge > 99 ? '99+' : badge}
              </Text>
            </View>
          )}
        </View>

        <Text
          style={[
            styles.itemLabel,
            isActive && styles.activeLabel,
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View
      style={[
        styles.container,
        {
          bottom: Math.max(insets.bottom, 8 * SCALE) + 5 * SCALE,
          backgroundColor:
  theme === 'awan'
    ? '#C6A16B'
    : theme === 'nouveautes'
      ? '#FF6B6B'
      : 'rgba(16,19,29,0.98)',
        },
      ]}
    >
      {renderItem('Accueil', 'home', 'Accueil')}

      {renderItem('VenteFlash', 'bolt', 'Flash')}

      {renderItem(
        'MesCommandes',
        'receipt-long',
        'Commandes',
        commandesCount
      )}

      {renderItem(
        'Panier',
        'shopping-cart',
        'Panier',
        totalItems
      )}

      {!isGuest &&
        renderItem('Profil', 'person', 'Profil')}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 10 * SCALE,
    right: 10 * SCALE,
    zIndex: 1000,
    elevation: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    minHeight: 67 * SCALE,
    paddingHorizontal: 5 * SCALE,
    paddingVertical: 7 * SCALE,
    backgroundColor: 'rgba(16,19,29,0.98)',
    borderWidth: 1,
    borderColor: '#C6A66B',
    borderRadius: 20 * SCALE,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.30,
    shadowRadius: 8,
  },

  item: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5 * SCALE,
    borderRadius: 13 * SCALE,
  },

  activeItem: {
    backgroundColor: '#E7C98F',
  },

  iconWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3 * SCALE,
  },

  itemLabel: {
    color: '#E7C98F',
    fontSize: 9 * SCALE,
    fontWeight: '700',
    textAlign: 'center',
  },

  activeLabel: {
    color: '#10131D',
    fontWeight: '900',
  },

  badge: {
    position: 'absolute',
    top: -7 * SCALE,
    right: -11 * SCALE,
    minWidth: 17 * SCALE,
    height: 17 * SCALE,
    paddingHorizontal: 3 * SCALE,
    borderRadius: 9 * SCALE,
    backgroundColor: '#D94B45',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#10131D',
  },

  badgeText: {
    fontSize: 9 * SCALE,
    fontWeight: '900',
    color: '#FFFFFF',
  },
});
