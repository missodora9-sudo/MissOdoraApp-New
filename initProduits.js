// initProduits.js
import { db } from "./firebaseNode.js";
import { collection, doc, setDoc } from "firebase/firestore";

// --- Tous les produits à ajouter dans Firestore ---
const produits = [
  {
    id: 1,
    nom: "Chanel N°5",
    type: "Eau de parfum",
    prix: 89.9,
    description: "Parfum emblématique...",
    marque: "Chanel",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 2,
    nom: "Coco Mademoiselle",
    type: "Eau de parfum",
    prix: 95.5,
    description: "Fragrance fraîche...",
    marque: "Chanel",
    stock: 5,
    imageUrl: ""
  },
  {
    id: 3,
    nom: "J'adore",
    type: "Eau de parfum",
    prix: 92.0,
    description: "Parfum luxueux...",
    marque: "Dior",
    stock: 12,
    imageUrl: ""
  },
  {
    id: 4,
    nom: "Sauvage",
    type: "Eau de toilette",
    prix: 87.5,
    description: "Une fragrance sauvage...",
    marque: "Dior",
    stock: 0,
    imageUrl: ""
  },
  {
    id: 5,
    nom: "Bright Crystal",
    type: "Eau de toilette",
    prix: 78.0,
    description: "Radieux et sensuel...",
    marque: "Versace",
    stock: 8,
    imageUrl: ""
  },
  {
    id: 6,
    nom: "Eros",
    type: "Eau de toilette",
    prix: 82.0,
    description: "Parfum intense...",
    marque: "Versace",
    stock: 20,
    imageUrl: ""
  },
  {
    id: 7,
    nom: "Miss Dior",
    type: "Eau de parfum",
    prix: 92.5,
    description: "En 1947, Miss Dior est née...",
    marque: "Dior",
    stock: 7,
    imageUrl: ""
  },
  {
    id: 8,
    nom: "Dubai Oud",
    type: "Eau de parfum",
    prix: 65.0,
    description: "Fragrance orientale...",
    marque: "Parfum Dubai",
    stock: 15,
    imageUrl: ""
  },
  {
    id: 9,
    nom: "Lacoste Essential",
    type: "Eau de toilette",
    prix: 55.0,
    description: "Fraîcheur dynamique...",
    marque: "Lacoste",
    stock: 12,
    imageUrl: ""
  },
  {
    id: 10,
    nom: "Boss Bottled",
    type: "Eau de toilette",
    prix: 72.0,
    description: "Élégance moderne...",
    marque: "Hugo Boss",
    stock: 10,
    imageUrl: ""
  },

  // ---------------------------------------------------
  // 🔥 TES PRODUITS PERSONNALISÉS (Azzaro / Balenciaga)
  // ---------------------------------------------------

  {
    id: 13,
    nom: "Azzaro Pour Elle",
    type: "Eau de parfum - Femme",
    prix: 94.50,
    description: `Azzaro Pour Elle – Un hymne à l’élégance féminine...`,
    marque: "Azzaro",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 14,
    nom: "Balenciaga Paris",
    type: "10, Avenue George V – Eau de parfum",
    prix: 94.50,
    description: `Balenciaga Paris 10 Avenue George V...`,
    marque: "Balenciaga",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 15,
    nom: "Wanted Forever Elixir",
    type: "Eau de parfum Homme",
    prix: 92.00,
    description: `Azzaro Forever Wanted Elixir – L’essence ultime...`,
    marque: "Azzaro",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 16,
    nom: "Chrome Azure",
    type: "Eau de toilette Homme",
    prix: 92.00,
    description: `Chrome Azure Eau de toilette...`,
    marque: "Azzaro",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 17,
    nom: "The Most Wanted Intense",
    type: "Eau de toilette Homme",
    prix: 92.00,
    description: `The Most Wanted Intense...`,
    marque: "Azzaro",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 18,
    nom: "Chrome Legend Edition 2023",
    type: "Eau de toilette Homme",
    prix: 92.00,
    description: `Chrome Legend Edition 2023...`,
    marque: "Azzaro",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 19,
    nom: "Chrome Parfum",
    type: "Eau de parfum Homme",
    prix: 92.00,
    description: `Chrome Parfum...`,
    marque: "Azzaro",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 20,
    nom: "Wanted",
    type: "Eau de parfum Homme",
    prix: 92.00,
    description: `Wanted Eau de Parfum...`,
    marque: "Azzaro",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 21,
    nom: "Azzaro Sport",
    type: "Eau de toilette Homme",
    prix: 92.00,
    description: `Azzaro Sport...`,
    marque: "Azzaro",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 22,
    nom: "Azzaro Pour Homme Cologne Intense",
    type: "Eau de toilette Homme",
    prix: 92.00,
    description: `Azzaro Pour Homme Cologne Intense...`,
    marque: "Azzaro",
    stock: 10,
    imageUrl: ""
  },
  {
    id: 23,
    nom: "Azzaro Wanted Girl By Night",
    type: "Eau de parfum Femme",
    prix: 82.00,
    description: `Wanted Girl by Night...`,
    marque: "Azzaro",
    stock: 10,
    imageUrl: ""
  }
];

// --- Fonction d'ajout dans Firestore ---
const ajouterProduits = async () => {
  try {
    const produitsCol = collection(db, "produits");

    for (const produit of produits) {
      const produitRef = doc(produitsCol, produit.id.toString());
      await setDoc(produitRef, produit);
      console.log(`✅ Produit ajouté : ${produit.nom}`);
    }

    console.log("🎉 Tous les produits ont été ajoutés avec succès !");
  } catch (error) {
    console.error("❌ Erreur lors de l'ajout des produits :", error);
  }
};

ajouterProduits();
