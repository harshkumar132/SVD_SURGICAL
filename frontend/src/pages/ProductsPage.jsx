import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SlidersHorizontal, X, Plus, Check, ShoppingBag, MessageCircle } from "lucide-react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

export default function ProductsPage() {
  const [searchParams] = useSearchParams();
  const { addToCart, settings } = useStore();
  const currency = settings?.currency || "Rs.";
  const whatsappNumber = (settings?.whatsapp || "923161397481").replace(/\D/g, "");

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get("category") || "all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState("default");
  const [showFilters, setShowFilters] = useState(false);

  // Layout view switcher (desktop: 2, 3, or 5 columns)
  const [desktopCols, setDesktopCols] = useState(5);

  // Quick-add feedback
  const [addedId, setAddedId] = useState(null);

  // Product detail modal
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [detailQty, setDetailQty] = useState(1);

  useEffect(() => {
    const urlCat = searchParams.get("category");
    const urlSearch = searchParams.get("search");
    if (urlCat) setCategoryFilter(urlCat);
    if (urlSearch !== null) setSearch(urlSearch);
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest("/products").catch(() => []),
      apiRequest("/categories").catch(() => []),
      apiRequest("/brands").catch(() => []),
    ])
      .then(([prodData, catData, brandData]) => {
        setProducts(Array.isArray(prodData) ? prodData : []);
        setCategories(Array.isArray(catData) ? catData : []);
        setBrands(Array.isArray(brandData) ? brandData : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const categoryMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }, [categories]);

  const brandOptions = useMemo(() => {
    const set = new Set();
    brands.forEach((b) => {
      if (b?.name) set.add(b.name.trim());
    });
    products.forEach((p) => {
      if (p?.brand) set.add(p.brand.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [brands, products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minPrice !== "" ? Number(minPrice) : null;
    const max = maxPrice !== "" ? Number(maxPrice) : null;

    const list = products.filter((p) => {
      const effectivePrice = Number(p.discount_price || p.price || 0);

      if (q) {
        const hay = `${p.name || ""} ${p.brand || ""} ${p.model || ""} ${p.short_desc || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (categoryFilter === "sale") {
        if (!(p.discount_price && Number(p.discount_price) < Number(p.price))) return false;
      } else if (categoryFilter === "new") {
        if (!p.new_arrival) return false;
      } else if (categoryFilter !== "all") {
        const catName = (categoryMap[p.category_id] || "").toLowerCase();
        const fv = categoryFilter.toLowerCase();
        if (String(p.category_id || "").toLowerCase() !== fv && catName !== fv) {
          return false;
        }
      }

      if (brandFilter !== "all") {
        if ((p.brand || "").trim().toLowerCase() !== brandFilter.trim().toLowerCase()) {
          return false;
        }
      }

      if (min !== null && !Number.isNaN(min) && effectivePrice < min) return false;
      if (max !== null && !Number.isNaN(max) && effectivePrice > max) return false;

      return true;
    });

    if (sortBy === "price_asc") {
      list.sort((a, b) => Number(a.discount_price || a.price || 0) - Number(b.discount_price || b.price || 0));
    } else if (sortBy === "price_desc") {
      list.sort((a, b) => Number(b.discount_price || b.price || 0) - Number(a.discount_price || a.price || 0));
    } else if (sortBy === "name_asc") {
      list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    }

    return list;
  }, [products, search, categoryFilter, brandFilter, minPrice, maxPrice, sortBy, categoryMap]);

  const activeFilterCount =
    (categoryFilter !== "all" ? 1 : 0) +
    (brandFilter !== "all" ? 1 : 0) +
    (minPrice !== "" || maxPrice !== "" ? 1 : 0) +
    (search.trim() !== "" ? 1 : 0);

  function clearFilters() {
    setSearch("");
    setCategoryFilter("all");
    setBrandFilter("all");
    setMinPrice("");
    setMaxPrice("");
    setSortBy("default");
  }

  function handleQuickAdd(e, product) {
    e.stopPropagation();
    if (product.stock <= 0) return;
    addToCart(product, 1);
    setAddedId(product.id);
    setTimeout(() => setAddedId((prev) => (prev === product.id ? null : prev)), 1200);
  }

  function openDetail(product) {
    setSelectedProduct(product);
    setActiveImage(0);
    setDetailQty(1);
  }

  const gridClass =
    desktopCols === 2
      ? "grid-cols-2 lg:grid-cols-2"
      : desktopCols === 3
      ? "grid-cols-2 md:grid-cols-3 lg:grid-cols-3"
      : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5";

  const activeCategoryLabel =
    categoryFilter === "all"
      ? "ALL PRODUCTS"
      : categoryFilter === "sale"
      ? "SALE"
      : categoryFilter === "new"
      ? "NEW ARRIVALS"
      : (categoryMap[categoryFilter] || categoryFilter).toUpperCase();

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: "var(--brand-bg)", color: "var(--brand-text)" }}
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-5 sm:py-8">
        {/* Top Breadcrumb + View Switcher + Filter Toggle */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="text-[11px] sm:text-xs tracking-wider uppercase opacity-75">
            <Link to="/" className="hover:underline" style={{ color: "var(--brand-text)" }}>
              HOME
            </Link>
            <span className="mx-1.5">/</span>
            <span className="font-bold" style={{ color: "var(--brand-accent)" }}>
              {activeCategoryLabel}
            </span>
            <span className="ml-2 opacity-60">({filteredProducts.length})</span>
          </div>

          <div className="flex items-center gap-4">
            {/* Desktop View Switcher */}
            <div className="hidden md:flex items-center gap-2 text-xs tracking-wider">
              <span className="opacity-60 font-semibold">VIEW</span>
              {[2, 3, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => setDesktopCols(n)}
                  className="px-1 transition"
                  style={
                    desktopCols === n
                      ? {
                          color: "var(--brand-accent)",
                          fontWeight: 800,
                          textDecoration: "underline",
                          textUnderlineOffset: "4px",
                        }
                      : { color: "var(--brand-text)", opacity: 0.45 }
                  }
                >
                  {n}
                </button>
              ))}
            </div>

            {/* Filter Toggle Button */}
            <button
              onClick={() => setShowFilters((v) => !v)}
              className="flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold tracking-wider uppercase rounded-lg transition"
              style={{
                backgroundColor: "var(--brand-surface)",
                color: "var(--brand-text)",
                borderColor: "color-mix(in srgb, var(--brand-text) 25%, transparent)",
              }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: "var(--brand-accent)" }} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span
                  className="text-white text-[10px] rounded-full px-1.5 py-0.5 leading-none"
                  style={{ backgroundColor: "var(--brand-accent)" }}
                >
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Horizontal Category Underline Tabs (includes SALE & NEW ARRIVALS) */}
        <div
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto pb-3 mb-4 border-b no-scrollbar"
          style={{ borderBottomColor: "color-mix(in srgb, var(--brand-text) 15%, transparent)" }}
        >
          {[
            { id: "all", label: "ALL" },
            { id: "sale", label: "SALE", highlight: true },
            { id: "new", label: "NEW ARRIVALS" },
            ...categories.map((c) => ({ id: c.id, label: c.name })),
          ].map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setCategoryFilter(tab.id)}
                className="whitespace-nowrap text-[11px] sm:text-xs tracking-wider uppercase pb-1 transition border-b-2"
                style={{
                  color: active || tab.highlight ? "var(--brand-accent)" : "var(--brand-text)",
                  fontWeight: active || tab.highlight ? 800 : 500,
                  opacity: active || tab.highlight ? 1 : 0.65,
                  borderBottomColor: active ? "var(--brand-accent)" : "transparent",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Collapsible Filter Panel */}
        {showFilters && (
          <div
            className="border rounded-xl p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
            style={{
              backgroundColor: "var(--brand-surface)",
              borderColor: "color-mix(in srgb, var(--brand-text) 15%, transparent)",
            }}
          >
            <div className="lg:col-span-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wider opacity-60 mb-1">
                Search
              </label>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, model..."
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-xs text-black bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider opacity-60 mb-1">
                Category
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-xs text-black bg-white focus:outline-none"
              >
                <option value="all">All Categories</option>
                <option value="sale">Sale / Discounted</option>
                <option value="new">New Arrivals</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider opacity-60 mb-1">
                Brand
              </label>
              <select
                value={brandFilter}
                onChange={(e) => setBrandFilter(e.target.value)}
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-xs text-black bg-white focus:outline-none"
              >
                <option value="all">All Brands</option>
                {brandOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider opacity-60 mb-1">
                  Min Price
                </label>
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="0"
                  className="w-full border border-neutral-300 rounded-lg px-2.5 py-2 text-xs text-black bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider opacity-60 mb-1">
                  Max Price
                </label>
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Any"
                  className="w-full border border-neutral-300 rounded-lg px-2.5 py-2 text-xs text-black bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider opacity-60 mb-1">
                Sort By
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full border border-neutral-300 rounded-lg px-3 py-2 text-xs text-black bg-white focus:outline-none"
              >
                <option value="default">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                onClick={clearFilters}
                className="w-full text-white rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wider transition hover:opacity-90"
                style={{ backgroundColor: "var(--brand-primary)" }}
              >
                Clear Filters
              </button>
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className={`grid ${gridClass} gap-x-2.5 gap-y-6 sm:gap-x-4 sm:gap-y-8`}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[4/5] bg-neutral-200 mb-2.5" />
                <div className="h-3 bg-neutral-200 w-3/4 mb-1.5" />
                <div className="h-3 bg-neutral-200 w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div
            className="text-center py-20 border border-dashed rounded-xl"
            style={{ borderColor: "color-mix(in srgb, var(--brand-text) 25%, transparent)" }}
          >
            <p className="text-sm opacity-65 mb-3">No products match your filters.</p>
            <button
              onClick={clearFilters}
              className="text-white px-5 py-2 text-xs font-bold uppercase tracking-wider rounded-lg"
              style={{ backgroundColor: "var(--brand-accent)" }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          /* Product Grid: 2 columns on mobile, switchable on desktop */
          <div className={`grid ${gridClass} gap-x-2.5 gap-y-6 sm:gap-x-4 sm:gap-y-8`}>
            {filteredProducts.map((p) => {
              const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price);
              const finalPrice = Number(hasDiscount ? p.discount_price : p.price || 0);
              const discountPercent = hasDiscount
                ? Math.round(((Number(p.price) - Number(p.discount_price)) / Number(p.price)) * 100)
                : 0;
              const imgSrc = p.images?.[0];

              return (
                <div
                  key={p.id}
                  className="group flex flex-col cursor-pointer"
                  onClick={() => openDetail(p)}
                >
                  {/* Image Box */}
                  <div
                    className="relative aspect-[4/5] overflow-hidden mb-2.5 rounded-lg"
                    style={{ backgroundColor: "var(--brand-surface)" }}
                  >
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={p.name}
                        loading="lazy"
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-40 text-[11px] uppercase tracking-wider">
                        No Image
                      </div>
                    )}

                    {p.stock <= 0 ? (
                      <span
                        className="absolute top-2 left-2 text-white text-[10px] uppercase tracking-wider px-2 py-0.5 rounded"
                        style={{ backgroundColor: "var(--brand-primary)" }}
                      >
                        Sold Out
                      </span>
                    ) : p.new_arrival ? (
                      <span
                        className="absolute top-2 left-2 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
                        style={{ backgroundColor: "var(--brand-primary)" }}
                      >
                        New
                      </span>
                    ) : null}

                    {/* Quick Add '+' button */}
                    <button
                      type="button"
                      disabled={p.stock <= 0}
                      onClick={(e) => handleQuickAdd(e, p)}
                      title={p.stock <= 0 ? "Out of stock" : "Add to cart"}
                      className="absolute bottom-2 right-2 w-7 h-7 sm:w-8 sm:h-8 disabled:opacity-40 text-white flex items-center justify-center rounded transition shadow-sm hover:opacity-90"
                      style={{
                        backgroundColor:
                          addedId === p.id ? "#059669" : "var(--brand-primary)",
                      }}
                    >
                      {addedId === p.id ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Minimal Product Info */}
                  <h3
                    className="text-[11px] sm:text-xs font-semibold uppercase tracking-wide line-clamp-1 mb-1"
                    style={{ color: "var(--brand-text)" }}
                  >
                    {p.name}
                  </h3>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs">
                    <span className="font-bold" style={{ color: "var(--brand-text)" }}>
                      {currency} {finalPrice.toLocaleString()}
                    </span>
                    {hasDiscount && (
                      <>
                        <span className="opacity-45 line-through">
                          {currency} {Number(p.price).toLocaleString()}
                        </span>
                        <span
                          className="text-white text-[10px] font-bold px-1.5 py-0.5 leading-none rounded"
                          style={{ backgroundColor: "var(--brand-accent)" }}
                        >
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

        {/* Product Detail Modal */}
        {selectedProduct &&
          (() => {
            const p = selectedProduct;
            const imgs = Array.isArray(p.images) && p.images.length > 0 ? p.images : [];
            const hasDiscount = p.discount_price && Number(p.discount_price) < Number(p.price);
            const finalPrice = Number(hasDiscount ? p.discount_price : p.price || 0);
            const discountPercent = hasDiscount
              ? Math.round(((Number(p.price) - Number(p.discount_price)) / Number(p.price)) * 100)
              : 0;
            const waText = encodeURIComponent(
              `Assalam-o-Alaikum, I want to order:\n• ${p.name}${p.brand ? ` (${p.brand})` : ""}\n• Qty: ${detailQty}\n• Total: ${currency} ${(finalPrice * detailQty).toLocaleString()}`
            );

            return (
              <div
                className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-6"
                onClick={() => setSelectedProduct(null)}
              >
                <div
                  className="w-full max-w-3xl max-h-[90vh] overflow-y-auto grid grid-cols-1 md:grid-cols-2 relative shadow-2xl rounded-xl"
                  style={{
                    backgroundColor: "var(--brand-surface)",
                    color: "var(--brand-text)",
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => setSelectedProduct(null)}
                    className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full text-white flex items-center justify-center transition"
                    style={{ backgroundColor: "var(--brand-primary)" }}
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  {/* Left: Image Gallery */}
                  <div className="flex flex-col" style={{ backgroundColor: "var(--brand-bg)" }}>
                    <div className="aspect-[4/5] w-full overflow-hidden">
                      {imgs[activeImage] ? (
                        <img
                          src={imgs[activeImage]}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center opacity-40 text-xs uppercase tracking-wider">
                          No Image
                        </div>
                      )}
                    </div>
                    {imgs.length > 1 && (
                      <div
                        className="flex gap-2 p-2 border-t overflow-x-auto"
                        style={{
                          backgroundColor: "var(--brand-surface)",
                          borderTopColor: "color-mix(in srgb, var(--brand-text) 15%, transparent)",
                        }}
                      >
                        {imgs.map((src, idx) => (
                          <button
                            key={idx}
                            onClick={() => setActiveImage(idx)}
                            className="w-14 h-14 shrink-0 border-2 overflow-hidden"
                            style={{
                              borderColor:
                                activeImage === idx ? "var(--brand-accent)" : "transparent",
                            }}
                          >
                            <img src={src} alt="" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right: Full Details */}
                  <div className="p-5 sm:p-6 flex flex-col">
                    <div
                      className="text-[11px] uppercase tracking-wider font-bold mb-1"
                      style={{ color: "var(--brand-accent)" }}
                    >
                      {p.brand || "SVD Surgical"}
                      {p.model ? ` • ${p.model}` : ""}
                    </div>

                    <h2
                      className="text-lg sm:text-xl font-bold uppercase tracking-wide mb-2"
                      style={{ color: "var(--brand-text)" }}
                    >
                      {p.name}
                    </h2>

                    {categoryMap[p.category_id] && (
                      <div className="text-[11px] opacity-65 mb-3">
                        Category:{" "}
                        <span className="font-semibold opacity-100">
                          {categoryMap[p.category_id]}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-2 mb-4">
                      <span className="text-lg font-bold" style={{ color: "var(--brand-text)" }}>
                        {currency} {finalPrice.toLocaleString()}
                      </span>
                      {hasDiscount && (
                        <>
                          <span className="text-sm opacity-45 line-through">
                            {currency} {Number(p.price).toLocaleString()}
                          </span>
                          <span
                            className="text-white text-xs font-bold px-2 py-0.5 rounded"
                            style={{ backgroundColor: "var(--brand-accent)" }}
                          >
                            -{discountPercent}%
                          </span>
                        </>
                      )}
                    </div>

                    <div className="mb-4">
                      <span
                        className={`inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded ${
                          p.stock > 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {p.stock > 0 ? `In Stock (${p.stock} available)` : "Out of Stock"}
                      </span>
                    </div>

                    {p.short_desc && (
                      <p className="text-sm opacity-75 leading-relaxed mb-5">{p.short_desc}</p>
                    )}

                    {/* Quantity + Actions */}
                    <div className="mt-auto space-y-2.5">
                      {p.stock > 0 && (
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-xs uppercase tracking-wider font-medium opacity-70">
                            Qty
                          </span>
                          <div
                            className="flex items-center border rounded-lg"
                            style={{
                              borderColor:
                                "color-mix(in srgb, var(--brand-text) 25%, transparent)",
                            }}
                          >
                            <button
                              onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                              className="px-3 py-1.5 text-sm"
                            >
                              -
                            </button>
                            <span className="px-3 py-1.5 text-sm font-semibold">{detailQty}</span>
                            <button
                              onClick={() => setDetailQty((q) => Math.min(p.stock, q + 1))}
                              className="px-3 py-1.5 text-sm"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      )}

                      <button
                        disabled={p.stock <= 0}
                        onClick={() => {
                          addToCart(p, detailQty);
                          setSelectedProduct(null);
                        }}
                        className="w-full disabled:opacity-40 text-white py-3 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition hover:opacity-90"
                        style={{ backgroundColor: "var(--brand-primary)" }}
                      >
                        <ShoppingBag className="w-4 h-4" />
                        {p.stock > 0 ? "Add to Cart" : "Out of Stock"}
                      </button>

                      {p.stock > 0 && (
                        <a
                          href={`https://wa.me/${whatsappNumber}?text=${waText}`}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full border border-emerald-600 text-emerald-700 hover:bg-emerald-600 hover:text-white py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition"
                        >
                          <MessageCircle className="w-4 h-4" />
                          Order on WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
      </div>
    </div>
  );
}