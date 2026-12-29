import { useEffect, useState } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Minus,
  Plus,
  Loader2,
  Pause,
  Play,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

export default function ProductDetailModal({ product, onClose, categories = [] }) {
  const { addToCart, settings } = useStore();
  const [fullProduct, setFullProduct] = useState(product);
  const [activeIdx, setActiveIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [loadingImages, setLoadingImages] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (!product) return;
    setFullProduct(product);
    setActiveIdx(0);
    setQty(1);
    setIsAutoPlaying(true);
    setIsHovered(false);

    let cancelled = false;
    setLoadingImages(true);
    apiRequest(`/products/${product.id}`)
      .then((data) => {
        if (!cancelled && data) setFullProduct(data);
      })
      .catch(() => {
        // Fallback: list wali cover image dikhti rahegi
      })
      .finally(() => {
        if (!cancelled) setLoadingImages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [product?.id]);

  const p = fullProduct || product;
  const images =
    p && Array.isArray(p.images) && p.images.length > 0
      ? p.images.filter(Boolean)
      : p?.image
      ? [p.image]
      : [];

  // Auto-change images every 3 seconds unless paused or hovered
  useEffect(() => {
    if (!product || images.length <= 1 || !isAutoPlaying || isHovered) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % images.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [product, images.length, isAutoPlaying, isHovered]);

  if (!product) return null;

  const currentImg = images[activeIdx] || images[0] || "";
  const categoryName =
    categories.find((c) => c.id === p.category_id)?.name || p.category_name || "";

  const displayPrice = Number(p.discount_price || p.price || 0);
  const originalPrice = Number(p.price || 0);
  const discountPct =
    p.discount_price && originalPrice > p.discount_price
      ? Math.round(((originalPrice - p.discount_price) / originalPrice) * 100)
      : 0;
  const currency = settings?.currency || "PKR";

  const handlePrev = () => {
    setIsAutoPlaying(false);
    setActiveIdx((prev) => (prev - 1 + images.length) % images.length);
  };
  const handleNext = () => {
    setIsAutoPlaying(false);
    setActiveIdx((prev) => (prev + 1) % images.length);
  };
  const handleThumbClick = (idx) => {
    setIsAutoPlaying(false);
    setActiveIdx(idx);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-zinc-900 text-white flex items-center justify-center hover:opacity-90 transition"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Side: Auto-Sliding Multi-Image Gallery */}
        <div className="p-5 sm:p-6 bg-white flex flex-col items-center justify-center">
          <div
            className="relative w-full aspect-square bg-white border border-zinc-100 rounded-xl overflow-hidden flex items-center justify-center"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            {currentImg ? (
              <img
                key={activeIdx}
                src={currentImg}
                alt={`${p.name} - ${activeIdx + 1}`}
                className="w-full h-full object-contain p-3 transition-opacity duration-300"
              />
            ) : (
              <div className="text-sm text-zinc-400">No Image Available</div>
            )}

            {/* Loading badge while extra images fetch */}
            {loadingImages && images.length <= 1 && (
              <div className="absolute top-3 left-3 bg-white/90 border border-zinc-200 text-zinc-600 text-[11px] font-medium px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-sm">
                <Loader2 className="w-3 h-3 animate-spin" />
                Loading gallery...
              </div>
            )}

            {/* Prev / Next Arrows, Pause/Play & Counter */}
            {images.length > 1 && (
              <>
                <button
                  onClick={handlePrev}
                  aria-label="Previous image"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 border border-zinc-200 text-zinc-800 flex items-center justify-center shadow hover:bg-white transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={handleNext}
                  aria-label="Next image"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 border border-zinc-200 text-zinc-800 flex items-center justify-center shadow hover:bg-white transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                {/* Pause / Play Auto-Slide Control */}
                <button
                  type="button"
                  onClick={() => setIsAutoPlaying((v) => !v)}
                  aria-label={isAutoPlaying ? "Pause slideshow" : "Play slideshow"}
                  className="absolute bottom-2.5 left-2.5 bg-black/70 hover:bg-black/90 text-white text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 transition"
                >
                  {isAutoPlaying ? (
                    <>
                      <Pause className="w-3 h-3" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" />
                      Auto
                    </>
                  )}
                </button>

                <span className="absolute bottom-2.5 right-2.5 bg-black/70 text-white text-[11px] font-semibold px-2.5 py-1 rounded-full">
                  {activeIdx + 1} / {images.length}
                </span>
              </>
            )}
          </div>

          {/* Clickable Thumbnails */}
          {images.length > 1 && (
            <div className="mt-3 flex items-center justify-center gap-2 flex-wrap w-full">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => handleThumbClick(idx)}
                  className={`w-16 h-16 rounded-lg border-2 overflow-hidden bg-white p-0.5 transition ${
                    idx === activeIdx
                      ? "border-[var(--brand-accent,#dc2626)] ring-1 ring-[var(--brand-accent,#dc2626)]"
                      : "border-zinc-200 hover:border-zinc-400 opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={img}
                    alt={`Thumbnail ${idx + 1}`}
                    className="w-full h-full object-contain rounded"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Side: Product Details */}
        <div className="p-6 sm:p-8 flex flex-col justify-center">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-accent,#dc2626)] mb-1.5">
            {p.brand}
            {p.model ? ` • ${p.model}` : ""}
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-[var(--brand-text,#0a0a0a)] leading-snug pr-8">
            {p.name}
          </h2>

          {categoryName && (
            <div className="text-xs text-zinc-500 mt-1.5">
              Category: <span className="text-zinc-700 font-medium">{categoryName}</span>
            </div>
          )}

          {/* Price Row */}
          <div className="flex items-center gap-2.5 flex-wrap mt-4">
            <span className="text-xl font-extrabold text-[var(--brand-text,#0a0a0a)]">
              {currency} {displayPrice.toLocaleString()}
            </span>
            {discountPct > 0 && (
              <>
                <span className="text-sm text-zinc-400 line-through">
                  {currency} {originalPrice.toLocaleString()}
                </span>
                <span className="text-xs font-bold text-white bg-[var(--brand-accent,#dc2626)] px-2 py-0.5 rounded">
                  -{discountPct}%
                </span>
              </>
            )}
          </div>

          {/* Stock Badge */}
          <div className="mt-4">
            {p.stock > 0 ? (
              <span className="inline-block text-[11px] font-bold uppercase tracking-wide px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                In Stock ({p.stock} Available)
              </span>
            ) : (
              <span className="inline-block text-[11px] font-bold uppercase tracking-wide px-3 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
                Out of Stock
              </span>
            )}
          </div>

          {/* Description */}
          {p.short_desc && (
            <p className="text-sm text-zinc-600 leading-relaxed mt-4">
              {p.short_desc}
            </p>
          )}

          {/* Qty Selector */}
          <div className="flex items-center gap-3 mt-6">
            <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Qty
            </span>
            <div className="flex items-center border border-zinc-200 rounded-lg overflow-hidden">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3 py-2 text-zinc-700 hover:bg-zinc-100 transition"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-4 py-1.5 text-sm font-bold min-w-[40px] text-center">
                {qty}
              </span>
              <button
                onClick={() => setQty((q) => (p.stock > 0 ? Math.min(p.stock, q + 1) : q + 1))}
                className="px-3 py-2 text-zinc-700 hover:bg-zinc-100 transition"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Add to Cart Button */}
          <button
            disabled={p.stock <= 0}
            onClick={() => {
              addToCart(p, qty);
              onClose();
            }}
            className="mt-5 w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold uppercase tracking-wider text-white bg-[var(--brand-primary,#0a0a0a)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <ShoppingBag className="w-4 h-4" />
            {p.stock > 0 ? "Add to Cart" : "Out of Stock"}
          </button>
        </div>
      </div>
    </div>
  );
}