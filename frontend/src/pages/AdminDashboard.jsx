import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

export default function AdminDashboard() {
  const { token, setToken, settings } = useStore();
  const [email, setEmail] = useState("admin@medcoresurgical.com");
  const [password, setPassword] = useState("admin123");
  const [summary, setSummary] = useState(null);

  async function login(e) {
    e.preventDefault();
    const res = await apiRequest("/auth/login", { method: "POST", body: { email, password } });
    localStorage.setItem("admin_token", res.access_token);
    setToken(res.access_token);
  }

  useEffect(() => {
    if (token) {
      apiRequest("/admin/dashboard", { auth: true }).then(setSummary).catch(() => {});
    }
  }, [token]);

  if (!token) {
    return (
      <form onSubmit={login} className="max-w-sm mx-auto my-16 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h1 className="font-bold text-xl">Admin Login</h1>
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-sm" />
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-sm" />
        <button className="w-full bg-teal-600 text-white font-semibold py-2.5 rounded-xl">Sign In</button>
      </form>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <h1 className="text-2xl font-bold">Admin Dashboard</h1>
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border rounded-2xl p-5"><div className="text-xs text-slate-500">Revenue</div><div className="text-xl font-bold">{settings.currency} {summary.total_revenue.toLocaleString()}</div></div>
          <div className="bg-white border rounded-2xl p-5"><div className="text-xs text-slate-500">Orders</div><div className="text-xl font-bold">{summary.total_orders}</div></div>
          <div className="bg-white border rounded-2xl p-5"><div className="text-xs text-slate-500">Units Sold</div><div className="text-xl font-bold">{summary.units_sold}</div></div>
          <div className="bg-white border rounded-2xl p-5"><div className="text-xs text-slate-500">Low Stock Alerts</div><div className="text-xl font-bold text-amber-600">{summary.low_stock_count}</div></div>
        </div>
      )}
    </div>
  );
}
