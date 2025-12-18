import React, { useState, useRef } from "react";
import { 
  View, Text, FlatList, Image, TouchableOpacity, StyleSheet, TextInput, Animated, Dimensions 
} from "react-native";

const { width } = Dimensions.get("window");
const SCALE = width / 390; // iPhone 12 width = 390px

let marques = [
  { id: "1", nom: "Versace", image: require("../assets/images/parfum_a.png") },
  { id: "2", nom: "Dior", image: require("../assets/images/parfum_b.png") },
  { id: "3", nom: "Chanel", image: require("../assets/images/parfum_c.png") },
  { id: "4", nom: "Parfum Dubai", image: require("../assets/images/parfum_d.png") },
  { id: "5", nom: "Lacoste", image: require("../assets/images/parfum_e.png") },
  { id: "6", nom: "Hugo Boss", image: require("../assets/images/parfum_f.png") },
  { id: "7", nom: "Guess", image: require("../assets/images/parfum_i.png") },
  { id: "8", nom: "Paco Rabanne", image: require("../assets/images/parfum_J.png") },
  { id: "9", nom: "kenzo", image: require("../assets/images/parfum_k.png") },
  { id: "10", nom: "Guerlain", image: require("../assets/images/parfum_l.png") },
  { id: "11", nom: "Azzaro", image: require("../assets/images/parfum_m.png") },
  { id: "12", nom: "Chloe", image: require("../assets/images/parfum_n.png") },
  { id: "13", nom: "Diesel", image: require("../assets/images/parfum_o.png") },
  { id: "14", nom: "Hermes", image: require("../assets/images/parfum_p.png") },
  { id: "15", nom: "Yves st Laurent", image: require("../assets/images/parfum_q.png") },
  { id: "16", nom: "Mont Blanc", image: require("../assets/images/parfum_r.png") },
  { id: "17", nom: "Lancome", image: require("../assets/images/parfum_s.png") },
  { id: "18", nom: "Cacharel", image: require("../assets/images/parfum_t.png") },
  { id: "19", nom: "Lancel", image: require("../assets/images/parfum_u.png") },
  { id: "20", nom: "Narciso Rodriguez", image: require("../assets/images/parfum_v.png") },
  { id: "21", nom: "Gucci", image: require("../assets/images/parfum_w.png") },
  { id: "22", nom: "Giorgio Armani", image: require("../assets/images/parfum_x.png") },
  { id: "23", nom: "Calvin Klein", image: require("../assets/images/parfum_y.png") },
  { id: "24", nom: "Karl Lagerferld", image: require("../assets/images/parfum_z.png") },
  { id: "25", nom: "Lanvin", image: require("../assets/images/parfum_a1.png") },
  { id: "26", nom: "Cerruti", image: require("../assets/images/parfum_b1.png") },
  { id: "27", nom: "Thierry Mugler", image: require("../assets/images/parfum_c1.png") },
  { id: "28", nom: "Nina Ricci", image: require("../assets/images/parfum_d1.png") },
  { id: "29", nom: "Prada", image: require("../assets/images/parfum_e1.png") },
  { id: "30", nom: "Burberry", image: require("../assets/images/parfum_f1.png") },
  { id: "31", nom: "Boucheron", image: require("../assets/images/parfum_g1.png") },
  { id: "32", nom: "Givenchy", image: require("../assets/images/parfum_h1.png") },
  { id: "33", nom: "Lolita Lempicka", image: require("../assets/images/parfum_i1.png") },
  { id: "34", nom: "Caron", image: require("../assets/images/parfum_j1.png") },
  { id: "35", nom: "Cartier", image: require("../assets/images/parfum_k1.png") },
  { id: "36", nom: "Dolce Gabbana", image: require("../assets/images/parfum_L1.png") },
  { id: "37", nom: "Jean Paul Gaultier", image: require("../assets/images/parfum_M1.png") },
  { id: "38", nom: "Rochas", image: require("../assets/images/parfum_n1.png") },
  { id: "39", nom: "Ungaro", image: require("../assets/images/parfum_o1.png") },
  { id: "40", nom: "Balenciaga", image: require("../assets/images/parfum_p1.png") },
  { id: "41", nom: "Balmain", image: require("../assets/images/parfum_q1.png") },
  { id: "42", nom: "Benetton", image: require("../assets/images/parfum_r1.png") },
  { id: "43", nom: "Bulgari", image: require("../assets/images/parfum_s1.png") },
  { id: "44", nom: "Carolina Herrera", image: require("../assets/images/parfum_t1.png") },
  { id: "45", nom: "By Kilian", image: require("../assets/images/parfum_u1.png") },
  { id: "46", nom: "Chantal Thomass", image: require("../assets/images/parfum_v1.png") },
  { id: "47", nom: "Christian Louboutin", image: require("../assets/images/parfum_w1.png") },
  { id: "48", nom: "Courrèges", image: require("../assets/images/parfum_x1.png") },
  { id: "49", nom: "Clinique", image: require("../assets/images/parfum_y1.png") },
  { id: "50", nom: "Davidoff", image: require("../assets/images/parfum_z1.png") },
  { id: "51", nom: "Coach", image: require("../assets/images/parfum_a2.png") },
  { id: "52", nom: "Elie Saab", image: require("../assets/images/parfum_b2.png") },
  { id: "53", nom: "Escada", image: require("../assets/images/parfum_c2.png") },
  { id: "54", nom: "Guy Laroche", image: require("../assets/images/parfum_d2.png") },
  { id: "55", nom: "Hanae Mori", image: require("../assets/images/parfum_e2.png") },
  { id: "56", nom: "Louis Vuitton", image: require("../assets/images/parfum_f2.png") },
  { id: "57", nom: "Marc Jacobs", image: require("../assets/images/parfum_g2.png") },
  { id: "58", nom: "Mauboussin", image: require("../assets/images/parfum_h2.png") },
  { id: "59", nom: "Michael Kors", image: require("../assets/images/parfum_i2.png") },
  { id: "60", nom: "Miu Miu", image: require("../assets/images/parfum_j2.png") },
  { id: "61", nom: "Montana", image: require("../assets/images/parfum_k2.png") },
  { id: "62", nom: "Paloma Picasso", image: require("../assets/images/parfum_l2.png") },
  { id: "63", nom: "Police", image: require("../assets/images/parfum_m2.png") },
  { id: "64", nom: "Ralph Lauren", image: require("../assets/images/parfum_n2.png") },
  { id: "65", nom: "Roberto Cavalli", image: require("../assets/images/parfum_o2.png") },
  { id: "66", nom: "Repetto", image: require("../assets/images/parfum_p2.png") },
  { id: "67", nom: "Reminiscence", image: require("../assets/images/parfum_q2.png") },
  { id: "68", nom: "Valentino", image: require("../assets/images/parfum_r2.png") },
  { id: "69", nom: "Tom Ford", image: require("../assets/images/parfum_s2.png") },
  { id: "70", nom: "Van Cleef & Arpels", image: require("../assets/images/parfum_t2.png") },
  { id: "71", nom: "Viktor & Rolf", image: require("../assets/images/parfum_u2.png") },
  { id: "72", nom: "Zadig & Voltaire", image: require("../assets/images/parfum_v2.png") },
];

// 🔥 TRI ALPHABÉTIQUE DES MARQUES
marques = marques.sort((a, b) => a.nom.localeCompare(b.nom));


export default function MarquesScreen({ navigation }) {
  const [recherche, setRecherche] = useState("");
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const marquesFiltrees = marques.filter(m =>
    m.nom.toLowerCase().includes(recherche.toLowerCase())
  );

  const handleSearchChange = (text) => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 150 * SCALE,
      useNativeDriver: true,
    }).start(() => {
      setRecherche(text);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 250 * SCALE,
        useNativeDriver: true,
      }).start();
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.titre}>Nos Marques</Text>

      <TextInput
        style={styles.rechercheInput}
        placeholder="🔍 Rechercher une marque..."
        value={recherche}
        onChangeText={handleSearchChange}
        clearButtonMode="while-editing"
      />

      <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
        {marquesFiltrees.length === 0 ? (
          <Text style={styles.noResult}>Aucune marque trouvée 😕</Text>
        ) : (
          <FlatList
            data={marquesFiltrees}
            keyExtractor={(item) => item.id}
            numColumns={2}
            contentContainerStyle={{ paddingBottom: 30 * SCALE }}
            columnWrapperStyle={{ justifyContent: 'space-between' }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.carte}
                onPress={() => navigation.navigate("Catalogue", { marque: item.nom })}
              >
                <Image source={item.image} style={styles.image} />
                <Text style={styles.nom}>{item.nom}</Text>
              </TouchableOpacity>
            )}
          />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", paddingHorizontal: 15 * SCALE, paddingTop: 20 * SCALE },
  titre: { fontSize: 24 * SCALE, fontWeight: "700", textAlign: "center", marginVertical: 20 * SCALE, color: "#333" },
  rechercheInput: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 20 * SCALE,
    paddingVertical: 12 * SCALE,
    paddingHorizontal: 15 * SCALE,
    marginBottom: 15 * SCALE,
    fontSize: 16 * SCALE,
    backgroundColor: "#f2f2f2",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3 * SCALE,
  },
  carte: { 
    width: (width / 2 - 25) * SCALE,
    marginBottom: 15 * SCALE,
    alignItems: "center",
    backgroundColor: "#fefefe",
    padding: 12 * SCALE,
    borderRadius: 20 * SCALE,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4 * SCALE,
  },
  image: { 
    width: "100%", 
    height: (width / 2 - 25) * SCALE, 
    borderRadius: 15 * SCALE, 
    resizeMode: "contain" 
  },
  nom: { marginTop: 8 * SCALE, fontSize: 16 * SCALE, fontWeight: "600", color: "#333", textAlign: "center" },
  noResult: { textAlign: 'center', marginTop: 50 * SCALE, fontSize: 16 * SCALE, color: '#999' },
});
