import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  Headphones,
  Package,
  Search,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function BrandsView() {
  const { settings } = useStore();
  const shopName = settings?.shop_name || "SVD Surgical";

  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [letter, setLetter] = useState("ALL");
  const [sortBy, setSortBy] = useState("az");

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest("/brands").catch(() => []),
      apiRequest("/products").catch(() => []),
    ])
      .then(([brandData, prodData]) => {
        setBrands(Array.isArray(brandData) ? brandData : []);
        setProducts(Array.isArray(prodData) ? prodData : []);
      })
      .finally(() => setLoading(false));
  }, []);

  // Count products per brand dynamically (case-insensitive)
  const productCountByBrand = useMemo(() => {
    const counts = {};
    products.forEach((p) => {
      const key = String(p?.brand || "").trim().toLowerCase();
      if (!key) return;
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [products]);

  // Merge Admin brands + any extra brands present only on products
  const allBrands = useMemo(() => {
    const map = new Map();
    brands.forEach((b) => {
      const name = String(b?.name || "").trim();
      if (!name) return;
      map.set(name.toLowerCase(), {
        id: b.id || name,
        name,
        description: b.description || "",
        logo: b.logo || "",
        count: productCountByBrand[name.toLowerCase()] || 0,
      });
    });
    products.forEach((p) => {
      const name = String(p?.brand || "").trim();
      if (!name) return;
      const key = name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: name,
          name,
          description: "Quality medical and surgical products.",
          logo: "",
          count: productCountByBrand[key] || 0,
        });
      }
    });
    return Array.from(map.values());
  }, [brands, products, productCountByBrand]);

  // Available starting letters for subtle active styling
  const availableLetters = useMemo(() => {
    const set = new Set();
    allBrands.forEach((b) => {
      const ch = b.name.charAt(0).toUpperCase();
      if (ch) set.add(ch);
    });
    return set;
  }, [allBrands]);

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allBrands.filter((b) => {
      if (q) {
        const hay = `${b.name} ${b.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (letter !== "ALL") {
        if (!b.name.toUpperCase().startsWith(letter)) return false;
      }
      return true;
    });

    if (sortBy === "az") list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === "za") list.sort((a, b) => b.name.localeCompare(a.name));
    else if (sortBy === "popular") list.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    return list;
  }, [allBrands, search, letter, sortBy]);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: "var(--brand-bg)", color: "var(--brand-text)" }}
    >
      {/* 1. Top Hero Banner (Live Theme Colors) */}
      <section
        className="relative overflow-hidden text-white"
        style={{
          background:
            "linear-gradient(115deg, var(--brand-primary) 0%, color-mix(in srgb, var(--brand-primary) 82%, var(--brand-accent) 18%) 100%)",
        }}
      >
        <div
          className="pointer-events-none absolute -right-24 -top-24 w-96 h-96 rounded-full blur-3xl opacity-30"
          style={{ backgroundColor: "var(--brand-accent)" }}
        />
        <div
          className="pointer-events-none absolute left-1/3 bottom-0 w-72 h-72 rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: "var(--brand-accent)" }}
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
              Our Trusted{" "}
              <span style={{ color: "var(--brand-accent)" }}>Brands</span>
            </h1>
            <p className="text-sm sm:text-base text-white/80">
              Explore quality medical and surgical products from trusted brands at {shopName}.
            </p>
            <div
              className="h-1 w-24 rounded-full"
              style={{ backgroundColor: "var(--brand-accent)" }}
            />
          </div>

          <div className="hidden md:flex items-center gap-3 px-5 py-4 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm">
            <Award className="w-9 h-9" style={{ color: "var(--brand-accent)" }} />
            <div>
              <div className="text-2xl font-black text-white leading-none">
                {allBrands.length}+
              </div>
              <div className="text-[11px] uppercase tracking-wider text-white/75 font-semibold mt-1">
                Verified Brands
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Search Bar + Sort + A-Z Alphabet Filter */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-7 space-y-5 flex-1">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-45" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brands..."
              className="w-full pl-10 pr-4 py-2.5 rounded-full border text-sm focus:outline-none transition"
              style={{
                backgroundColor: "var(--brand-surface)",
                color: "var(--brand-text)",
                borderColor: "color-mix(in srgb, var(--brand-text) 18%, transparent)",
              }}
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-4 py-2.5 rounded-full border text-sm font-semibold focus:outline-none cursor-pointer"
            style={{
              backgroundColor: "var(--brand-surface)",
              color: "var(--brand-text)",
              borderColor: "color-mix(in srgb, var(--brand-text) 18%, transparent)",
            }}
          >
            <option value="az">Sort by: A - Z</option>
            <option value="za">Sort by: Z - A</option>
            <option value="popular">Sort by: Most Products</option>
          </select>
        </div>

        {/* Alphabet Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setLetter("ALL")}
            className="shrink-0 px-3.5 py-1 rounded-full text-xs font-bold transition border"
            style={
              letter === "ALL"
                ? {
                    backgroundColor: "var(--brand-primary)",
                    color: "#ffffff",
                    borderColor: "var(--brand-primary)",
                  }
                : {
                    backgroundColor: "var(--brand-surface)",
                    color: "var(--brand-text)",
                    borderColor: "color-mix(in srgb, var(--brand-text) 16%, transparent)",
                  }
            }
          >
            All
          </button>
          {ALPHABET.map((ch) => {
            const active = letter === ch;
            const hasItems = availableLetters.has(ch);
            return (
              <button
                key={ch}
                type="button"
                onClick={() => setLetter(ch)}
                className="shrink-0 w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center transition border"
                style={
                  active
                    ? {
                        backgroundColor: "var(--brand-primary)",
                        color: "#ffffff",
                        borderColor: "var(--brand-primary)",
                      }
                    : {
                        backgroundColor: "var(--brand-surface)",
                        color: "var(--brand-text)",
                        borderColor: "color-mix(in srgb, var(--brand-text) 14%, transparent)",
                        opacity: hasItems ? 1 : 0.45,
                      }
                }
              >
                {ch}
              </button>
            );
          })}
        </div>

        {/* 3. 5-Column Brand Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 pt-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-64 rounded-2xl animate-pulse border"
                style={{
                  backgroundColor: "var(--brand-surface)",
                  borderColor: "color-mix(in srgb, var(--brand-text) 10%, transparent)",
                }}
              />
            ))}
          </div>
        ) : filteredBrands.length === 0 ? (
          <div
            className="text-center py-16 rounded-2xl border border-dashed"
            style={{
              backgroundColor: "var(--brand-surface)",
              borderColor: "color-mix(in srgb, var(--brand-text) 20%, transparent)",
            }}
          >
            <p className="text-sm opacity-65 mb-3">No brands match your search.</p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setLetter("ALL");
              }}
              className="px-5 py-2 rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: "var(--brand-accent)" }}
            >
              Show All Brands
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 pt-2">
            {filteredBrands.map((b, idx) => {
              const barColor =
                idx % 2 === 0 ? "var(--brand-accent)" : "var(--brand-primary)";
              return (
                <div
                  key={b.id}
                  className="rounded-2xl border overflow-hidden flex flex-col transition hover:-translate-y-1 hover:shadow-xl"
                  style={{
                    backgroundColor: "var(--brand-surface)",
                    borderColor: "color-mix(in srgb, var(--brand-text) 14%, transparent)",
                  }}
                >
                  {/* Top Colored Accent Bar */}
                  <div className="h-1.5 w-full" style={{ backgroundColor: barColor }} />

                  <div className="p-5 flex flex-col items-center text-center flex-1">
                    {/* Brand Logo / Wordmark Area */}
                    <div className="h-16 w-full flex items-center justify-center mb-2">
                      {b.logo ? (
                        <img
                          src={b.logo}
                          alt={b.name}
                          className="max-h-14 max-w-full object-contain"
                        />
                      ) : (
                        <span
                          className="text-xl sm:text-2xl font-black tracking-tight uppercase line-clamp-2"
                          style={{
                            color:
                              idx % 2 === 0
                                ? "var(--brand-primary)"
                                : "var(--brand-accent)",
                          }}
                        >
                          {b.name}
                        </span>
                      )}
                    </div>

                    <h3
                      className="text-sm font-extrabold mb-1"
                      style={{ color: "var(--brand-text)" }}
                    >
                      {b.name}
                    </h3>

                    <p
                      className="text-xs opacity-65 line-clamp-2 min-h-[2.6em] mb-4"
                      style={{ color: "var(--brand-text)" }}
                    >
                      {b.description || "Genuine medical and surgical supplies."}
                    </p>

                    {/* Live Product Count Badge */}
                    <div
                      className="w-full py-1.5 px-3 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 mb-3"
                      style={{
                        backgroundColor:
                          "color-mix(in srgb, var(--brand-primary) 9%, transparent)",
                        color: "var(--brand-text)",
                      }}
                    >
                      <Package
                        className="w-3.5 h-3.5"
                        style={{ color: "var(--brand-accent)" }}
                      />
                      <span>
                        {b.count} {b.count === 1 ? "Product" : "Products"}
                      </span>
                    </div>

                    {/* View Products Button */}
                    <Link
                      to={`/products?search=${encodeURIComponent(b.name)}`}
                      className="mt-auto w-full py-2.5 px-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition hover:opacity-90"
                      style={{ backgroundColor: "var(--brand-primary)" }}
                    >
                      <span>View Products</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Bottom 4-Column Trust Strip */}
      <section
        className="mt-10 border-t border-b"
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--brand-surface) 92%, var(--brand-primary) 6%)",
          borderColor: "color-mix(in srgb, var(--brand-text) 12%, transparent)",
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: ShieldCheck, title: "100% Genuine", sub: "Products" },
            { icon: Headphones, title: "Expert Support", sub: "Always Here" },
            { icon: Truck, title: "Fast & Reliable", sub: "Delivery" },
            { icon: Award, title: "Trusted by Healthcare", sub: "Professionals" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor:
                      "color-mix(in srgb, var(--brand-primary) 12%, transparent)",
                  }}
                >
                  <Icon
                    className="w-5 h-5"
                    style={{ color: "var(--brand-primary)" }}
                  />
                </div>
                <div className="leading-tight">
                  <div
                    className="text-xs sm:text-sm font-extrabold"
                    style={{ color: "var(--brand-text)" }}
                  >
                    {item.title}
                  </div>
                  <div
                    className="text-xs opacity-65 font-medium"
                    style={{ color: "var(--brand-text)" }}
                  >
                    {item.sub}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function StaticPage({ title }) {
  const { settings } = useStore();
  const shopName = settings?.shop_name || "SVD Surgical";

  if (String(title || "").toLowerCase().includes("brands")) {
    return <BrandsView />;
  }

  return (
    <div
      className="min-h-[60vh] py-12 px-4"
      style={{ backgroundColor: "var(--brand-bg)", color: "var(--brand-text)" }}
    >
      <div
        className="max-w-3xl mx-auto rounded-2xl border p-6 sm:p-8 shadow-sm"
        style={{
          backgroundColor: "var(--brand-surface)",
          borderColor: "color-mix(in srgb, var(--brand-text) 14%, transparent)",
        }}
      >
        <div
          className="h-1 w-14 rounded-full mb-4"
          style={{ backgroundColor: "var(--brand-accent)" }}
        />
        <h1 className="text-3xl font-black mb-3" style={{ color: "var(--brand-text)" }}>
          {title}
        </h1>
        <p className="text-sm leading-relaxed opacity-75">
          Welcome to {shopName}. Configure or customize your {String(title || "").toLowerCase()}{" "}
          details here, or contact us at{" "}
          <strong style={{ color: "var(--brand-accent)" }}>
            {settings?.phone || "03161397481"}
          </strong>{" "}
          /{" "}
          <strong style={{ color: "var(--brand-accent)" }}>
            {settings?.email || "harshrohra573@gmail.com"}
          </strong>
          .
        </p>
      </div>
    </div>
  );
}