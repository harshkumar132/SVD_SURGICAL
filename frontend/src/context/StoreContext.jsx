import { createContext, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api/client";

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [settings, setSettings] = useState({ shop_name: "MedCore Surgical", currency: "PKR", delivery_fee: 350, free_delivery_min: 15000, whatsapp: "923005550192" });
  const [token, setToken] = useState(localStorage.getItem("admin_token") || "");

  useEffect(() => {
    apiRequest("/settings").then(data => { if (data?.shop_name) setSettings(data); }).catch(() => {});
  }, []);

  const addToCart = (product, qty = 1) => {
    setCart(prev => {
      const idx = prev.findIndex(i => i.product.id === product.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: Math.min(product.stock, copy[idx].qty + qty) };
        return copy;
      }
      return [...prev, { product, qty: Math.min(product.stock, qty) }];
    });
  };

  const removeFromCart = (id) => setCart(prev => prev.filter(i => i.product.id !== id));
  const clearCart = () => setCart([]);

  return (
    <StoreContext.Provider value={{ cart, addToCart, removeFromCart, clearCart, settings, setSettings, token, setToken }}>
      {children}
    </StoreContext.Provider>
  );
}

export const useStore = () => useContext(StoreContext);
