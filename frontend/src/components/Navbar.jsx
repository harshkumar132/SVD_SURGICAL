import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import { useStore } from "../context/StoreContext";

export default function Navbar() {
  const { cart, settings, token } = useStore();
  const count = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 px-4 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <Link to="/" className="font-extrabold text-teal-700 text-lg">{settings.shop_name}</Link>
        <nav className="hidden md:flex gap-5 text-sm font-medium text-slate-600">
          <Link to="/">Home</Link>
          <Link to="/products">Products</Link>
          <Link to="/brands">Brands</Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
          {token && <Link to="/admin" className="text-teal-700 font-semibold">Admin</Link>}
        </nav>
        <Link to="/cart" className="flex items-center gap-2 bg-slate-100 px-3 py-2 rounded-xl text-sm font-semibold">
          <ShoppingCart className="w-4 h-4 text-teal-700" /> {count}
        </Link>
      </div>
    </header>
  );
}