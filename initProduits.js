// initProduits.js
import { db } from "./firebaseNode.js";
import { collection, doc, setDoc } from "firebase/firestore";

// --- Tous les produits à ajouter dans Firestore avec contenances ---
const produits = [
  // ------------------------ PRODUITS GÉNÉRAUX ------------------------
  {
    id: 1,
    nom: "Chanel N°5",
    type: "Eau de parfum",
    description: "Parfum emblématique...",
    marque: "Chanel",
    stockInfini: true,
    imageUrl: "",
    contenances: { "50ml": { prix: 89.9 }, "100ml": { prix: 129.9 } },
  },
  {
    id: 2,
    nom: "Coco Mademoiselle",
    type: "Eau de parfum",
    description: "Fragrance fraîche...",
    marque: "Chanel",
    stockInfini: true,
    imageUrl: "",
    contenances: { "50ml": { prix: 95.5 }, "100ml": { prix: 139.9 } },
  },
  {
    id: 3,
    nom: "J'adore",
    type: "Eau de parfum",
    description: "Parfum luxueux...",
    marque: "Dior",
    stockInfini: true,
    imageUrl: "",
    contenances: { "50ml": { prix: 92.0 }, "100ml": { prix: 135.0 } },
  },
  {
    id: 4,
    nom: "Sauvage",
    type: "Eau de toilette",
    description: "Une fragrance sauvage...",
    marque: "Dior",
    stockInfini: true,
    imageUrl: "",
    contenances: { "50ml": { prix: 87.5 }, "100ml": { prix: 124.0 } },
  },
  {
    id: 5,
    nom: "Bright Crystal",
    type: "Eau de toilette",
    description: "Radieux et sensuel...",
    marque: "Versace",
    stockInfini: true,
    imageUrl: "",
    contenances: { "50ml": { prix: 78.0 }, "100ml": { prix: 112.0 } },
  },
  {
    id: 6,
    nom: "Eros",
    type: "Eau de toilette",
    description: "Parfum intense...",
    marque: "Versace",
    stockInfini: true,
    imageUrl: "",
    contenances: { "50ml": { prix: 82.0 }, "100ml": { prix: 118.0 } },
  },
  {
    id: 7,
    nom: "Miss Dior",
    type: "Eau de parfum",
    description: "En 1947, Miss Dior est née...",
    marque: "Dior",
    stockInfini: true,
    imageUrl: "",
    contenances: { "50ml": { prix: 92.5 }, "100ml": { prix: 138.0 } },
  },
  {
    id: 8,
    nom: "Dubai Oud",
    type: "Eau de parfum",
    description: "Fragrance orientale...",
    marque: "Parfum Dubai",
    stockInfini: true,
    imageUrl: "",
    contenances: { "50ml": { prix: 65.0 }, "100ml": { prix: 95.0 } },
  },
  {
    id: 9,
    nom: "Lacoste Essential",
    type: "Eau de toilette",
    description: "Fraîcheur dynamique...",
    marque: "Lacoste",
    stockInfini: true,
    imageUrl: "",
    contenances: { "50ml": { prix: 55.0 }, "100ml": { prix: 78.0 } },
  },
  {
    id: 10,
    nom: "Boss Bottled",
    type: "Eau de toilette",
    description: "Élégance moderne...",
    marque: "Hugo Boss",
    stockInfini: true,
    imageUrl: "",
    contenances: { "50ml": { prix: 72.0 }, "100ml": { prix: 105.0 } },
  },

  // ------------------------ COLLECTION DUBAI ------------------------
  // OUD DE DUBAI
  {
    id: 101,
    nom: "DUBAI OUD ROYAL",
    type: "Eau de Parfum Homme",
    description: "Un parfum oriental luxueux aux notes d'oud authentique...",
    marque: "OUD DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-oud-royal.png",
    contenances: { "50ml": { prix: 149.99 }, "100ml": { prix: 199.99 } },
  },
  {
    id: 102,
    nom: "MIDNIGHT OUD NOIR",
    type: "Eau de Parfum Homme",
    description: "Oud noir intense pour les nuits mystérieuses...",
    marque: "OUD DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-midnight-oud.png",
    contenances: { "50ml": { prix: 159.99 }, "100ml": { prix: 219.99 } },
  },
  {
    id: 103,
    nom: "OUD SAHARA",
    type: "Eau de Parfum Unisexe",
    description: "Capte l'essence pure du désert...",
    marque: "OUD DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-oud-sahara.png",
    contenances: { "50ml": { prix: 139.99 }, "100ml": { prix: 189.99 } },
  },
  {
    id: 104,
    nom: "AL KHALEEJ OUD",
    type: "Extrait de Parfum Homme",
    description: "L'oud le plus précieux du Golfe, vieilli pendant 10 ans...",
    marque: "OUD DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-al-khaleej-oud.png",
    contenances: { "50ml": { prix: 249.99 }, "100ml": { prix: 349.99 } },
  },

  // GOLD DE DUBAI
  {
    id: 201,
    nom: "DUBAI GOLD ELIXIR",
    type: "Eau de Parfum Homme",
    description: "Parfum doré aux notes ambrées et épicées...",
    marque: "GOLD DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-gold-elixir.png",
    contenances: { "50ml": { prix: 179.99 }, "100ml": { prix: 249.99 } },
  },
  {
    id: 202,
    nom: "BURJ KHALIFA GOLD",
    type: "Eau de Parfum Homme",
    description: "Une fragrance audacieuse...",
    marque: "GOLD DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-burj-khalifa-gold.png",
    contenances: { "50ml": { prix: 199.99 }, "100ml": { prix: 279.99 } },
  },
  {
    id: 203,
    nom: "DESERT GOLD",
    type: "Eau de Parfum Femme",
    description: "L'or du désert capturé dans un flacon...",
    marque: "GOLD DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-desert-gold.png",
    contenances: { "50ml": { prix: 169.99 }, "100ml": { prix: 229.99 } },
  },

  // DESERT DE DUBAI
  {
    id: 301,
    nom: "DESERT NIGHT",
    type: "Eau de Parfum Homme",
    description: "Capte l'essence mystérieuse du désert la nuit...",
    marque: "DESERT DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-desert-night.png",
    contenances: { "50ml": { prix: 155.5 }, "100ml": { prix: 210.0 } },
  },
  {
    id: 302,
    nom: "SAHARA WINDS",
    type: "Eau de Parfum Unisexe",
    description: "Les vents chauds du Sahara...",
    marque: "DESERT DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-sahara-winds.png",
    contenances: { "50ml": { prix: 134.99 }, "100ml": { prix: 189.99 } },
  },
  {
    id: 303,
    nom: "OASIS SECRET",
    type: "Eau de Parfum Femme",
    description: "La fraîcheur cachée d'une oasis...",
    marque: "DESERT DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-oasis-secret.png",
    contenances: { "50ml": { prix: 149.99 }, "100ml": { prix: 205.0 } },
  },

  // ROYAL DE DUBAI
  {
    id: 401,
    nom: "ROYAL BOUQUET",
    type: "Eau de Parfum Femme",
    description: "Un bouquet floral royal et envoûtant...",
    marque: "ROYAL DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-royal-bouquet.png",
    contenances: { "50ml": { prix: 192.99 }, "100ml": { prix: 259.99 } },
  },
  {
    id: 402,
    nom: "EMIRI",
    type: "Extrait de Parfum Femme",
    description: "Une création exclusive...",
    marque: "ROYAL DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-emiri.png",
    contenances: { "50ml": { prix: 299.99 }, "100ml": { prix: 399.99 } },
  },
  {
    id: 403,
    nom: "SHEIKH",
    type: "Eau de Parfum Homme",
    description: "La fragrance du pouvoir et de la sagesse...",
    marque: "ROYAL DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-sheikh.png",
    contenances: { "50ml": { prix: 189.99 }, "100ml": { prix: 259.99 } },
  },

  // MODERN DUBAI
  {
    id: 501,
    nom: "DUBAI MARINA",
    type: "Eau de Toilette Homme",
    description: "L'énergie moderne de Dubai Marina...",
    marque: "MODERN DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-marina.png",
    contenances: { "50ml": { prix: 119.99 }, "100ml": { prix: 169.99 } },
  },
  {
    id: 502,
    nom: "PALM JUMEIRAH",
    type: "Eau de Parfum Femme",
    description: "L'élégance tropicale de l'île...",
    marque: "MODERN DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-palm-jumeirah.png",
    contenances: { "50ml": { prix: 159.99 }, "100ml": { prix: 219.99 } },
  },
  {
    id: 503,
    nom: "DUBAI SKYLINE",
    type: "Eau de Parfum Unisexe",
    description: "La silhouette futuriste de la ville...",
    marque: "MODERN DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-skyline.png",
    contenances: { "50ml": { prix: 139.99 }, "100ml": { prix: 199.99 } },
  },

  // HERITAGE DE DUBAI
  {
    id: 601,
    nom: "AL BASTAKIYA",
    type: "Eau de Parfum Homme",
    description: "Inspiré par le quartier historique de Bastakiya...",
    marque: "HERITAGE DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-bastakiya.png",
    contenances: { "50ml": { prix: 129.99 }, "100ml": { prix: 189.99 } },
  },
  {
    id: 602,
    nom: "DHOW PERFUME",
    type: "Eau de Parfum Unisexe",
    description: "L'essence des voyages en dhow...",
    marque: "HERITAGE DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-dhow.png",
    contenances: { "50ml": { prix: 114.99 }, "100ml": { prix: 169.99 } },
  },
  {
    id: 603,
    nom: "PEARL DIVER",
    type: "Eau de Toilette Homme",
    description: "Hommage aux plongeurs de perles...",
    marque: "HERITAGE DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-pearl-diver.png",
    contenances: { "50ml": { prix: 109.99 }, "100ml": { prix: 159.99 } },
  },

  // EXCLUSIVE DE DUBAI
  {
    id: 701,
    nom: "DUBAI DIAMOND",
    type: "Eau de Parfum Femme",
    description: "Aussi précieux qu'un diamant...",
    marque: "EXCLUSIVE DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-diamond.png",
    contenances: { "50ml": { prix: 299.99 }, "100ml": { prix: 399.99 } },
  },
  {
    id: 702,
    nom: "SEVEN STAR",
    type: "Extrait de Parfum Homme",
    description: "Inspiré par le célèbre hôtel Burj Al Arab...",
    marque: "EXCLUSIVE DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-seven-star.png",
    contenances: { "50ml": { prix: 399.99 }, "100ml": { prix: 549.99 } },
  },
  {
    id: 703,
    nom: "MILLIONAIRE'S CLUB",
    type: "Eau de Parfum Unisexe",
    description: "Exclusivement créé pour les membres du club...",
    marque: "EXCLUSIVE DE DUBAI",
    stockInfini: true,
    imageUrl:
      "https://raw.githubusercontent.com/missodora9-sudo/missodora-backend-server/main/dubai/dubai-millionaire.png",
    contenances: { "50ml": { prix: 249.99 }, "100ml": { prix: 349.99 } },
  },
];

// --- Fonction d'ajout dans Firestore ---
const ajouterProduits = async () => {
  try {
    const produitsCol = collection(db, "produits");

    console.log("🚀 DÉBUT IMPORT DES PRODUITS");
    console.log(`📊 Total produits à importer: ${produits.length}`);
    console.log("=".repeat(60));

    let succes = 0;

    for (const produit of produits) {
      const produitRef = doc(produitsCol, produit.id.toString());
      await setDoc(produitRef, produit);
      console.log(`✅ ${produit.nom} (${produit.marque})`);
      succes++;
    }

    console.log("=".repeat(60));
    console.log("🎉 IMPORT TERMINÉ AVEC SUCCÈS !");
    console.log(`✅ Produits importés: ${succes}/${produits.length}`);
  } catch (error) {
    console.error("❌ Erreur lors de l'ajout des produits :", error);
  }
};

ajouterProduits();
