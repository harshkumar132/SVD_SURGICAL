import { createContext, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api/client";

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [settings, setSettings] = useState({
    shop_name: "SVD Surgical",
    currency: "PKR",
    delivery_fee: 200,
    free_delivery_min: 15000,
    phone: "03161397481",
    whatsapp: "923161397481",
    email: "harshrohra573@gmail.com",
    primary_color: "#0a0a0a",
    accent_color: "#dc2626",
    bg_color: "#ffffff",
    text_color: "#0a0a0a",
    font_family: "Inter, system-ui, sans-serif",
    banners: [],
  });
  const [token, setToken] = useState(localStorage.getItem("admin_token") || "");

  useEffect(() => {
    apiRequest("/settings")
      .then((data) => {
        if (data?.shop_name) {
          setSettings((prev) => ({ ...prev, ...data }));
        }
      })
      .catch(() => {});
  }, []);

  // Apply Admin theme colors & font globally to the entire website
  useEffect(() => {
    const root = document.documentElement;
    if (settings?.primary_color) root.style.setProperty("--brand-primary", settings.primary_color);
    if (settings?.accent_color) root.style.setProperty("--brand-accent", settings.accent_color);
    if (settings?.bg_color) root.style.setProperty("--brand-bg", settings.bg_color);
    if (settings?.text_color) root.style.setProperty("--brand-text", settings.text_color);
    if (settings?.font_family) root.style.setProperty("--brand-font", settings.font_family);
  }, [settings]);

  const addToCart = (product, qty = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: Math.min(product.stock, copy[idx].qty + qty) };
        return copy;
      }
      return [...prev, { product, qty: Math.min(product.stock, qty) }];
    });
  };

  const removeFromCart = (id) => setCart((prev) => prev.filter((i) => i.product.id !== id));
  const clearCart = () => setCart([]);

  return (
    <StoreContext.Provider
      value={{ cart, addToCart, removeFromCart, clearCart, settings, setSettings, token, setToken }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export const useStore = () => useContext(StoreContext);