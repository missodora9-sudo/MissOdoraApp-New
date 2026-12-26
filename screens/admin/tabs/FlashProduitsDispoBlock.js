// screens/admin/tabs/FlashProduitsDispoBlock.js
import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { styles } from "../styles";

export default function FlashProduitsDispoBlock({
  catalogueProduits,
  searchCatalogue,
  onSearchCatalogueChange,
  onSelectProduct,
}) {
  const filteredCatalogue = catalogueProduits.filter((p) => {
    const q = searchCatalogue.trim().toLowerCase();
    if (!q) return true;
    return (
      String(p.nom || "")
        .toLowerCase()
        .includes(q) ||
      String(p.id || "")
        .toLowerCase()
        .includes(q)
    );
  });

  return (
    <>
      <Text style={styles.sectionTitle}>Produits disponibles</Text>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un produit (nom ou ID)..."
          placeholderTextColor="#999"
          value={searchCatalogue}
          onChangeText={onSearchCatalogueChange}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchCatalogue.length > 0 && (
          <TouchableOpacity onPress={() => onSearchCatalogueChange("")}>
            <Text style={styles.clearSearch}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.formCard}>
        <Text style={styles.detail}>
          Utilise ces IDs pour créer une vente flash :
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: 10 }}
        >
          <View style={{ flexDirection: "row", gap: 8 }}>
            {filteredCatalogue.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={{
                  backgroundColor: "#0c0f2e",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: "#4b4329",
                  alignItems: "center",
                }}
                onPress={() => onSelectProduct(String(p.id))}
              >
                <Text
                  style={{
                    color: "#d4af37",
                    fontWeight: "bold",
                    fontSize: 12,
                  }}
                >
                  ID: {p.id}
                </Text>
                <Text
                  style={{ color: "#ffffff", fontSize: 10 }}
                  numberOfLines={1}
                >
                  {p.nom}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>
    </>
  );
}