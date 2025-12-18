const ajouterAuPanier = (produit) => {
  // Évite les doublons et gère les quantités
  const existeDeja = panier.find(item => item.id === produit.id);
  
  if (existeDeja) {
    // Augmente la quantité si déjà dans le panier
    setPanier(panier.map(item =>
      item.id === produit.id 
        ? { ...item, quantite: (item.quantite || 1) + 1 }
        : item
    ));
  } else {
    // Ajoute le produit avec quantité 1
    setPanier([...panier, { ...produit, quantite: 1 }]);
  }
};