import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ShoppingCart, Menu, X, ShieldCheck } from "lucide-react";
import { useStore } from "../context/StoreContext";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/products", label: "Products" },
  { to: "/brands", label: "Brands" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

export default function Navbar() {
  const { cart, settings, token } = useStore();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const count = cart.reduce((s, i) => s + Number(i.qty || 1), 0);
  const shopName = settings?.shop_name || "SVD Surgical";

  return (
    <>
      <style>{`
        @keyframes navBadgeFloat {
          0%, 100% { transform: perspective(600px) rotateY(-12deg) rotateX(6deg) translateY(0px); }
          50% { transform: perspective(600px) rotateY(12deg) rotateX(-6deg) translateY(-2px); }
        }
        @keyframes navShimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        .svd-logo-3d {
          animation: navBadgeFloat 4.5s ease-in-out infinite;
          box-shadow: 0 8px 18px -4px rgba(13, 148, 136, 0.55), inset 0 1px 0 rgba(255,255,255,0.35);
        }
        .svd-title-3d {
          background: linear-gradient(90deg, #0b1220 0%, #0d9488 40%, #06b6d4 55%, #0b1220 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: navShimmer 6s linear infinite;
        }
        .nav-link-3d {
          position: relative;
          transition: color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
        }
        .nav-link-3d:hover {
          background: rgba(13, 148, 136, 0.08);
          box-shadow: 0 4px 12px -4px rgba(13, 148, 136, 0.35);
          color: #0d9488;
        }
      `}</style>

      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-xl border-b border-teal-500/20 shadow-[0_8px_30px_-14px_rgba(11,18,32,0.22)]">
        {/* Top subtle cyan-teal glowing strip */}
        <div className="h-[3px] w-full bg-gradient-to-r from-[#0b1220] via-[#0d9488] to-[#06b6d4]" />

        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          {/* 3D Animated Brand Logo */}
          <Link to="/" onClick={() => setOpen(false)} className="flex items-center gap-2.5 group">
            <div className="svd-logo-3d w-9 h-9 rounded-xl bg-gradient-to-br from-[#0b1220] via-[#0d9488] to-[#06b6d4] flex items-center justify-center text-white font-black text-xs tracking-tighter shrink-0">
              SVD
            </div>
            <div className="leading-tight">
              <div className="svd-title-3d font-extrabold text-base sm:text-lg tracking-tight">
                {shopName}
              </div>
              <div className="hidden sm:block text-[10px] uppercase tracking-[0.16em] text-slate-500 font-medium">
                Surgical & Medical
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5">
            {NAV_LINKS.map((l) => {
              const active = pathname === l.to;
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  className={`nav-link-3d px-3.5 py-2 rounded-xl text-sm font-semibold ${
                    active
                      ? "bg-gradient-to-r from-[#0b1220] to-[#0d9488] text-white shadow-[0_6px_16px_-6px_rgba(13,148,136,0.65)]"
                      : "text-slate-700"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}

            {token && (
              <Link
                to="/admin"
                className="nav-link-3d ml-1 flex items-center gap-1 px-3.5 py-2 rounded-xl text-sm font-semibold text-teal-700 border border-teal-200 bg-teal-50/70"
              >
                <ShieldCheck className="w-4 h-4" /> Admin
              </Link>
            )}
          </nav>

          {/* Right: 3D Cart Button + Mobile Toggle */}
          <div className="flex items-center gap-2">
            <Link
              to="/cart"
              className="flex items-center gap-2 bg-gradient-to-r from-[#0b1220] to-[#0d9488] hover:opacity-95 text-white px-3.5 py-2 rounded-xl text-sm font-semibold shadow-[0_8px_18px_-6px_rgba(13,148,136,0.6)] transition"
            >
              <ShoppingCart className="w-4 h-4 text-cyan-300" />
              <span className="bg-cyan-400 text-[#0b1220] text-xs font-extrabold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center">
                {count}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="md:hidden p-2 rounded-xl border border-slate-200 bg-white/90 text-slate-800 shadow-sm"
            >
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {open && (
          <div className="md:hidden border-t border-teal-500/15 bg-white/95 backdrop-blur-xl px-4 py-3 space-y-1.5 shadow-lg">
            {NAV_LINKS.map((l) => {
              const active = pathname === l.to;
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  onClick={() => setOpen(false)}
                  className={`block px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                    active
                      ? "bg-gradient-to-r from-[#0b1220] to-[#0d9488] text-white"
                      : "text-slate-700 hover:bg-teal-50"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
            {token && (
              <Link
                to="/admin"
                onClick={() => setOpen(false)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-teal-700 bg-teal-50"
              >
                <ShieldCheck className="w-4 h-4" /> Admin Dashboard
              </Link>
            )}
          </div>
        )}
      </header>
    </>
  );
}