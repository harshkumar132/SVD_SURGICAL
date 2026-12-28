import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Flame,
  Headphones,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
  Zap,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

export default function HomePage() {
  const { settings, addToCart } = useStore();
  const currency = settings?.currency || "Rs.";
  const shopName = settings?.shop_name || "SVD Surgical";

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeCat, setActiveCat] = useState("all");
  const [addedId, setAddedId] = useState(null);
  const [quickProduct, setQuickProduct] = useState(null);

  const heroCardRef = useRef(null);

  function handleHeroMove(e) {
    const el = heroCardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    el.style.transform = `perspective(1000px) rotateX(${(0.5 - y) * 12}deg) rotateY(${(x - 0.5) * 12}deg) scale3d(1.02,1.02,1.02)`;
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

  const discountedProducts = useMemo(() => {
    return products
      .filter((p) => p.discount_price && Number(p.discount_price) < Number(p.price))
      .slice(0, 4);
  }, [products]);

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

  // Admin-editable fields from Settings
  const announcement =
    settings?.announcement_text ||
    `Free Delivery over ${currency} ${Number(settings?.free_delivery_min || 15000).toLocaleString()} • 100% Genuine Medical Supplies`;
  const heroBadge = settings?.hero_badge || "PAKISTAN'S TRUSTED SURGICAL STORE";
  const heroTitle = settings?.hero_title || "PRECISION SURGICAL & MEDICAL SUPPLIES";
  const heroSubtitle =
    settings?.hero_subtitle ||
    "Hospital-grade surgical instruments, diagnostic devices, and clinical disposables delivered across Pakistan.";
  const heroImage = settings?.hero_image || featuredHeroProduct?.images?.[0] || "";
  const heroCta = settings?.hero_cta_text || "SHOP NOW";
  const bulkTitle = settings?.bulk_title || "NEED BULK SUPPLY FOR YOUR HOSPITAL OR CLINIC?";
  const bulkSubtitle =
    settings?.bulk_subtitle ||
    "Direct wholesale rates, authentic brands, and priority nationwide dispatch.";

  const marqueeItems = [
    announcement,
    `Fast Delivery: ${settings?.delivery_time || "2-4 Working Days"}`,
    "Email OTP Verified Secure Orders",
    `Call / Support: ${settings?.phone || "03161397481"}`,
  ];

  function renderProductCard(p) {
    const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price);
    const finalPrice = Number(hasDiscount ? p.discount_price : p.price || 0);
    const discountPercent = hasDiscount
      ? Math.round(((Number(p.price) - Number(p.discount_price)) / Number(p.price)) * 100)
      : 0;
    const isLow = p.stock > 0 && p.stock <= Number(settings?.low_stock_threshold || 10);

    return (
      <div
        key={p.id}
        onClick={() => setQuickProduct(p)}
        className="group cursor-pointer bg-white border border-neutral-200 rounded-2xl overflow-hidden flex flex-col hover:border-black hover:shadow-xl transition"
      >
        {/* Image Box */}
        <div className="relative aspect-square bg-[#f4f4f5] overflow-hidden">
          {p.images?.[0] ? (
            <img
              src={p.images[0]}
              alt={p.name}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs font-semibold uppercase">
              No Image
            </div>
          )}

          {/* Top Left Red Discount Badge */}
          {hasDiscount && (
            <span className="absolute top-2.5 left-2.5 bg-[#dc2626] text-white text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-full shadow">
              -{discountPercent}%
            </span>
          )}

          {/* Top Right Status Pill */}
          <span
            className={`absolute top-2.5 right-2.5 text-[9px] sm:text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
              p.stock <= 0
                ? "bg-black text-white"
                : isLow
                ? "bg-amber-400 text-black"
                : "bg-white/95 text-black border border-neutral-200"
            }`}
          >
            {p.stock <= 0 ? "Out of Stock" : isLow ? "Low Stock" : "In Stock"}
          </span>
        </div>

        {/* Info */}
        <div className="p-3 sm:p-4 flex flex-col flex-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#dc2626] truncate">
            {p.brand || shopName}
          </div>
          <h3 className="text-xs sm:text-sm font-bold text-black line-clamp-2 mt-0.5 min-h-[2.2em]">
            {p.name}
          </h3>

          {/* Price Row (Audionic Style) */}
          <div className="mt-2 mb-3">
            <div className="text-sm sm:text-base font-black text-black">
              {currency} {finalPrice.toLocaleString()}
            </div>
            {hasDiscount && (
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="text-neutral-400 line-through">
                  {currency} {Number(p.price).toLocaleString()}
                </span>
                <span className="text-[#dc2626] font-extrabold">{discountPercent}% off</span>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={p.stock <= 0}
            onClick={(e) => handleQuickAdd(e, p)}
            className={`mt-auto w-full py-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 transition ${
              addedId === p.id
                ? "bg-emerald-600 text-white"
                : p.stock <= 0
                ? "bg-neutral-200 text-neutral-500 cursor-not-allowed"
                : "bg-[#0a0a0a] hover:bg-[#dc2626] text-white"
            }`}
          >
            {addedId === p.id ? (
              <>
                <Check className="w-3.5 h-3.5" /> Added!
              </>
            ) : p.stock <= 0 ? (
              "Out of Stock"
            ) : (
              "Add to Cart"
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white text-[#0a0a0a] pb-14">
      <style>{`
        @keyframes svdMarquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        .svd-marquee-track {
          display: flex;
          width: max-content;
          animation: svdMarquee 26s linear infinite;
        }
        .svd-marquee-track:hover {
          animation-play-state: paused;
        }
      `}</style>

      {/* 1. Audionic-style Black/Red Scrolling Marquee Announcement Bar */}
      <div className="bg-[#0a0a0a] text-white overflow-hidden py-2.5 border-b-2 border-[#dc2626]">
        <div className="svd-marquee-track">
          {[...marqueeItems, ...marqueeItems].map((txt, idx) => (
            <span
              key={idx}
              className="text-[11px] sm:text-xs font-bold uppercase tracking-wider px-8 whitespace-nowrap flex items-center gap-2"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#dc2626] inline-block" />
              {txt}
            </span>
          ))}
        </div>
      </div>

      {/* 2. Bold Black / Red / White Hero Banner */}
      <section className="bg-[#0a0a0a] text-white relative overflow-hidden">
        <div className="pointer-events-none absolute top-0 right-0 w-96 h-96 bg-[#dc2626]/20 rounded-full blur-3xl" />
        <div className="max-w-7xl mx-auto px-4 py-10 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-1.5 bg-[#dc2626] text-white text-[10px] sm:text-xs font-black uppercase tracking-widest px-3.5 py-1.5 rounded-full">
              <Zap className="w-3.5 h-3.5" /> {heroBadge}
            </span>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black uppercase leading-[1.05] tracking-tight">
              {heroTitle}
            </h1>

            <p className="text-sm sm:text-base text-neutral-300 max-w-xl leading-relaxed">
              {heroSubtitle}
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 bg-[#dc2626] hover:bg-red-700 text-white font-black uppercase tracking-wider px-7 py-3.5 rounded-xl text-xs sm:text-sm shadow-lg transition"
              >
                {heroCta} <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/brands"
                className="inline-flex items-center gap-2 bg-white text-black hover:bg-neutral-200 font-black uppercase tracking-wider px-7 py-3.5 rounded-xl text-xs sm:text-sm transition"
              >
                Explore Brands
              </Link>
            </div>
          </div>

          {/* 3D Interactive Hero Product Showcase */}
          <div className="lg:col-span-5 flex justify-center">
            <div
              ref={heroCardRef}
              onMouseMove={handleHeroMove}
              onMouseLeave={handleHeroLeave}
              className="w-full max-w-sm bg-neutral-900 border border-neutral-800 rounded-3xl p-4 shadow-2xl transition-transform duration-200 ease-out"
            >
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-neutral-800 flex items-center justify-center">
                {heroImage ? (
                  <img
                    src={heroImage}
                    alt={shopName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center p-6">
                    <div className="text-3xl font-black text-white">{shopName}</div>
                    <div className="text-xs text-[#dc2626] font-bold uppercase mt-1">
                      Certified Quality
                    </div>
                  </div>
                )}
                <span className="absolute top-2.5 left-2.5 bg-[#dc2626] text-white text-[10px] font-black uppercase px-2.5 py-1 rounded-full">
                  Featured
                </span>
              </div>

              {featuredHeroProduct && (
                <div className="mt-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">
                      {featuredHeroProduct.name}
                    </div>
                    <div className="text-xs font-extrabold text-[#dc2626]">
                      {currency}{" "}
                      {Number(
                        featuredHeroProduct.discount_price || featuredHeroProduct.price
                      ).toLocaleString()}
                    </div>
                  </div>
                  <button
                    onClick={(e) => handleQuickAdd(e, featuredHeroProduct)}
                    className="shrink-0 bg-white hover:bg-[#dc2626] hover:text-white text-black font-black text-xs uppercase px-4 py-2 rounded-lg transition"
                  >
                    {addedId === featuredHeroProduct.id ? "Added!" : "Buy"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Audionic-style 4-Column Stats & Trust Strip */}
      <section className="bg-[#f4f4f5] border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: ShieldCheck, value: "100%", label: "GENUINE QUALITY" },
            { icon: Truck, value: "FREE DELIVERY", label: `OVER ${currency} ${Number(settings?.free_delivery_min || 15000).toLocaleString()}` },
            { icon: Zap, value: "OTP VERIFIED", label: "SECURE ORDERS" },
            { icon: Headphones, value: settings?.phone || "03161397481", label: "DIRECT SUPPORT" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-black text-white flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-[#dc2626]" />
                </div>
                <div className="min-w-0">
                  <div className="font-black text-xs sm:text-sm text-black truncate">{item.value}</div>
                  <div className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider truncate">
                    {item.label}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Flash Deals / Discount Spotlight (only shows if discounted products exist) */}
      {discountedProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 pt-10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight flex items-center gap-2">
              <Flame className="w-6 h-6 text-[#dc2626]" />
              Hot Deals & Offers
            </h2>
            <Link
              to="/products"
              className="text-xs font-black uppercase tracking-wider text-[#dc2626] hover:underline"
            >
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {discountedProducts.map((p) => renderProductCard(p))}
          </div>
        </section>
      )}

      {/* 5. Popular Products with Live Category Tabs */}
      <section className="max-w-7xl mx-auto px-4 pt-12 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">
              Popular Products
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500">
              Filter by category without leaving the home page.
            </p>
          </div>
          <Link
            to="/products"
            className="text-xs font-black uppercase tracking-wider bg-black hover:bg-[#dc2626] text-white px-4 py-2 rounded-lg transition"
          >
            All Products →
          </Link>
        </div>

        {/* Category Pills */}
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          <button
            onClick={() => setActiveCat("all")}
            className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider transition ${
              activeCat === "all"
                ? "bg-[#dc2626] text-white"
                : "bg-[#f4f4f5] text-black hover:bg-black hover:text-white"
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider transition ${
                activeCat === cat.id
                  ? "bg-[#dc2626] text-white"
                  : "bg-[#f4f4f5] text-black hover:bg-black hover:text-white"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="animate-pulse">
                <div className="aspect-square bg-neutral-200 rounded-2xl mb-2" />
                <div className="h-3 bg-neutral-200 w-3/4 rounded mb-1" />
                <div className="h-3 bg-neutral-200 w-1/2 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {showcaseProducts.map((p) => renderProductCard(p))}
          </div>
        )}
      </section>

      {/* 6. Trusted Brands Grid */}
      {brands.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 pt-12 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">
              Trusted Brands
            </h2>
            <Link to="/brands" className="text-xs font-black uppercase text-[#dc2626] hover:underline">
              See All →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {brands.slice(0, 10).map((b) => (
              <Link
                key={b.id || b.name}
                to="/brands"
                className="bg-[#f4f4f5] hover:bg-black hover:text-white border border-neutral-200 rounded-2xl p-4 text-center transition"
              >
                <div className="font-black text-sm uppercase tracking-wide">{b.name}</div>
                {b.description && (
                  <p className="text-[11px] opacity-75 line-clamp-1 mt-1">{b.description}</p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 7. Dark Bulk / Hospital Supply Banner (Admin-Editable) */}
      <section className="max-w-7xl mx-auto px-4 pt-12">
        <div className="bg-[#0a0a0a] text-white rounded-3xl p-7 sm:p-11 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-l-8 border-[#dc2626]">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight">
              {bulkTitle}
            </h2>
            <p className="text-sm text-neutral-300">{bulkSubtitle}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={`tel:${settings?.phone || "03161397481"}`}
              className="inline-flex items-center gap-2 bg-[#dc2626] hover:bg-red-700 text-white font-black uppercase px-5 py-3 rounded-xl text-xs sm:text-sm transition"
            >
              <Phone className="w-4 h-4" /> {settings?.phone || "03161397481"}
            </a>
            <a
              href={`mailto:${settings?.email || "harshrohra573@gmail.com"}`}
              className="inline-flex items-center gap-2 bg-white hover:bg-neutral-200 text-black font-black uppercase px-5 py-3 rounded-xl text-xs sm:text-sm transition"
            >
              <Mail className="w-4 h-4" /> Email Us
            </a>
          </div>
        </div>
      </section>

      {/* Product Quick-View Modal */}
      {quickProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setQuickProduct(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden grid grid-cols-1 sm:grid-cols-2 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setQuickProduct(null)}
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="aspect-square bg-[#f4f4f5]">
              {quickProduct.images?.[0] ? (
                <img
                  src={quickProduct.images[0]}
                  alt={quickProduct.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">
                  No Image
                </div>
              )}
            </div>
            <div className="p-5 flex flex-col">
              <div className="text-[11px] uppercase tracking-wider text-[#dc2626] font-black">
                {quickProduct.brand}{" "}
                {categoryMap[quickProduct.category_id]
                  ? `• ${categoryMap[quickProduct.category_id]}`
                  : ""}
              </div>
              <h3 className="text-lg font-black text-black mt-1">{quickProduct.name}</h3>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xl font-black text-black">
                  {currency}{" "}
                  {Number(quickProduct.discount_price || quickProduct.price).toLocaleString()}
                </span>
                {quickProduct.discount_price &&
                  Number(quickProduct.discount_price) < Number(quickProduct.price) && (
                    <span className="text-sm text-neutral-400 line-through">
                      {currency} {Number(quickProduct.price).toLocaleString()}
                    </span>
                  )}
              </div>
              <p className="text-xs text-neutral-600 mt-3 leading-relaxed">
                {quickProduct.short_desc || "Certified medical & surgical equipment."}
              </p>
              <button
                disabled={quickProduct.stock <= 0}
                onClick={() => {
                  addToCart(quickProduct, 1);
                  setQuickProduct(null);
                }}
                className="mt-auto w-full bg-[#0a0a0a] hover:bg-[#dc2626] disabled:bg-neutral-300 text-white font-black uppercase py-3 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 transition"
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