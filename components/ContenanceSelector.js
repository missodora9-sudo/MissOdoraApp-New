import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function ContenanceSelector({ options = [], onSelect }) {
  const [selected, setSelected] = useState(options[0] || null);

  const handleSelect = (option) => {
    setSelected(option);
    if (onSelect) onSelect(option);
  };

  return (
    <View style={styles.container}>
      {options.map((option) => (
        <TouchableOpacity
          key={option.taille}
          style={[
            styles.option,
            selected === option && styles.optionSelected
          ]}
          onPress={() => handleSelect(option)}
        >
          <Text style={[
            styles.optionText,
            selected === option && styles.optionTextSelected
          ]}>
            {option.taille} - {option.prix}€
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: 15,
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ccc',
    backgroundColor: '#fff',
  },
  optionSelected: {
    borderColor: '#4c669f',
    backgroundColor: '#e6f0ff',
  },
  optionText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  optionTextSelected: {
    color: '#4c669f',
    fontWeight: '700',
  },
});
