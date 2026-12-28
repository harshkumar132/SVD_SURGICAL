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
        .svd-header-themed {
          background-color: color-mix(in srgb, var(--brand-surface) 90%, transparent);
          border-bottom: 1px solid color-mix(in srgb, var(--brand-accent) 22%, transparent);
          box-shadow: 0 8px 30px -14px color-mix(in srgb, var(--brand-primary) 28%, transparent);
        }
        .svd-top-strip {
          background: linear-gradient(90deg, var(--brand-primary), var(--brand-accent), var(--brand-primary));
        }
        .svd-logo-3d {
          background: linear-gradient(135deg, var(--brand-primary), var(--brand-accent));
          animation: navBadgeFloat 4.5s ease-in-out infinite;
          box-shadow: 0 8px 18px -4px color-mix(in srgb, var(--brand-accent) 55%, transparent), inset 0 1px 0 rgba(255,255,255,0.35);
        }
        .svd-title-3d {
          background: linear-gradient(90deg, var(--brand-primary) 0%, var(--brand-accent) 45%, var(--brand-primary) 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: navShimmer 6s linear infinite;
        }
        .nav-link-3d {
          position: relative;
          color: var(--brand-text);
          transition: color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
        }
        .nav-link-3d:hover {
          background: color-mix(in srgb, var(--brand-accent) 10%, transparent);
          box-shadow: 0 4px 12px -4px color-mix(in srgb, var(--brand-accent) 35%, transparent);
          color: var(--brand-accent);
        }
        .nav-link-active {
          background: linear-gradient(90deg, var(--brand-primary), var(--brand-accent));
          color: #ffffff !important;
          box-shadow: 0 6px 16px -6px color-mix(in srgb, var(--brand-accent) 60%, transparent);
        }
        .nav-admin-pill {
          color: var(--brand-accent);
          border: 1px solid color-mix(in srgb, var(--brand-accent) 35%, transparent);
          background-color: color-mix(in srgb, var(--brand-accent) 10%, transparent);
        }
        .nav-cart-btn {
          background: linear-gradient(90deg, var(--brand-primary), var(--brand-accent));
          color: #ffffff;
          box-shadow: 0 8px 18px -6px color-mix(in srgb, var(--brand-accent) 55%, transparent);
        }
        .nav-cart-badge {
          background-color: #ffffff;
          color: var(--brand-primary);
        }
        .nav-mobile-menu {
          background-color: color-mix(in srgb, var(--brand-surface) 97%, transparent);
          border-top: 1px solid color-mix(in srgb, var(--brand-accent) 18%, transparent);
        }
      `}</style>

      <header className="svd-header-themed sticky top-0 z-40 backdrop-blur-xl">
        {/* Top glowing theme strip */}
        <div className="svd-top-strip h-[3px] w-full" />

        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          {/* 3D Animated Brand Logo */}
          <Link to="/" onClick={() => setOpen(false)} className="flex items-center gap-2.5 group">
            <div className="svd-logo-3d w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-xs tracking-tighter shrink-0">
              SVD
            </div>
            <div className="leading-tight">
              <div className="svd-title-3d font-extrabold text-base sm:text-lg tracking-tight">
                {shopName}
              </div>
              <div
                className="hidden sm:block text-[10px] uppercase tracking-[0.16em] font-medium opacity-60"
                style={{ color: "var(--brand-text)" }}
              >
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
                    active ? "nav-link-active" : ""
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}

            {token && (
              <Link
                to="/admin"
                className="nav-link-3d nav-admin-pill ml-1 flex items-center gap-1 px-3.5 py-2 rounded-xl text-sm font-semibold"
              >
                <ShieldCheck className="w-4 h-4" /> Admin
              </Link>
            )}
          </nav>

          {/* Right: 3D Cart Button + Mobile Toggle */}
          <div className="flex items-center gap-2">
            <Link
              to="/cart"
              className="nav-cart-btn flex items-center gap-2 hover:opacity-95 px-3.5 py-2 rounded-xl text-sm font-semibold transition"
            >
              <ShoppingCart className="w-4 h-4 text-white" />
              <span className="nav-cart-badge text-xs font-extrabold rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center">
                {count}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="md:hidden p-2 rounded-xl border border-slate-200 shadow-sm"
              style={{
                backgroundColor: "var(--brand-surface)",
                color: "var(--brand-text)",
              }}
            >
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {open && (
          <div className="nav-mobile-menu md:hidden backdrop-blur-xl px-4 py-3 space-y-1.5 shadow-lg">
            {NAV_LINKS.map((l) => {
              const active = pathname === l.to;
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  onClick={() => setOpen(false)}
                  className={`block px-3.5 py-2.5 rounded-xl text-sm font-semibold nav-link-3d ${
                    active ? "nav-link-active" : ""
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
                className="nav-admin-pill flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold"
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