import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

export default function HomePage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const { addToCart, settings } = useStore();

  useEffect(() => {
    apiRequest("/products?sort=featured").then(setProducts).catch(() => {});
    apiRequest("/categories").then(setCategories).catch(() => {});
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 py-10 space-y-10">
      <section className="bg-gradient-to-r from-slate-900 to-teal-800 text-white rounded-3xl p-10">
        <h1 className="text-3xl md:text-5xl font-extrabold mb-3">Certified Medical & Surgical Equipment</h1>
        <p className="text-slate-200 max-w-xl mb-6">Order instruments, diagnostics, disposables, dressing materials, hospital furniture, and lab supplies directly via WhatsApp or checkout.</p>
        <Link to="/products" className="bg-teal-400 text-slate-950 font-bold px-6 py-3 rounded-xl inline-block">Browse Catalog</Link>
      </section>
      <section>
        <h2 className="text-xl font-bold mb-4">Categories</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {categories.map(c => (
            <Link key={c.id} to={`/products?category=${c.id}`} className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-teal-500">
              <div className="font-semibold text-sm">{c.name}</div>
              <div className="text-xs text-slate-500 mt-1">{c.description}</div>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className="text-xl font-bold mb-4">Featured Products</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {products.slice(0, 8).map(p => (
            <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
              {p.images?.[0] ? (
                <img
                  src={p.images[0]}
                  alt={p.name}
                  className="w-full h-44 object-cover rounded-xl mb-3 bg-slate-100"
                />
              ) : (
                <div className="w-full h-44 rounded-xl mb-3 bg-slate-100 text-slate-400 text-xs flex items-center justify-center">
                  No Image
                </div>
              )}
              <div className="font-semibold text-sm mb-1">{p.name}</div>
              <div className="text-xs text-slate-500 mb-3 flex-1">{p.short_desc}</div>
              <div className="font-bold mb-3">{settings.currency} {(p.discount_price || p.price).toLocaleString()}</div>
              <button onClick={() => addToCart(p, 1)} className="bg-teal-600 text-white text-xs font-semibold py-2 rounded-xl">Add to Cart</button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}