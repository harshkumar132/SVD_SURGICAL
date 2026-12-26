import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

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

// Compress uploaded image in browser so MongoDB stays fast & light
function compressImageToDataUrl(file, maxWidth = 800, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function AdminDashboard() {
  const { token, setToken, settings } = useStore();
  const [email, setEmail] = useState("admin@medcoresurgical.com");
  const [password, setPassword] = useState("admin123");
  const [authError, setAuthError] = useState("");

  const [tab, setTab] = useState("products"); // overview | products | inventory | orders
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  function notify(text) {
    setMsg(text);
    setTimeout(() => setMsg(""), 3000);
  }

  async function loadAll() {
    try {
      const [sumData, catData, prodData, ordData] = await Promise.all([
        apiRequest("/admin/dashboard", { auth: true }),
        apiRequest("/categories"),
        apiRequest("/products"),
        apiRequest("/orders", { auth: true }),
      ]);
      setSummary(sumData);
      setCategories(catData);
      setProducts(prodData);
      setOrders(ordData);
      if (catData.length && !form.category_id) {
        setForm((f) => ({ ...f, category_id: catData[0].id }));
      }
    } catch (err) {
      if (String(err.message).toLowerCase().includes("token")) {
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
      const res = await apiRequest("/auth/login", {
        method: "POST",
        body: { email, password },
      });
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

  function applyImageUrl() {
    if (!form.imageUrl.trim()) return;
    setForm((f) => ({ ...f, images: [f.imageUrl.trim()] }));
    notify("Image URL added!");
  }

  function startEdit(p) {
    setEditingId(p.id);
    setForm({
      name: p.name || "",
      category_id: p.category_id || categories[0]?.id || "",
      brand: p.brand || "",
      model: p.model || "",
      price: String(p.price ?? ""),
      discount_price: p.discount_price ? String(p.discount_price) : "",
      stock: String(p.stock ?? 0),
      short_desc: p.short_desc || "",
      imageUrl: "",
      images: p.images || [],
      featured: Boolean(p.featured),
      best_seller: Boolean(p.best_seller),
      new_arrival: Boolean(p.new_arrival),
    });
    setTab("products");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveProduct(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const finalImages =
        form.images.length > 0
          ? form.images
          : form.imageUrl.trim()
            ? [form.imageUrl.trim()]
            : [];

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
        notify("New product added!");
      }
      setEditingId(null);
      setForm({ ...EMPTY_FORM, category_id: categories[0]?.id || "" });
      await loadAll();
    } catch (err) {
      notify("Error: " + err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(id) {
    if (!window.confirm("Delete this product?")) return;
    await apiRequest(`/products/${id}`, { method: "DELETE", auth: true });
    notify("Product deleted.");
    await loadAll();
  }

  async function changeStock(id, newStock) {
    const safe = Math.max(0, Number(newStock) || 0);
    await apiRequest(`/products/${id}/stock`, {
      method: "PATCH",
      body: { stock: safe },
      auth: true,
    });
    notify("Stock updated!");
    await loadAll();
  }

  async function changeOrderStatus(orderId, status) {
    await apiRequest(`/orders/${orderId}/status`, {
      method: "PATCH",
      body: { status },
      auth: true,
    });
    notify(`Order ${orderId} marked ${status}`);
    await loadAll();
  }

  const getCatName = (id) => categories.find((c) => c.id === id)?.name || "General";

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
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="text-xs text-slate-500">Manage products, pictures, stock, and orders</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            ["overview", "Overview"],
            ["products", `Products (${products.length})`],
            ["inventory", "Inventory"],
            ["orders", `Orders (${orders.length})`],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                tab === id ? "bg-teal-600 text-white" : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              {label}
            </button>
          ))}
          <button onClick={logout} className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white">
            Logout
          </button>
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

      {/* PRODUCTS (ADD / EDIT / DELETE + IMAGE UPLOAD) */}
      {tab === "products" && (
        <div className="space-y-6">
          <form onSubmit={saveProduct} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg text-slate-900">{editingId ? "Edit Product" : "Add New Product"}</h2>
              {editingId && (
                <button type="button" onClick={() => { setEditingId(null); setForm({ ...EMPTY_FORM, category_id: categories[0]?.id || "" }); }} className="text-xs text-slate-500 underline">
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <input required placeholder="Product Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2" />
              <select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input required placeholder="Brand *" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2" />
              <input required placeholder="Model Number *" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2" />
              <input required type="number" min="1" placeholder={`Price (${settings.currency}) *`} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2" />
              <input type="number" min="1" placeholder="Discount Price (optional)" value={form.discount_price} onChange={(e) => setForm({ ...form, discount_price: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2" />
              <input required type="number" min="0" placeholder="Stock Quantity *" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2" />
              <input required placeholder="Short Description *" value={form.short_desc} onChange={(e) => setForm({ ...form, short_desc: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2 sm:col-span-2" />
            </div>

            {/* Product Image Upload or URL */}
            <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-700">Product Picture (Upload from PC/Mobile OR paste Image URL)</div>
              <div className="flex flex-wrap items-center gap-3">
                <input type="file" accept="image/*" onChange={handleImagePick} className="text-xs" />
                <span className="text-xs text-slate-400">OR</span>
                <div className="flex flex-1 min-w-[220px] gap-2">
                  <input placeholder="https://example.com/product.jpg" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} className="flex-1 border border-slate-300 rounded-xl px-3 py-1.5 text-xs bg-white" />
                  <button type="button" onClick={applyImageUrl} className="px-3 py-1.5 bg-slate-800 text-white rounded-xl text-xs font-semibold">Use URL</button>
                </div>
              </div>
              {form.images[0] && (
                <div className="flex items-center gap-3 pt-1">
                  <img src={form.images[0]} alt="Preview" className="w-20 h-20 object-cover rounded-xl border border-slate-200 bg-white" />
                  <button type="button" onClick={() => setForm({ ...form, images: [], imageUrl: "" })} className="text-xs text-red-600 font-semibold hover:underline">Remove Picture</button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-4 text-xs font-medium">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} /> Featured</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.best_seller} onChange={(e) => setForm({ ...form, best_seller: e.target.checked })} /> Best Seller</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.new_arrival} onChange={(e) => setForm({ ...form, new_arrival: e.target.checked })} /> New Arrival</label>
              </div>
              <button disabled={saving} className="bg-teal-600 hover:bg-teal-700 text-white font-semibold px-6 py-2.5 rounded-xl text-sm">
                {saving ? "Saving..." : editingId ? "Update Product" : "+ Add Product"}
              </button>
            </div>
          </form>

          {/* Products List Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-4 py-3 text-left">Product</th>
                  <th className="px-4 py-3 text-left">Category</th>
                  <th className="px-4 py-3 text-left">Price</th>
                  <th className="px-4 py-3 text-left">Stock</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 flex items-center gap-3">
                      {p.images?.[0] ? (
                        <img src={p.images[0]} alt={p.name} className="w-11 h-11 rounded-lg object-cover bg-slate-100 shrink-0" />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-slate-100 text-[10px] text-slate-400 flex items-center justify-center shrink-0">No img</div>
                      )}
                      <div>
                        <div className="font-semibold text-slate-900">{p.name}</div>
                        <div className="text-xs text-slate-500">{p.brand} • {p.model}</div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{getCatName(p.category_id)}</td>
                    <td className="px-4 py-3 font-semibold">{settings.currency} {(p.discount_price || p.price).toLocaleString()}</td>
                    <td className="px-4 py-3 text-xs font-bold">{p.stock}</td>
                    <td className="px-4 py-3 text-right space-x-3">
                      <button onClick={() => startEdit(p)} className="text-xs font-semibold text-teal-700 hover:underline">Edit</button>
                      <button onClick={() => deleteProduct(p.id)} className="text-xs font-semibold text-red-600 hover:underline">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INVENTORY */}
      {tab === "inventory" && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm min-w-[550px]">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
              <tr><th className="px-4 py-3 text-left">Product</th><th className="px-4 py-3 text-left">Model</th><th className="px-4 py-3 text-right">Stock Quantity</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-semibold">{p.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{p.model}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button onClick={() => changeStock(p.id, p.stock - 1)} className="w-7 h-7 rounded-lg bg-slate-100 font-bold">-</button>
                      <span className="w-10 text-center font-bold">{p.stock}</span>
                      <button onClick={() => changeStock(p.id, p.stock + 1)} className="w-7 h-7 rounded-lg bg-slate-100 font-bold">+</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ORDERS */}
      {tab === "orders" && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-sm min-w-[650px]">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
              <tr><th className="px-4 py-3 text-left">Order</th><th className="px-4 py-3 text-left">Customer</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-left">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.order_id}>
                  <td className="px-4 py-3 font-bold">{o.order_id}</td>
                  <td className="px-4 py-3"><div>{o.customer_name}</div><div className="text-xs text-slate-500">{o.phone}</div></td>
                  <td className="px-4 py-3 text-right font-bold">{settings.currency} {Number(o.total || 0).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <select value={o.status} onChange={(e) => changeOrderStatus(o.order_id, e.target.value)} className="border rounded-lg px-2 py-1 text-xs font-semibold">
                      {["New", "Pending", "Completed", "Cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}