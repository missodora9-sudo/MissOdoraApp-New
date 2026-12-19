import React, { createContext, useContext, useEffect, useState } from "react";
import { db } from "../src/firebaseConfig";
import { collection, getDocs } from "firebase/firestore";

const ProduitsContext = createContext();
export const useProduits = () => useContext(ProduitsContext);

export const ProduitsProvider = ({ children }) => {
  const [produits, setProduits] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchProduits = async () => {
    try {
      const snapshot = await getDocs(collection(db, "produits"));
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setProduits(data);
    } catch (err) {
      console.error("❌ Erreur chargement produits :", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProduits();
  }, []);

  return (
    <ProduitsContext.Provider value={{ produits, loading }}>
      {children}
    </ProduitsContext.Provider>
  );
};
