import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";

export default function StaticPage({ title }) {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (title === "Our Brands") {
      setLoading(true);
      apiRequest("/brands")
        .then((data) => setBrands(Array.isArray(data) ? data : []))
        .catch(() => setBrands([]))
        .finally(() => setLoading(false));
    }
  }, [title]);

  if (title === "Our Brands") {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold mb-2">Our Brands</h1>
        <p className="text-slate-600 text-sm mb-8">
          Trusted medical & surgical equipment brands supplied by SVD Surgical.
        </p>

        {loading ? (
          <p className="text-sm text-slate-500">Loading brands...</p>
        ) : brands.length === 0 ? (
          <p className="text-sm text-slate-500">No brands added yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {brands.map((b) => (
              <div
                key={b.id || b.name}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition"
              >
                <h2 className="text-lg font-bold text-slate-900 mb-2">{b.name}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {b.description || "Genuine quality medical & surgical supplies."}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-3">{title}</h1>
      <p className="text-slate-600 text-sm leading-relaxed">
        Configure or customize your {title.toLowerCase()} content for SVD Surgical here.
      </p>
    </div>
  );
}