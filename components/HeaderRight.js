// components/HeaderRight.js
import React from 'react';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

const HeaderRight = () => {
  const navigation = useNavigation();
  
  return (
    <TouchableOpacity 
      style={{ 
        marginRight: 15,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f0f8ff',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#2196F3'
      }}
      onPress={() => navigation.navigate('Accueil')}
    >
      <Ionicons name="home-outline" size={20} color="#2196F3" />
      <Text style={{ marginLeft: 5, color: '#2196F3', fontWeight: '600' }}>
        Accueil
      </Text>
    </TouchableOpacity>
  );
};

export default HeaderRight;