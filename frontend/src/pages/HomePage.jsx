import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ShieldCheck,
  Truck,
  BadgeCheck,
  Headphones,
  Plus,
  Check,
  X,
  Phone,
  Mail,
  Sparkles,
  ShoppingBag,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

export default function HomePage() {
  const { settings, addToCart } = useStore();
  const currency = settings?.currency || "PKR";
  const shopName = settings?.shop_name || "SVD Surgical";

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeCat, setActiveCat] = useState("all");
  const [addedId, setAddedId] = useState(null);
  const [quickProduct, setQuickProduct] = useState(null);

  // Interactive 3D tilt ref for Hero showcase card
  const heroCardRef = useRef(null);

  function handleHeroMove(e) {
    const el = heroCardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rotateY = (x - 0.5) * 14;
    const rotateX = (0.5 - y) * 14;
    el.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02,1.02,1.02)`;
  }

  function handleHeroLeave() {
    const el = heroCardRef.current;
    if (!el) return;
    el.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)";
  }

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest("/categories").catch(() => []),
      apiRequest("/products").catch(() => []),
      apiRequest("/brands").catch(() => []),
    ])
      .then(([catData, prodData, brandData]) => {
        setCategories(Array.isArray(catData) ? catData : []);
        setProducts(Array.isArray(prodData) ? prodData : []);
        setBrands(Array.isArray(brandData) ? brandData : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const categoryMap = useMemo(() => {
    const m = {};
    categories.forEach((c) => {
      m[c.id] = c.name;
    });
    return m;
  }, [categories]);

  const showcaseProducts = useMemo(() => {
    const list =
      activeCat === "all"
        ? products
        : products.filter((p) => p.category_id === activeCat);
    return list.slice(0, 8);
  }, [products, activeCat]);

  const featuredHeroProduct = useMemo(() => {
    return products.find((p) => p.featured && p.images?.[0]) || products.find((p) => p.images?.[0]) || null;
  }, [products]);

  function handleQuickAdd(e, product) {
    e.stopPropagation();
    if (product.stock <= 0) return;
    addToCart(product, 1);
    setAddedId(product.id);
    setTimeout(() => setAddedId((prev) => (prev === product.id ? null : prev)), 1200);
  }

  // Admin-editable content with clean defaults
  const announcement =
    settings?.announcement_text ||
    `Free delivery across Pakistan on orders above ${currency} ${Number(settings?.free_delivery_min || 15000).toLocaleString()}`;
  const heroBadge = settings?.hero_badge || "Trusted Medical & Surgical Supplier";
  const heroTitle = settings?.hero_title || "Precision Surgical & Medical Supplies";
  const heroSubtitle =
    settings?.hero_subtitle ||
    "Genuine diagnostic devices, surgical instruments, disposables, and hospital equipment delivered nationwide.";
  const heroImage = settings?.hero_image || featuredHeroProduct?.images?.[0] || "";
  const heroCta = settings?.hero_cta_text || "Shop Products";
  const bulkTitle = settings?.bulk_title || "Need Bulk Supply for Your Clinic or Hospital?";
  const bulkSubtitle =
    settings?.bulk_subtitle ||
    "Get special wholesale rates, verified brands, and dedicated dispatch support.";

  return (
    <div className="space-y-12 pb-14">
      {/* 1. Dynamic Announcement Bar */}
      {announcement && (
        <div className="bg-gradient-to-r from-[#0b1220] via-[#0d9488] to-[#0b1220] text-white text-center text-[11px] sm:text-xs font-medium py-2 px-4 tracking-wide">
          {announcement}
        </div>
      )}

      {/* 2. Interactive 3D Hero Section */}
      <section className="max-w-7xl mx-auto px-4 pt-4 sm:pt-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1220] via-[#0f2938] to-[#0d9488] text-white p-6 sm:p-10 lg:p-14 shadow-2xl">
          {/* Ambient glow blobs */}
          <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-cyan-400/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-teal-400/20 blur-3xl" />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 backdrop-blur-md px-3.5 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-wider text-cyan-200">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{heroBadge}</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight">
                {heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
                {heroSubtitle}
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 bg-cyan-400 hover:bg-cyan-300 text-[#0b1220] font-bold px-6 py-3 rounded-xl text-sm shadow-lg transition"
                >
                  {heroCta} <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/brands"
                  className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold px-6 py-3 rounded-xl text-sm backdrop-blur-md transition"
                >
                  Explore Brands
                </Link>
              </div>

              <div className="flex flex-wrap gap-5 pt-3 text-xs text-slate-300">
                <div>
                  <span className="text-lg font-extrabold text-white block">{products.length || "50+"}</span>
                  Products Available
                </div>
                <div>
                  <span className="text-lg font-extrabold text-white block">{brands.length || "10+"}</span>
                  Trusted Brands
                </div>
                <div>
                  <span className="text-lg font-extrabold text-white block">2–4 Days</span>
                  Nationwide Delivery
                </div>
              </div>
            </div>

            {/* Interactive 3D Tilt Showcase Card */}
            <div className="lg:col-span-5 flex justify-center">
              <div
                ref={heroCardRef}
                onMouseMove={handleHeroMove}
                onMouseLeave={handleHeroLeave}
                className="w-full max-w-sm bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl p-4 shadow-2xl transition-transform duration-200 ease-out"
              >
                <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-slate-900/40 flex items-center justify-center">
                  {heroImage ? (
                    <img
                      src={heroImage}
                      alt={shopName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-6">
                      <div className="text-2xl font-black text-cyan-300">{shopName}</div>
                      <div className="text-xs text-slate-300 mt-1">Certified Medical Equipment</div>
                    </div>
                  )}
                </div>
                {featuredHeroProduct && (
                  <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{featuredHeroProduct.name}</div>
                      <div className="text-cyan-300 font-semibold">
                        {currency} {Number(featuredHeroProduct.discount_price || featuredHeroProduct.price).toLocaleString()}
                      </div>
                    </div>
                    <button
                      onClick={(e) => handleQuickAdd(e, featuredHeroProduct)}
                      className="shrink-0 bg-cyan-400 hover:bg-cyan-300 text-[#0b1220] font-bold px-3 py-1.5 rounded-lg"
                    >
                      {addedId === featuredHeroProduct.id ? "Added!" : "+ Add"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Trust Badges Strip */}
      <section className="max-w-7xl mx-auto px-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { icon: ShieldCheck, title: "100% Genuine", desc: "Verified surgical quality" },
            { icon: Truck, title: "Fast Delivery", desc: settings?.delivery_time || "2-4 working days nationwide" },
            { icon: BadgeCheck, title: "Verified Orders", desc: "Email OTP checkout security" },
            { icon: Headphones, title: "Direct Support", desc: settings?.phone || "03161397481" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs sm:text-sm text-slate-900">{item.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">{item.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Interactive Category Filter + Product Showcase */}
      <section className="max-w-7xl mx-auto px-4 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Featured Supplies
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Switch categories to browse live inventory instantly.
            </p>
          </div>
          <Link
            to="/products"
            className="text-xs sm:text-sm font-bold text-teal-700 hover:underline inline-flex items-center gap-1"
          >
            View All Products <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Category Pills */}
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          <button
            onClick={() => setActiveCat("all")}
            className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold transition ${
              activeCat === "all"
                ? "bg-[#0b1220] text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:border-teal-500"
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold transition ${
                activeCat === cat.id
                  ? "bg-[#0b1220] text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:border-teal-500"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* 2-Col Mobile / 4-Col Desktop Grid */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="animate-pulse">
                <div className="aspect-[4/5] bg-slate-200 rounded-2xl mb-2" />
                <div className="h-3 bg-slate-200 w-3/4 rounded mb-1" />
                <div className="h-3 bg-slate-200 w-1/2 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {showcaseProducts.map((p) => {
              const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price);
              const finalPrice = Number(hasDiscount ? p.discount_price : p.price || 0);
              const discountPercent = hasDiscount
                ? Math.round(((Number(p.price) - Number(p.discount_price)) / Number(p.price)) * 100)
                : 0;

              return (
                <div
                  key={p.id}
                  onClick={() => setQuickProduct(p)}
                  className="group cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[4/5] bg-white border border-slate-200 rounded-2xl overflow-hidden mb-2.5">
                    {p.images?.[0] ? (
                      <img
                        src={p.images[0]}
                        alt={p.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                        No Image
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={p.stock <= 0}
                      onClick={(e) => handleQuickAdd(e, p)}
                      className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-lg bg-[#0b1220] hover:bg-teal-600 disabled:bg-slate-400 text-white flex items-center justify-center shadow-md"
                    >
                      {addedId === p.id ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    </button>
                  </div>

                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-900 line-clamp-1">
                    {p.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs">
                    <span className="font-bold text-slate-900">
                      {currency} {finalPrice.toLocaleString()}
                    </span>
                    {hasDiscount && (
                      <>
                        <span className="text-slate-400 line-through">
                          {currency} {Number(p.price).toLocaleString()}
                        </span>
                        <span className="bg-yellow-300 text-black text-[10px] font-bold px-1.5 py-0.5 leading-none rounded">
                          -{discountPercent}%
                        </span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Trusted Brands Showcase */}
      {brands.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-slate-900">Trusted Brands</h2>
            <Link to="/brands" className="text-xs font-bold text-teal-700 hover:underline">
              See All
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {brands.slice(0, 10).map((b) => (
              <Link
                key={b.id || b.name}
                to="/brands"
                className="bg-white border border-slate-200 rounded-2xl p-4 text-center hover:border-teal-500 transition"
              >
                <div className="font-bold text-sm text-slate-900">{b.name}</div>
                {b.description && (
                  <p className="text-[11px] text-slate-500 line-clamp-1 mt-1">{b.description}</p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. Bulk / Hospital Inquiry Banner (Admin-Editable) */}
      <section className="max-w-7xl mx-auto px-4">
        <div className="bg-gradient-to-r from-[#0b1220] to-[#0f3d3e] text-white rounded-3xl p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xl">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold">{bulkTitle}</h2>
            <p className="text-sm text-slate-200">{bulkSubtitle}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={`tel:${settings?.phone || "03161397481"}`}
              className="inline-flex items-center gap-2 bg-cyan-400 hover:bg-cyan-300 text-[#0b1220] font-bold px-5 py-3 rounded-xl text-sm"
            >
              <Phone className="w-4 h-4" /> {settings?.phone || "03161397481"}
            </a>
            <a
              href={`mailto:${settings?.email || "harshrohra573@gmail.com"}`}
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold px-5 py-3 rounded-xl text-sm"
            >
              <Mail className="w-4 h-4" /> Email Us
            </a>
          </div>
        </div>
      </section>

      {/* Product Quick-View Modal */}
      {quickProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setQuickProduct(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden grid grid-cols-1 sm:grid-cols-2 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setQuickProduct(null)}
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="aspect-[4/5] bg-slate-100">
              {quickProduct.images?.[0] ? (
                <img
                  src={quickProduct.images[0]}
                  alt={quickProduct.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                  No Image
                </div>
              )}
            </div>
            <div className="p-5 flex flex-col">
              <div className="text-[11px] uppercase tracking-wider text-teal-700 font-semibold">
                {quickProduct.brand} {categoryMap[quickProduct.category_id] ? `• ${categoryMap[quickProduct.category_id]}` : ""}
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-1">{quickProduct.name}</h3>
              <div className="text-lg font-extrabold text-slate-900 mt-2">
                {currency} {Number(quickProduct.discount_price || quickProduct.price).toLocaleString()}
              </div>
              <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                {quickProduct.short_desc || "Certified medical & surgical equipment."}
              </p>
              <button
                disabled={quickProduct.stock <= 0}
                onClick={() => {
                  addToCart(quickProduct, 1);
                  setQuickProduct(null);
                }}
                className="mt-auto w-full bg-[#0b1220] hover:bg-teal-600 disabled:bg-slate-300 text-white font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                {quickProduct.stock > 0 ? "Add to Cart" : "Out of Stock"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}