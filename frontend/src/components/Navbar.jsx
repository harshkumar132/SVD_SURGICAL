import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, ShoppingCart, X } from "lucide-react";
import { useStore } from "../context/StoreContext";

export default function Navbar() {
  const { cart, settings, token } = useStore();
  const [open, setOpen] = useState(false);
  const count = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 px-4 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <Link to="/" onClick={() => setOpen(false)} className="font-extrabold text-teal-700 text-lg">
          {settings.shop_name}
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex gap-5 text-sm font-medium text-slate-600">
          <Link to="/">Home</Link>
          <Link to="/products">Products</Link>
          <Link to="/brands">Brands</Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
          {token && <Link to="/admin" className="text-teal-700 font-semibold">Admin</Link>}
        </nav>

        <div className="flex items-center gap-2">
          <Link to="/cart" onClick={() => setOpen(false)} className="flex items-center gap-1.5 bg-slate-100 px-3 py-2 rounded-xl text-sm font-semibold">
            <ShoppingCart className="w-4 h-4 text-teal-700" /> {count}
          </Link>

          {/* Mobile Hamburger Button */}
          <button
            onClick={() => setOpen(!open)}
            aria-label="Toggle Menu"
            className="md:hidden p-2 rounded-xl bg-slate-100 text-slate-700"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {open && (
        <nav className="md:hidden mt-3 pt-3 border-t border-slate-200 flex flex-col gap-2 text-sm font-medium text-slate-700">
          <Link to="/" onClick={() => setOpen(false)} className="py-2 px-2 rounded-lg hover:bg-slate-100">Home</Link>
          <Link to="/products" onClick={() => setOpen(false)} className="py-2 px-2 rounded-lg hover:bg-slate-100">Products</Link>
          <Link to="/brands" onClick={() => setOpen(false)} className="py-2 px-2 rounded-lg hover:bg-slate-100">Brands</Link>
          <Link to="/about" onClick={() => setOpen(false)} className="py-2 px-2 rounded-lg hover:bg-slate-100">About</Link>
          <Link to="/contact" onClick={() => setOpen(false)} className="py-2 px-2 rounded-lg hover:bg-slate-100">Contact</Link>
          {token && (
            <Link to="/admin" onClick={() => setOpen(false)} className="py-2 px-2 rounded-lg bg-teal-50 text-teal-700 font-semibold">
              Admin
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}