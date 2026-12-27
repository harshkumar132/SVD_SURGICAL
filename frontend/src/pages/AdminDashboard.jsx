import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

const PIE_COLORS = ["#0d9488", "#0284c7", "#f59e0b", "#ef4444", "#8b5cf6", "#10b981", "#ec4899"];

const EMPTY_FORM = {
  name: "",
  category_id: "",
  brand: "",
  model: "",
  price: "",
  discount_price: "",
  stock: "10",
  short_desc: "",
  imageUrl: "",
  images: [],
  featured: false,
  best_seller: false,
  new_arrival: true,
};

function compressImageToDataUrl(file, maxWidth = 800, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function getOrderCity(o) {
  if (o.city) return o.city;
  const parts = String(o.address || "").split(",").map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "Unknown";
}

export default function AdminDashboard() {
  const { token, setToken, settings, setSettings } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [tab, setTab] = useState("overview");
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [analytics, setAnalytics] = useState({ monthly_sales: [], city_sales: [] });

  // Shop settings (inside component!)
  const [shopForm, setShopForm] = useState({
    shop_name: "SVD Surgical",
    tagline: "Precision Medical & Surgical Supplies",
    phone: "03161397481",
    whatsapp: "923161397481",
    email: "harshrohra573@gmail.com",
    address: "",
    currency: "PKR",
    delivery_fee: 200,
    free_delivery_min: 15000,
    delivery_time: "2-4 working days nationwide",
    low_stock_threshold: 10,
    payment_methods: [],
  });

  // Order filters
  const [cityFilter, setCityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  // Forms
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [newCat, setNewCat] = useState({ name: "", description: "" });
  const [newBrand, setNewBrand] = useState("");
  const [newAdmin, setNewAdmin] = useState({ name: "", email: "", password: "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  function notify(text) {
    setMsg(text);
    setTimeout(() => setMsg(""), 3500);
  }

  async function loadAll() {
    try {
      const [sumData, catData, brandData, prodData, ordData, adminData, analData, settingsData] = await Promise.all([
        apiRequest("/admin/dashboard", { auth: true }),
        apiRequest("/categories"),
        apiRequest("/brands").catch(() => []),
        apiRequest("/products"),
        apiRequest("/orders", { auth: true }),
        apiRequest("/admin/users", { auth: true }).catch(() => []),
        apiRequest("/admin/reports/analytics", { auth: true }).catch(() => ({ monthly_sales: [], city_sales: [] })),
        apiRequest("/settings").catch(() => null),
      ]);
      setSummary(sumData);
      setCategories(catData);
      setBrands(brandData);
      setProducts(prodData);
      setOrders(ordData);
      setAdmins(adminData);
      setAnalytics(analData);
      if (settingsData?.shop_name) {
        setShopForm((f) => ({ ...f, ...settingsData }));
      }
      setForm((f) => ({
        ...f,
        category_id: f.category_id || catData[0]?.id || "",
        brand: f.brand || brandData[0]?.name || "",
      }));
    } catch (err) {
      const m = String(err.message || "").toLowerCase();
      if (m.includes("token") || m.includes("401") || m.includes("403") || m.includes("admin access")) {
        localStorage.removeItem("admin_token");
        setToken("");
      }
    }
  }

  useEffect(() => {
    if (token) loadAll();
  }, [token]);

  async function login(e) {
    e.preventDefault();
    setAuthError("");
    try {
      const res = await apiRequest("/auth/login", { method: "POST", body: { email, password } });
      localStorage.setItem("admin_token", res.access_token);
      setToken(res.access_token);
    } catch (err) {
      setAuthError(err.message || "Invalid email or password");
    }
  }

  function logout() {
    localStorage.removeItem("admin_token");
    setToken("");
  }

  async function saveSettings(e) {
    e.preventDefault();
    try {
      const cleanWa = String(shopForm.whatsapp || "").replace(/\D/g, "");
      const updated = await apiRequest("/settings", {
        method: "PUT",
        auth: true,
        body: {
          ...shopForm,
          whatsapp: cleanWa,
          delivery_fee: Number(shopForm.delivery_fee) || 0,
          free_delivery_min: Number(shopForm.free_delivery_min) || 0,
          low_stock_threshold: Number(shopForm.low_stock_threshold) || 10,
        },
      });
      setShopForm((f) => ({ ...f, ...updated }));
      if (setSettings) setSettings(updated);
      notify("Settings saved! Live website updated.");
    } catch (err) {
      notify("Error: " + err.message);
    }
  }

  async function handleImagePick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setForm((f) => ({ ...f, images: [dataUrl], imageUrl: "" }));
      notify("Picture attached!");
    } catch {
      notify("Could not process image.");
    }
  }

  async function saveProduct(e) {
    e.preventDefault();
    if (!form.brand) {
      notify("Please select a Brand first (add one in Brands tab).");
      return;
    }
    setSaving(true);
    try {
      const finalImages = form.images.length ? form.images : form.imageUrl.trim() ? [form.imageUrl.trim()] : [];
      const payload = {
        name: form.name.trim(),
        category_id: form.category_id,
        brand: form.brand.trim(),
        model: form.model.trim(),
        price: Number(form.price),
        discount_price: form.discount_price ? Number(form.discount_price) : null,
        stock: Number(form.stock) || 0,
        short_desc: form.short_desc.trim(),
        images: finalImages,
        specs: { Brand: form.brand.trim(), Model: form.model.trim() },
        featured: form.featured,
        best_seller: form.best_seller,
        new_arrival: form.new_arrival,
      };
      if (editingId) {
        await apiRequest(`/products/${editingId}`, { method: "PUT", body: payload, auth: true });
        notify("Product updated!");
      } else {
        await apiRequest("/products", { method: "POST", body: payload, auth: true });
        notify("Product added!");
      }
      setEditingId(null);
      setForm({ ...EMPTY_FORM, category_id: categories[0]?.id || "", brand: brands[0]?.name || "" });
      await loadAll();
    } catch (err) {
      notify("Error: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  async function addCategory(e) {
    e.preventDefault();
    try {
      const slug = newCat.name.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
      await apiRequest("/categories", {
        method: "POST",
        body: { name: newCat.name.trim(), slug, description: newCat.description.trim(), image: "" },
        auth: true,
      });
      setNewCat({ name: "", description: "" });
      notify("Category added!");
      await loadAll();
    } catch (err) {
      notify("Error: " + err.message);
    }
  }

  async function deleteCategory(id) {
    try {
      await apiRequest(`/categories/${id}`, { method: "DELETE", auth: true });
      notify("Category deleted.");
      await loadAll();
    } catch (err) {
      notify("Error: " + err.message);
    }
  }

  async function addBrand(e) {
    e.preventDefault();
    try {
      await apiRequest("/brands", { method: "POST", body: { name: newBrand.trim() }, auth: true });
      setNewBrand("");
      notify("Brand added!");
      await loadAll();
    } catch (err) {
      notify("Error: " + err.message);
    }
  }

  async function deleteBrand(id) {
    await apiRequest(`/brands/${id}`, { method: "DELETE", auth: true });
    notify("Brand deleted.");
    await loadAll();
  }

  async function addAdminUser(e) {
    e.preventDefault();
    try {
      await apiRequest("/admin/users", { method: "POST", body: newAdmin, auth: true });
      setNewAdmin({ name: "", email: "", password: "" });
      notify("New admin added! They can login immediately.");
      await loadAll();
    } catch (err) {
      notify("Error: " + err.message);
    }
  }

  async function removeAdminUser(id) {
    try {
      await apiRequest(`/admin/users/${id}`, { method: "DELETE", auth: true });
      notify("Admin removed.");
      await loadAll();
    } catch (err) {
      notify("Error: " + err.message);
    }
  }

  const orderCities = useMemo(() => {
    const s = new Set(orders.map(getOrderCity));
    return [...s].sort();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (cityFilter !== "all" && getOrderCity(o).toLowerCase() !== cityFilter.toLowerCase()) return false;
      const tot = Number(o.total || 0);
      if (minPrice !== "" && tot < Number(minPrice)) return false;
      if (maxPrice !== "" && tot > Number(maxPrice)) return false;
      return true;
    });
  }, [orders, statusFilter, cityFilter, minPrice, maxPrice]);

  if (!token) {
    return (
      <form onSubmit={login} className="max-w-sm mx-auto my-16 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
        <h1 className="font-bold text-xl text-slate-900">Admin Login</h1>
        {authError && <div className="text-xs text-red-600 bg-red-50 p-2 rounded-lg">{authError}</div>}
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Admin email" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
        <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
        <button className="w-full bg-teal-600 hover:bg-teal-700 text-white font-semibold py-2.5 rounded-xl text-sm">Sign In</button>
      </form>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <div className="flex flex-wrap gap-2">
          {[
            ["overview", "Overview"],
            ["products", `Products (${products.length})`],
            ["categories", "Categories"],
            ["brands", "Brands"],
            ["inventory", "Inventory"],
            ["orders", `Orders (${orders.length})`],
            ["graphs", "Graphs"],
            ["admins", "Admins"],
            ["settings", "Settings"],
          ].map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} className={`px-3 py-2 rounded-xl text-xs font-semibold ${tab === id ? "bg-teal-600 text-white" : "bg-white border border-slate-200 text-slate-700"}`}>
              {label}
            </button>
          ))}
          <button onClick={logout} className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white">Logout</button>
        </div>
      </div>

      {msg && <div className="bg-teal-50 border border-teal-200 text-teal-800 text-sm px-4 py-2.5 rounded-xl">{msg}</div>}

      {/* OVERVIEW */}
      {tab === "overview" && summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border rounded-2xl p-5"><div className="text-xs text-slate-500">Revenue</div><div className="text-xl font-bold mt-1">{settings.currency} {Number(summary.total_revenue || 0).toLocaleString()}</div></div>
          <div className="bg-white border rounded-2xl p-5"><div className="text-xs text-slate-500">Total Orders</div><div className="text-xl font-bold mt-1">{summary.total_orders}</div></div>
          <div className="bg-white border rounded-2xl p-5"><div className="text-xs text-slate-500">Units Sold</div><div className="text-xl font-bold mt-1">{summary.units_sold}</div></div>
          <div className="bg-white border rounded-2xl p-5"><div className="text-xs text-slate-500">Low Stock Alerts</div><div className="text-xl font-bold mt-1 text-amber-600">{summary.low_stock_count}</div></div>
        </div>
      )}

      {/* PRODUCTS */}
      {tab === "products" && (
        <div className="space-y-6">
          <form onSubmit={saveProduct} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">{editingId ? "Edit Product" : "Add New Product"}</h2>
            {brands.length === 0 && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs p-3 rounded-xl">
                Pehle <strong>Brands</strong> tab mein ja kar kam az kam 1 brand add karein — Product add karne ke liye Brand zaroori hai.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <input required placeholder="Product Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border rounded-xl px-3 py-2" />
              <select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="border rounded-xl px-3 py-2">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select required value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="border rounded-xl px-3 py-2">
                <option value="">Select Brand *</option>
                {brands.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
              </select>
              <input required placeholder="Model Number *" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="border rounded-xl px-3 py-2" />
              <input required type="number" min="1" placeholder={`Price (${settings.currency}) *`} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="border rounded-xl px-3 py-2" />
              <input type="number" min="1" placeholder="Discount Price (optional)" value={form.discount_price} onChange={(e) => setForm({ ...form, discount_price: e.target.value })} className="border rounded-xl px-3 py-2" />
              <input required type="number" min="0" placeholder="Stock *" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="border rounded-xl px-3 py-2" />
              <input required placeholder="Short Description *" value={form.short_desc} onChange={(e) => setForm({ ...form, short_desc: e.target.value })} className="border rounded-xl px-3 py-2 sm:col-span-2" />
            </div>

            <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-semibold">Product Picture (Upload OR URL)</div>
              <div className="flex flex-wrap gap-3 items-center">
                <input type="file" accept="image/*" onChange={handleImagePick} className="text-xs" />
                <input placeholder="Or paste image URL..." value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} className="flex-1 min-w-[200px] border rounded-xl px-3 py-1.5 text-xs bg-white" />
              </div>
              {(form.images[0] || form.imageUrl) && <img src={form.images[0] || form.imageUrl} alt="Preview" className="w-20 h-20 object-cover rounded-xl border mt-2" />}
            </div>

            <div className="flex flex-wrap justify-between items-center gap-3">
              <div className="flex gap-4 text-xs font-medium">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} /> Featured</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.best_seller} onChange={(e) => setForm({ ...form, best_seller: e.target.checked })} /> Best Seller</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.new_arrival} onChange={(e) => setForm({ ...form, new_arrival: e.target.checked })} /> New Arrival</label>
              </div>
              <button disabled={saving} className="bg-teal-600 text-white font-semibold px-6 py-2.5 rounded-xl text-sm">{saving ? "Saving..." : editingId ? "Update Product" : "+ Add Product"}</button>
            </div>
          </form>

          <div className="bg-white border rounded-2xl overflow-x-auto">
            <table className="w-full text-sm min-w-[650px]">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b"><tr><th className="px-4 py-3 text-left">Product</th><th className="px-4 py-3 text-left">Brand</th><th className="px-4 py-3 text-left">Price</th><th className="px-4 py-3 text-left">Stock</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 flex items-center gap-3">
                      {p.images?.[0] ? <img src={p.images[0]} alt="" className="w-10 h-10 rounded-lg object-cover" /> : <div className="w-10 h-10 rounded-lg bg-slate-100" />}
                      <div className="font-semibold">{p.name}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">{p.brand}</td>
                    <td className="px-4 py-3 font-semibold">{settings.currency} {(p.discount_price || p.price).toLocaleString()}</td>
                    <td className="px-4 py-3 text-xs font-bold">{p.stock}</td>
                    <td className="px-4 py-3 text-right space-x-3">
                      <button onClick={() => { setEditingId(p.id); setForm({ ...EMPTY_FORM, ...p, price: String(p.price), discount_price: p.discount_price ? String(p.discount_price) : "", stock: String(p.stock), imageUrl: "" }); }} className="text-xs text-teal-700 font-semibold">Edit</button>
                      <button onClick={async () => { await apiRequest(`/products/${p.id}`, { method: "DELETE", auth: true }); loadAll(); }} className="text-xs text-red-600 font-semibold">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CATEGORIES */}
      {tab === "categories" && (
        <div className="space-y-5">
          <form onSubmit={addCategory} className="bg-white border rounded-2xl p-5 flex flex-wrap gap-3">
            <input required placeholder="Category Name *" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} className="border rounded-xl px-3 py-2 text-sm flex-1 min-w-[180px]" />
            <input placeholder="Short Description" value={newCat.description} onChange={(e) => setNewCat({ ...newCat, description: e.target.value })} className="border rounded-xl px-3 py-2 text-sm flex-1 min-w-[200px]" />
            <button className="bg-teal-600 text-white px-5 py-2 rounded-xl text-sm font-semibold">+ Add Category</button>
          </form>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((c) => (
              <div key={c.id} className="bg-white border rounded-2xl p-4 flex justify-between items-start gap-2">
                <div><div className="font-bold text-sm">{c.name}</div><div className="text-xs text-slate-500 mt-1">{c.description}</div></div>
                <button onClick={() => deleteCategory(c.id)} className="text-xs text-red-600 font-semibold">Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BRANDS */}
      {tab === "brands" && (
        <div className="space-y-5">
          <form onSubmit={addBrand} className="bg-white border rounded-2xl p-5 flex flex-wrap gap-3">
            <input required placeholder="Brand Name (e.g. SialMed Pro)" value={newBrand} onChange={(e) => setNewBrand(e.target.value)} className="border rounded-xl px-3 py-2 text-sm flex-1 min-w-[220px]" />
            <button className="bg-teal-600 text-white px-5 py-2 rounded-xl text-sm font-semibold">+ Add Brand</button>
          </form>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {brands.map((b) => (
              <div key={b.id} className="bg-white border rounded-2xl p-4 flex justify-between items-center">
                <span className="font-semibold text-sm">{b.name}</span>
                <button onClick={() => deleteBrand(b.id)} className="text-xs text-red-600 font-semibold">Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* INVENTORY */}
      {tab === "inventory" && (
        <div className="bg-white border rounded-2xl overflow-x-auto">
          <table className="w-full text-sm min-w-[500px]">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b"><tr><th className="px-4 py-3 text-left">Product</th><th className="px-4 py-3 text-right">Stock</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-semibold">{p.name}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={async () => { await apiRequest(`/products/${p.id}/stock`, { method: "PATCH", body: { stock: Math.max(0, p.stock - 1) }, auth: true }); loadAll(); }} className="w-7 h-7 bg-slate-100 rounded-lg font-bold">-</button>
                    <span className="mx-3 font-bold">{p.stock}</span>
                    <button onClick={async () => { await apiRequest(`/products/${p.id}/stock`, { method: "PATCH", body: { stock: p.stock + 1 }, auth: true }); loadAll(); }} className="w-7 h-7 bg-slate-100 rounded-lg font-bold">+</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ORDERS (CITY, PRICE, STATUS FILTERS) */}
      {tab === "orders" && (
        <div className="space-y-4">
          <div className="bg-white border rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-sm">
            <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="border rounded-xl px-3 py-2">
              <option value="all">All Cities</option>
              {orderCities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded-xl px-3 py-2">
              <option value="all">All Statuses</option>
              {["New", "Pending", "Completed", "Cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input type="number" placeholder="Min Price" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="border rounded-xl px-3 py-2" />
            <input type="number" placeholder="Max Price" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="border rounded-xl px-3 py-2" />
            <button onClick={() => { setCityFilter("all"); setStatusFilter("all"); setMinPrice(""); setMaxPrice(""); }} className="border rounded-xl px-3 py-2 text-xs font-semibold hover:bg-slate-50">Reset Filters</button>
          </div>
          <div className="bg-white border rounded-2xl overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b"><tr><th className="px-4 py-3 text-left">Order</th><th className="px-4 py-3 text-left">Customer</th><th className="px-4 py-3 text-left">City</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-left">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((o) => (
                  <tr key={o.order_id}>
                    <td className="px-4 py-3 font-bold">{o.order_id}</td>
                    <td className="px-4 py-3"><div>{o.customer_name}</div><div className="text-xs text-slate-500">{o.phone}</div></td>
                    <td className="px-4 py-3 text-xs">{getOrderCity(o)}</td>
                    <td className="px-4 py-3 text-right font-bold">{settings.currency} {Number(o.total || 0).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <select value={o.status} onChange={async (e) => { await apiRequest(`/orders/${o.order_id}/status`, { method: "PATCH", body: { status: e.target.value }, auth: true }); loadAll(); }} className="border rounded-lg px-2 py-1 text-xs font-semibold">
                        {["New", "Pending", "Completed", "Cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* GRAPHS */}
      {tab === "graphs" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border rounded-2xl p-5">
            <h2 className="font-bold text-slate-900 mb-4">Monthly Sales ({settings.currency})</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.monthly_sales}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#0d9488" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-white border rounded-2xl p-5">
            <h2 className="font-bold text-slate-900 mb-4">Top Cities by Sales (Pie Chart)</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={analytics.city_sales} dataKey="revenue" nameKey="city" cx="50%" cy="50%" outerRadius={95} label>
                    {analytics.city_sales.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* ADMINS */}
      {tab === "admins" && (
        <div className="space-y-5">
          <form onSubmit={addAdminUser} className="bg-white border rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input required placeholder="Name" value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} className="border rounded-xl px-3 py-2 text-sm" />
            <input required type="email" placeholder="Admin Email *" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} className="border rounded-xl px-3 py-2 text-sm" />
            <input required type="password" minLength={6} placeholder="Strong Password *" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} className="border rounded-xl px-3 py-2 text-sm" />
            <button className="bg-teal-600 text-white rounded-xl px-4 py-2 text-sm font-semibold">+ Add Admin</button>
          </form>
          <div className="bg-white border rounded-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b"><tr><th className="px-4 py-3 text-left">Name</th><th className="px-4 py-3 text-left">Email</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-semibold">{a.name}</td>
                    <td className="px-4 py-3 text-slate-600">{a.email}</td>
                    <td className="px-4 py-3 text-right"><button onClick={() => removeAdminUser(a.id)} className="text-xs text-red-600 font-semibold">Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SETTINGS (EDIT WHATSAPP, EMAIL, SHOP INFO ANYTIME) */}
      {tab === "settings" && (
        <form onSubmit={saveSettings} className="bg-white border border-slate-200 rounded-2xl p-6 max-w-2xl space-y-4">
          <h2 className="font-bold text-lg text-slate-900">Store Contact &amp; Verification Settings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Shop Name</label>
              <input value={shopForm.shop_name} onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })} className="w-full border rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Currency</label>
              <input value={shopForm.currency} onChange={(e) => setShopForm({ ...shopForm, currency: e.target.value })} className="w-full border rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
              <input value={shopForm.phone} onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })} className="w-full border rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">WhatsApp Number (92... format)</label>
              <input value={shopForm.whatsapp} onChange={(e) => setShopForm({ ...shopForm, whatsapp: e.target.value })} placeholder="923161397481" className="w-full border rounded-xl px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Verification / Contact Email</label>
              <input type="email" value={shopForm.email} onChange={(e) => setShopForm({ ...shopForm, email: e.target.value })} className="w-full border rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Flat Shipping Fee</label>
              <input type="number" value={shopForm.delivery_fee} onChange={(e) => setShopForm({ ...shopForm, delivery_fee: e.target.value })} className="w-full border rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Free Delivery Min</label>
              <input type="number" value={shopForm.free_delivery_min} onChange={(e) => setShopForm({ ...shopForm, free_delivery_min: e.target.value })} className="w-full border rounded-xl px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Shop Address</label>
              <input value={shopForm.address} onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })} className="w-full border rounded-xl px-3 py-2" />
            </div>
          </div>
          <button className="bg-teal-600 hover:bg-teal-700 text-white font-semibold px-6 py-2.5 rounded-xl text-sm">
            Save Settings
          </button>
        </form>
      )}
    </div>
  );
}