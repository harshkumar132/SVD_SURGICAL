import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const { addToCart, settings } = useStore();

  useEffect(() => {
    const q = search ? `?search=${encodeURIComponent(search)}` : "";
    apiRequest(`/products${q}`).then(setProducts).catch(() => {});
  }, [search]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-10 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-2xl font-bold">Products Catalog</h1>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products..." className="border border-slate-300 rounded-xl px-4 py-2 text-sm w-64" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {products.map(p => (
          <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
            <div className="text-xs text-teal-700 font-semibold">{p.brand} • {p.model}</div>
            <div className="font-semibold text-sm my-1">{p.name}</div>
            <p className="text-xs text-slate-500 mb-3 flex-1">{p.short_desc}</p>
            <div className="flex justify-between items-center mb-3">
              <span className="font-bold">{settings.currency} {(p.discount_price || p.price).toLocaleString()}</span>
              <span className="text-xs">{p.stock > 0 ? `In Stock (${p.stock})` : "Out of Stock"}</span>
            </div>
            <button disabled={p.stock <= 0} onClick={() => addToCart(p, 1)} className="bg-teal-600 disabled:bg-slate-200 text-white text-xs font-semibold py-2 rounded-xl">Add to Cart</button>
          </div>
        ))}
      </div>
    </div>
  );
}
