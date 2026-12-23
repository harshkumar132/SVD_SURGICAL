import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";

export default function Footer() {
  const { settings } = useStore();
  return (
    <footer className="bg-slate-900 text-slate-400 text-sm py-10 px-4 mt-auto">
      <div className="max-w-7xl mx-auto flex flex-wrap justify-between gap-6">
        <div>
          <div className="font-bold text-white mb-1">{settings.shop_name}</div>
          <p>{settings.phone} • {settings.email}</p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link to="/faqs">FAQs</Link>
          <Link to="/delivery">Delivery Policy</Link>
          <Link to="/returns">Return & Refund</Link>
          <Link to="/privacy">Privacy Policy</Link>
        </div>
      </div>
    </footer>
  );
}
