// data/stock.js
// ✅ FICHIER STATIQUE (PAS DE QUANTITÉ ICI)

// ===============================
// 1. Contenances par produit
// ===============================
const CONTENANCES_PAR_PRODUIT = {
  "101": ["30ml", "50ml", "100ml"],
  "102": ["50ml", "100ml"],
  "103": ["50ml", "100ml"],
  "104": ["15ml", "30ml"],

  "201": ["50ml", "100ml"],
  "202": ["100ml"],
  "203": ["50ml", "100ml"],

  "301": ["50ml", "100ml"],
  "302": ["100ml"],
  "303": ["50ml", "100ml"],

  "401": ["50ml", "100ml"],
  "402": ["30ml"],
  "403": ["100ml"],

  "501": ["100ml", "150ml"],
  "502": ["75ml", "125ml"],
  "503": ["100ml"],

  "601": ["100ml"],
  "602": ["75ml"],
  "603": ["100ml"],

  "701": ["50ml"],
  "702": ["30ml"],
  "703": ["100ml"],
};

// ===============================
// 2. Noms des produits
// ===============================
const NOMS_PRODUITS = {
  "101": "DUBAI OUD ROYAL",
  "102": "MIDNIGHT OUD NOIR",
  "103": "OUD SAHARA",
  "104": "AL KHALEEJ OUD",

  "201": "DUBAI GOLD ELIXIR",
  "202": "BURJ KHALIFA GOLD",
  "203": "DESERT GOLD",

  "301": "DESERT NIGHT",
  "302": "SAHARA WINDS",
  "303": "OASIS SECRET",

  "401": "ROYAL BOUQUET",
  "402": "EMIRI",
  "403": "SHEIKH",

  "501": "DUBAI MARINA",
  "502": "PALM JUMEIRAH",
  "503": "DUBAI SKYLINE",

  "601": "AL BASTAKIYA",
  "602": "DHOW PERFUME",
  "603": "PEARL DIVER",

  "701": "DUBAI DIAMOND",
  "702": "SEVEN STAR",
  "703": "MILLIONAIRE'S CLUB",
};

// ===============================
// 3. Collections
// ===============================
const COLLECTIONS = {
  "101": "OUD DE DUBAI",
  "102": "OUD DE DUBAI",
  "103": "OUD DE DUBAI",
  "104": "OUD DE DUBAI",

  "201": "GOLD DE DUBAI",
  "202": "GOLD DE DUBAI",
  "203": "GOLD DE DUBAI",

  "301": "DESERT DE DUBAI",
  "302": "DESERT DE DUBAI",
  "303": "DESERT DE DUBAI",

  "401": "ROYAL DE DUBAI",
  "402": "ROYAL DE DUBAI",
  "403": "ROYAL DE DUBAI",

  "501": "MODERN DUBAI",
  "502": "MODERN DUBAI",
  "503": "MODERN DUBAI",

  "601": "HERITAGE DE DUBAI",
  "602": "HERITAGE DE DUBAI",
  "603": "HERITAGE DE DUBAI",

  "701": "EXCLUSIVE DE DUBAI",
  "702": "EXCLUSIVE DE DUBAI",
  "703": "EXCLUSIVE DE DUBAI",
};

// ===============================
// 4. Fonctions exportées
// ===============================
export const getNomProduit = (id) =>
  NOMS_PRODUITS[id] || `Produit ${id}`;

export const getCollectionProduit = (id) =>
  COLLECTIONS[id] || "Non classé";

export const getContenancesProduit = (id) =>
  CONTENANCES_PAR_PRODUIT[id] || [];

export const contenanceValidePourProduit = (produitId, contenance) =>
  CONTENANCES_PAR_PRODUIT[produitId]?.includes(contenance) || false;

export const getAllContenancesUniques = () => {
  const set = new Set();
  Object.values(CONTENANCES_PAR_PRODUIT).forEach(list =>
    list.forEach(c => set.add(c))
  );
  return Array.from(set).sort();
};
