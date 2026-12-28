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
import { Printer, Download, X, Plus, Trash2, AlertTriangle } from "lucide-react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

const PIE_COLORS = ["#0d9488", "#0284c7", "#f59e0b", "#ef4444", "#8b5cf6", "#10b981", "#ec4899", "#64748b"];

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

function titleCase(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Always returns ONLY the city name (never full address)
function getOrderCity(o) {
  if (o.city && String(o.city).trim()) {
    const cleaned = String(o.city).split(",")[0].trim();
    if (cleaned) return titleCase(cleaned);
  }
  const parts = String(o.address || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return "Unknown";
  const last = parts[parts.length - 1].replace(/\d+/g, "").trim();
  if (!last || last.toLowerCase() === "pakistan") {
    const prev = parts.length > 1 ? parts[parts.length - 2].replace(/\d+/g, "").trim() : "";
    return prev ? titleCase(prev) : "Unknown";
  }
  return titleCase(last);
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function openPrintWindow(title, bodyHtml) {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    alert("Popup blocked! Please allow popups for this site to print or save PDF.");
    return;
  }
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #111; margin: 24px; font-size: 12px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    h2 { font-size: 14px; margin: 16px 0 8px; }
    .meta { color: #555; font-size: 11px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: bold; }
    .low { background: #fef3c7; color: #92400e; font-weight: bold; }
    .out { background: #fee2e2; color: #991b1b; font-weight: bold; }
    .right { text-align: right; }
    .box { border: 1px solid #cbd5e1; padding: 12px; border-radius: 6px; margin-bottom: 12px; }
    .grid { display: flex; gap: 16px; }
    .grid > div { flex: 1; }
    .no-print { margin-bottom: 16px; padding: 8px 14px; background: #0f172a; color: #fff; border: none; border-radius: 6px; cursor: pointer; }
    @media print { .no-print { display: none; } body { margin: 10px; } }
  </style>
</head>
<body>
  <button class="no-print" onclick="window.print()">Print / Save as PDF</button>
  ${bodyHtml}
  <script>setTimeout(() => { window.print(); }, 250);</script>
</body>
</html>`);
  win.document.close();
}

export default function AdminDashboard() {
  const { token, setToken, settings, setSettings } = useStore();
  const currency = settings?.currency || "PKR";

  // Auth + 2FA OTP states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [loginStep, setLoginStep] = useState("credentials"); // "credentials" | "otp"
  const [loginOtp, setLoginOtp] = useState("");
  const [loginInfo, setLoginInfo] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState("overview");
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [analytics, setAnalytics] = useState({ monthly_sales: [], city_sales: [] });

  // Order filters
  const [cityFilter, setCityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Product form
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [uploadingImgs, setUploadingImgs] = useState(false);

  // Category, Brand, Admin forms
  const [newCatName, setNewCatName] = useState("");
  const [newBrandName, setNewBrandName] = useState("");
  const [newBrandDesc, setNewBrandDesc] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");

  // Settings form (includes Home Page + Theme + Banners)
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
    announcement_text: "Free delivery across Pakistan on orders above PKR 15,000",
    hero_badge: "Trusted Medical & Surgical Supplier",
    hero_title: "Precision Surgical & Medical Supplies",
    hero_subtitle: "Genuine diagnostic devices, surgical instruments, disposables, and hospital equipment delivered nationwide.",
    hero_image: "",
    hero_cta_text: "Shop Products",
    bulk_title: "Need Bulk Supply for Your Clinic or Hospital?",
    bulk_subtitle: "Get special wholesale rates, verified brands, and dedicated dispatch support.",
    primary_color: "#0a0a0a",
    accent_color: "#dc2626",
    bg_color: "#ffffff",
    text_color: "#0a0a0a",
    font_family: "Inter, system-ui, sans-serif",
    banners: [],
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [msg, setMsg] = useState("");

  const lowStockThreshold = Number(shopForm.low_stock_threshold || settings?.low_stock_threshold || 10);

  useEffect(() => {
    if (settings) {
      setShopForm((prev) => ({
        ...prev,
        ...settings,
        shop_name: settings.shop_name || "SVD Surgical",
        phone: settings.phone || "03161397481",
        whatsapp: settings.whatsapp || "923161397481",
        email: settings.email || "harshrohra573@gmail.com",
        currency: settings.currency || "PKR",
        delivery_fee: settings.delivery_fee ?? 200,
        free_delivery_min: settings.free_delivery_min ?? 15000,
        low_stock_threshold: settings.low_stock_threshold ?? 10,
        primary_color: settings.primary_color || "#0a0a0a",
        accent_color: settings.accent_color || "#dc2626",
        bg_color: settings.bg_color || "#ffffff",
        text_color: settings.text_color || "#0a0a0a",
        font_family: settings.font_family || "Inter, system-ui, sans-serif",
        banners: Array.isArray(settings.banners) ? settings.banners : [],
      }));
    }
  }, [settings]);

  async function loadAll() {
    try {
      const [sumData, catData, brandData, prodData, ordData, adminData, analData] = await Promise.all([
        apiRequest("/admin/dashboard", { auth: true }),
        apiRequest("/categories"),
        apiRequest("/brands").catch(() => []),
        apiRequest("/products"),
        apiRequest("/orders", { auth: true }),
        apiRequest("/admin/users", { auth: true }).catch(() => []),
        apiRequest("/admin/reports/analytics", { auth: true }).catch(() => ({ monthly_sales: [], city_sales: [] })),
      ]);
      setSummary(sumData);
      setCategories(Array.isArray(catData) ? catData : []);
      setBrands(Array.isArray(brandData) ? brandData : []);
      setProducts(Array.isArray(prodData) ? prodData : []);
      setOrders(Array.isArray(ordData) ? ordData : []);
      setAdmins(Array.isArray(adminData) ? adminData : []);
      setAnalytics(analData || { monthly_sales: [], city_sales: [] });
      setForm((f) => ({
        ...f,
        category_id: f.category_id || catData?.[0]?.id || "",
        brand: f.brand || brandData?.[0]?.name || "",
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

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError("");
    setLoginInfo("");
    setAuthLoading(true);
    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: {
          email,
          password,
          otp: loginStep === "otp" ? loginOtp.trim() : "",
        },
      });
      if (data.otp_required) {
        setLoginOtp("");
        setLoginInfo(data.message || "6-digit security code sent to your email.");
        setLoginStep("otp");
        return;
      }
      localStorage.setItem("admin_token", data.access_token);
      setToken(data.access_token);
      setLoginStep("credentials");
      setLoginOtp("");
    } catch (err) {
      setAuthError(err.message || "Invalid email or password");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("admin_token");
    setToken("");
    setLoginStep("credentials");
    setLoginOtp("");
    setLoginInfo("");
    setAuthError("");
  }

  function notify(text) {
    setMsg(text);
    setTimeout(() => setMsg(""), 3000);
  }

  // Lookup maps
  const categoryMap = useMemo(() => {
    const m = {};
    categories.forEach((c) => {
      m[c.id] = c.name;
    });
    return m;
  }, [categories]);

  const productMap = useMemo(() => {
    const m = {};
    products.forEach((p) => {
      m[p.id] = p;
    });
    return m;
  }, [products]);

  // --- PDF / Print Inventory Report ---
  function handlePrintInventory() {
    const now = new Date().toLocaleString();
    const lowCount = products.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= lowStockThreshold).length;
    const outCount = products.filter((p) => Number(p.stock) <= 0).length;
    const totalUnits = products.reduce((s, p) => s + Number(p.stock || 0), 0);
    const totalValue = products.reduce(
      (s, p) => s + Number(p.stock || 0) * Number(p.discount_price || p.price || 0),
      0
    );

    const rows = products
      .map((p, idx) => {
        const st = Number(p.stock || 0);
        const statusLabel = st <= 0 ? "OUT OF STOCK" : st <= lowStockThreshold ? "LOW STOCK" : "In Stock";
        const rowClass = st <= 0 ? "out" : st <= lowStockThreshold ? "low" : "";
        const price = Number(p.discount_price || p.price || 0);
        return `<tr class="${rowClass}">
          <td>${idx + 1}</td>
          <td>${escapeHtml(p.name)}</td>
          <td>${escapeHtml(p.brand || "-")}</td>
          <td>${escapeHtml(categoryMap[p.category_id] || "-")}</td>
          <td>${escapeHtml(p.model || "-")}</td>
          <td class="right">${escapeHtml(currency)} ${price.toLocaleString()}</td>
          <td class="right">${st}</td>
          <td>${statusLabel}</td>
        </tr>`;
      })
      .join("");

    openPrintWindow(
      `${shopForm.shop_name} - Inventory Report`,
      `<h1>${escapeHtml(shopForm.shop_name)} — Full Inventory Report</h1>
       <div class="meta">Generated: ${escapeHtml(now)} | Total Products: ${products.length} | Total Units: ${totalUnits} | Low Stock: ${lowCount} | Out of Stock: ${outCount} | Est. Stock Value: ${escapeHtml(currency)} ${totalValue.toLocaleString()}</div>
       <table>
         <thead>
           <tr>
             <th>#</th>
             <th>Product Name</th>
             <th>Brand</th>
             <th>Category</th>
             <th>Model</th>
             <th class="right">Unit Price</th>
             <th class="right">Stock</th>
             <th>Status</th>
           </tr>
         </thead>
         <tbody>${rows}</tbody>
       </table>`
    );
  }

  // --- Print Shipping / Transport Slip for an Order ---
  function handlePrintOrder(o) {
    const city = getOrderCity(o);
    const itemsHtml = (o.items || [])
      .map((item, idx) => {
        const p = productMap[item.product_id];
        const name = item.name || p?.name || "Product";
        const qty = Number(item.qty || 1);
        const unit = Number(item.unit_price || item.price || p?.discount_price || p?.price || 0);
        return `<tr>
          <td>${idx + 1}</td>
          <td>${escapeHtml(name)}</td>
          <td class="right">${qty}</td>
          <td class="right">${escapeHtml(currency)} ${unit.toLocaleString()}</td>
          <td class="right">${escapeHtml(currency)} ${(qty * unit).toLocaleString()}</td>
        </tr>`;
      })
      .join("");

    const payment = o.payment_method || "Cash on Delivery (COD)";
    const total = Number(o.total || 0);
    const subtotal = Number(o.subtotal ?? total);
    const shipping = Number(o.delivery_fee ?? o.shipping_fee ?? Math.max(0, total - subtotal));

    openPrintWindow(
      `Order Slip - ${o.order_id || o.id || ""}`,
      `<div class="box">
        <h1>${escapeHtml(shopForm.shop_name)} — Shipping & Order Slip</h1>
        <div class="meta">Phone: ${escapeHtml(shopForm.phone)} | Email: ${escapeHtml(shopForm.email)} | Order ID: ${escapeHtml(o.order_id || o.id)} | Date: ${escapeHtml(o.created_at ? new Date(o.created_at).toLocaleString() : "")}</div>
        <div class="grid">
          <div class="box">
            <strong>DELIVER TO (RECEIVER):</strong><br/>
            <div style="font-size:15px;font-weight:bold;margin:4px 0;">${escapeHtml(o.customer_name)}</div>
            <div>Phone: <strong>${escapeHtml(o.phone)}</strong></div>
            <div>Address: ${escapeHtml(o.address)}</div>
            <div>City: <strong>${escapeHtml(city)}</strong></div>
          </div>
          <div class="box">
            <strong>ORDER INFO:</strong><br/>
            <div style="margin-top:4px;">Status: <strong>${escapeHtml(o.status || "New")}</strong></div>
            <div>Payment Method: <strong>${escapeHtml(payment)}</strong></div>
            <div>Amount to Collect / Total: <strong style="font-size:15px;">${escapeHtml(currency)} ${total.toLocaleString()}</strong></div>
            ${o.notes ? `<div>Notes: ${escapeHtml(o.notes)}</div>` : ""}
          </div>
        </div>
        <h2>Order Items</h2>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Item</th>
              <th class="right">Qty</th>
              <th class="right">Rate</th>
              <th class="right">Amount</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <div style="text-align:right;margin-top:12px;font-size:13px;">
          <div>Subtotal: ${escapeHtml(currency)} ${subtotal.toLocaleString()}</div>
          <div>Shipping: ${escapeHtml(currency)} ${shipping.toLocaleString()}</div>
          <div style="font-size:16px;font-weight:bold;margin-top:4px;">Grand Total: ${escapeHtml(currency)} ${total.toLocaleString()}</div>
        </div>
      </div>`
    );
  }

  // --- Multiple Image Upload ---
  async function handleMultipleImageUpload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingImgs(true);
    try {
      const compressed = await Promise.all(files.map((f) => compressImageToDataUrl(f)));
      setForm((prev) => ({
        ...prev,
        images: [...(prev.images || []), ...compressed],
      }));
      notify(`${compressed.length} image(s) added`);
    } catch {
      notify("Error uploading image(s)");
    } finally {
      setUploadingImgs(false);
      e.target.value = "";
    }
  }

  function handleAddImageUrl() {
    const url = (form.imageUrl || "").trim();
    if (!url) return;
    setForm((prev) => ({
      ...prev,
      images: [...(prev.images || []), url],
      imageUrl: "",
    }));
  }

  function handleRemoveImage(idx) {
    setForm((prev) => ({
      ...prev,
      images: (prev.images || []).filter((_, i) => i !== idx),
    }));
  }

  // --- Product Save / Edit / Delete ---
  async function handleSaveProduct(e) {
    e.preventDefault();
    const finalImages = [...(form.images || [])];
    if (form.imageUrl.trim()) finalImages.push(form.imageUrl.trim());

    const payload = {
      name: form.name.trim(),
      category_id: form.category_id,
      brand: form.brand.trim(),
      model: form.model.trim() || "Standard",
      price: Number(form.price),
      discount_price: form.discount_price ? Number(form.discount_price) : null,
      stock: Number(form.stock || 0),
      short_desc: form.short_desc.trim(),
      images: finalImages,
      featured: Boolean(form.featured),
      best_seller: Boolean(form.best_seller),
      new_arrival: Boolean(form.new_arrival),
    };

    try {
      if (editingId) {
        await apiRequest(`/products/${editingId}`, {
          method: "PUT",
          auth: true,
          body: payload,
        });
        notify("Product updated!");
      } else {
        await apiRequest("/products", {
          method: "POST",
          auth: true,
          body: payload,
        });
        notify("Product added!");
      }
      setEditingId(null);
      setForm({
        ...EMPTY_FORM,
        category_id: categories[0]?.id || "",
        brand: brands[0]?.name || "",
      });
      loadAll();
    } catch (err) {
      notify(err.message || "Error saving product");
    }
  }

  function startEditProduct(p) {
    setEditingId(p.id);
    setForm({
      name: p.name || "",
      category_id: p.category_id || "",
      brand: p.brand || "",
      model: p.model || "",
      price: String(p.price ?? ""),
      discount_price: p.discount_price ? String(p.discount_price) : "",
      stock: String(p.stock ?? 0),
      short_desc: p.short_desc || "",
      imageUrl: "",
      images: Array.isArray(p.images) ? p.images : [],
      featured: Boolean(p.featured),
      best_seller: Boolean(p.best_seller),
      new_arrival: Boolean(p.new_arrival),
    });
    setTab("products");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDeleteProduct(id) {
    if (!window.confirm("Delete this product?")) return;
    await apiRequest(`/products/${id}`, { method: "DELETE", auth: true });
    notify("Product deleted");
    loadAll();
  }

  async function handleStockChange(p, delta) {
    const next = Math.max(0, Number(p.stock || 0) + delta);
    await apiRequest(`/products/${p.id}/stock`, {
      method: "PATCH",
      auth: true,
      body: { stock: next },
    });
    loadAll();
  }

  // --- Categories ---
  async function handleAddCategory(e) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const slug = newCatName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await apiRequest("/categories", {
      method: "POST",
      auth: true,
      body: { name: newCatName.trim(), slug },
    });
    setNewCatName("");
    notify("Category added");
    loadAll();
  }

  async function handleDeleteCategory(id) {
    if (!window.confirm("Delete this category?")) return;
    await apiRequest(`/categories/${id}`, { method: "DELETE", auth: true });
    loadAll();
  }

  // --- Brands ---
  async function handleAddBrand(e) {
    e.preventDefault();
    if (!newBrandName.trim()) return;
    await apiRequest("/brands", {
      method: "POST",
      auth: true,
      body: {
        name: newBrandName.trim(),
        description: newBrandDesc.trim(),
      },
    });
    setNewBrandName("");
    setNewBrandDesc("");
    notify("Brand added");
    loadAll();
  }

  async function handleDeleteBrand(id) {
    if (!window.confirm("Delete this brand?")) return;
    await apiRequest(`/brands/${id}`, { method: "DELETE", auth: true });
    loadAll();
  }

  // --- Orders ---
  async function handleStatusChange(orderId, status) {
    await apiRequest(`/orders/${orderId}/status`, {
      method: "PATCH",
      auth: true,
      body: { status },
    });
    notify("Order status updated");
    loadAll();
  }

  const cityOptions = useMemo(() => {
    const s = new Set();
    orders.forEach((o) => s.add(getOrderCity(o)));
    return Array.from(s).sort();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (cityFilter !== "all" && getOrderCity(o) !== cityFilter) return false;
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      return true;
    });
  }, [orders, cityFilter, statusFilter]);

  // --- Analytics Graphs ---
  const cityChartData = useMemo(() => {
    const map = {};
    orders.forEach((o) => {
      if (o.status === "Cancelled") return;
      const city = getOrderCity(o);
      map[city] = (map[city] || 0) + Number(o.total || 0);
    });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [orders]);

  const categoryChartData = useMemo(() => {
    const map = {};
    orders.forEach((o) => {
      if (o.status === "Cancelled") return;
      (o.items || []).forEach((item) => {
        const p = productMap[item.product_id];
        const catName = p ? categoryMap[p.category_id] || "Uncategorized" : "Other";
        const unit = Number(item.unit_price || item.price || p?.discount_price || p?.price || 0);
        const amt = unit * Number(item.qty || 1);
        map[catName] = (map[catName] || 0) + amt;
      });
    });
    return Object.entries(map)
      .map(([name, sales]) => ({ name, sales }))
      .sort((a, b) => b.sales - a.sales);
  }, [orders, productMap, categoryMap]);

  const brandChartData = useMemo(() => {
    const map = {};
    orders.forEach((o) => {
      if (o.status === "Cancelled") return;
      (o.items || []).forEach((item) => {
        const p = productMap[item.product_id];
        const brandName = (p?.brand || "Unknown Brand").trim();
        const unit = Number(item.unit_price || item.price || p?.discount_price || p?.price || 0);
        const amt = unit * Number(item.qty || 1);
        map[brandName] = (map[brandName] || 0) + amt;
      });
    });
    return Object.entries(map)
      .map(([name, sales]) => ({ name, sales }))
      .sort((a, b) => b.sales - a.sales);
  }, [orders, productMap]);

  const monthlyChartData = useMemo(() => {
    if (analytics?.monthly_sales?.length) return analytics.monthly_sales;
    const map = {};
    orders.forEach((o) => {
      if (o.status === "Cancelled" || !o.created_at) return;
      const d = new Date(o.created_at);
      const label = d.toLocaleString("en-US", { month: "short", year: "2-digit" });
      map[label] = (map[label] || 0) + Number(o.total || 0);
    });
    return Object.entries(map).map(([month, sales]) => ({ month, sales }));
  }, [analytics, orders]);

  // --- Admins ---
  async function handleAddAdmin(e) {
    e.preventDefault();
    try {
      await apiRequest("/admin/users", {
        method: "POST",
        auth: true,
        body: { email: newAdminEmail.trim(), password: newAdminPassword },
      });
      setNewAdminEmail("");
      setNewAdminPassword("");
      notify("Admin added");
      loadAll();
    } catch (err) {
      notify(err.message || "Error adding admin");
    }
  }

  async function handleDeleteAdmin(id) {
    if (!window.confirm("Remove this admin?")) return;
    await apiRequest(`/admin/users/${id}`, { method: "DELETE", auth: true });
    loadAll();
  }

  // --- Settings ---
  async function handleSaveSettings(e) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await apiRequest("/settings", {
        method: "PUT",
        auth: true,
        body: {
          ...shopForm,
          delivery_fee: Number(shopForm.delivery_fee || 0),
          free_delivery_min: Number(shopForm.free_delivery_min || 0),
          low_stock_threshold: Number(shopForm.low_stock_threshold || 10),
        },
      });
      if (setSettings) setSettings(updated);
      notify("Settings & theme saved!");
    } catch (err) {
      notify(err.message || "Failed to save settings");
    } finally {
      setSavingSettings(false);
    }
  }

  // 2FA Protected Admin Login Screen
  if (!token) {
    return (
      <div className="max-w-md mx-auto my-16 p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
        <h1 className="text-xl font-bold mb-1">Admin Login</h1>
        <p className="text-xs text-slate-500 mb-4">Protected with 2-Step Email Verification</p>
        {loginInfo && (
          <p className="text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 text-xs mb-3">
            {loginInfo}
          </p>
        )}
        {authError && (
          <p className="text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5 text-xs mb-3">
            {authError}
          </p>
        )}

        <form onSubmit={handleLogin} className="space-y-3">
          {loginStep === "credentials" ? (
            <>
              <input
                type="email"
                required
                placeholder="Admin Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-teal-600 hover:bg-teal-700 disabled:bg-slate-400 text-white py-2.5 rounded-xl font-semibold text-sm"
              >
                {authLoading ? "Sending Code..." : "Send Login Code"}
              </button>
            </>
          ) : (
            <>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                autoFocus
                placeholder="Enter 6-digit code"
                value={loginOtp}
                onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, ""))}
                className="w-full border-2 border-slate-300 focus:border-teal-600 rounded-xl px-3 py-3 text-center text-xl font-bold tracking-[0.35em]"
              />
              <button
                type="submit"
                disabled={authLoading || loginOtp.length < 6}
                className="w-full bg-teal-600 hover:bg-teal-700 disabled:bg-slate-400 text-white py-2.5 rounded-xl font-semibold text-sm"
              >
                {authLoading ? "Verifying..." : "Verify & Sign In"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginStep("credentials");
                  setLoginOtp("");
                  setAuthError("");
                  setLoginInfo("");
                }}
                className="w-full text-xs text-slate-600 hover:underline py-1"
              >
                Back to Login
              </button>
            </>
          )}
        </form>
      </div>
    );
  }

  const lowStockItems = products.filter((p) => Number(p.stock) <= lowStockThreshold);

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "products", label: "Products" },
    { id: "inventory", label: `Inventory (${lowStockItems.length} Low)` },
    { id: "categories", label: "Categories" },
    { id: "brands", label: "Brands" },
    { id: "orders", label: `Orders (${orders.length})` },
    { id: "graphs", label: "Graphs" },
    { id: "admins", label: "Admins" },
    { id: "settings", label: "Settings" },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold">{shopForm.shop_name} Admin</h1>
          {msg && <p className="text-xs font-semibold text-emerald-700 mt-1">{msg}</p>}
        </div>
        <button
          onClick={handleLogout}
          className="text-xs border border-slate-300 hover:bg-slate-100 px-3 py-1.5 rounded-lg"
        >
          Logout
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap px-4 py-2 rounded-xl text-xs font-semibold transition ${
              tab === t.id ? "bg-teal-600 text-white" : "bg-slate-100 hover:bg-slate-200 text-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === "overview" && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">Total Products</div>
            <div className="text-2xl font-bold mt-1">{summary?.total_products ?? products.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">Total Orders</div>
            <div className="text-2xl font-bold mt-1">{summary?.total_orders ?? orders.length}</div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <div className="text-xs text-amber-700">Low / Out of Stock</div>
            <div className="text-2xl font-bold text-amber-800 mt-1">{lowStockItems.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">Total Revenue</div>
            <div className="text-2xl font-bold mt-1">
              {currency}{" "}
              {orders
                .filter((o) => o.status !== "Cancelled")
                .reduce((s, o) => s + Number(o.total || 0), 0)
                .toLocaleString()}
            </div>
          </div>
        </div>
      )}

      {/* PRODUCTS */}
      {tab === "products" && (
        <div className="space-y-6">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h2 className="text-lg font-bold">{editingId ? "Edit Product" : "Add New Product"}</h2>
            <div className="flex gap-2">
              <button
                onClick={handlePrintInventory}
                className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 rounded-xl text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> Download Inventory PDF
              </button>
              <button
                onClick={handlePrintInventory}
                className="flex items-center gap-1.5 border border-slate-300 hover:bg-slate-100 px-3 py-2 rounded-xl text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>

          <form onSubmit={handleSaveProduct} className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              required
              placeholder="Product Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <select
              required
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
            >
              <option value="">Select Category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              required
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
            >
              <option value="">Select Brand</option>
              {brands.map((b) => (
                <option key={b.id || b.name} value={b.name}>{b.name}</option>
              ))}
            </select>

            <input
              placeholder="Model"
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <input
              required
              type="number"
              placeholder="Price"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="Discount Price (optional)"
              value={form.discount_price}
              onChange={(e) => setForm({ ...form, discount_price: e.target.value })}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <input
              required
              type="number"
              placeholder="Stock Qty"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <input
              placeholder="Short Description"
              value={form.short_desc}
              onChange={(e) => setForm({ ...form, short_desc: e.target.value })}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm md:col-span-2"
            />

            {/* Featured / Best Seller / New Arrival Checkboxes */}
            <div className="md:col-span-3 flex flex-wrap gap-5 text-xs font-semibold text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.featured)}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                />
                Featured
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.best_seller)}
                  onChange={(e) => setForm({ ...form, best_seller: e.target.checked })}
                />
                Best Seller
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.new_arrival)}
                  onChange={(e) => setForm({ ...form, new_arrival: e.target.checked })}
                />
                New Arrival
              </label>
            </div>

            {/* Multiple Image Upload */}
            <div className="md:col-span-3 border border-dashed border-slate-300 rounded-xl p-4 space-y-3 bg-slate-50">
              <div className="flex flex-wrap items-center gap-3">
                <label className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer">
                  {uploadingImgs ? "Uploading..." : "+ Upload Multiple Images"}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleMultipleImageUpload}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-1 min-w-[220px] gap-2">
                  <input
                    placeholder="Or paste Image URL..."
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-xs bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="border border-slate-300 bg-white hover:bg-slate-100 px-3 py-2 rounded-xl text-xs font-semibold"
                  >
                    Add URL
                  </button>
                </div>
              </div>

              {form.images?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {form.images.map((src, idx) => (
                    <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-300 bg-white">
                      <img src={src} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        className="absolute top-0.5 right-0.5 bg-red-600 text-white rounded-full p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="md:col-span-3 flex gap-2">
              <button className="bg-teal-600 hover:bg-teal-700 text-white px-6 py-2.5 rounded-xl text-sm font-semibold">
                {editingId ? "Update Product" : "Add Product"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                  className="border border-slate-300 px-4 py-2.5 rounded-xl text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((p) => (
              <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-3 flex gap-3 items-center">
                <div className="w-16 h-16 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                  {p.images?.[0] ? (
                    <img src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400">No Img</div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{p.name}</div>
                  <div className="text-xs text-slate-500">{p.brand} • {p.images?.length || 0} img(s)</div>
                  <div className="text-xs font-bold text-teal-700">
                    {currency} {Number(p.discount_price || p.price).toLocaleString()} • Stock: {p.stock}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <button onClick={() => startEditProduct(p)} className="text-xs bg-slate-100 px-2.5 py-1 rounded-lg">Edit</button>
                  <button onClick={() => handleDeleteProduct(p.id)} className="text-xs bg-red-50 text-red-600 px-2.5 py-1 rounded-lg">Del</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* INVENTORY */}
      {tab === "inventory" && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div className="text-sm text-slate-600">
              Low Stock Alert Threshold: <strong>≤ {lowStockThreshold}</strong> units ({lowStockItems.length} item(s) marked)
            </div>
            <div className="flex gap-2">
              <button
                onClick={handlePrintInventory}
                className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> Download PDF
              </button>
              <button
                onClick={handlePrintInventory}
                className="flex items-center gap-1.5 border border-slate-300 hover:bg-slate-100 px-4 py-2 rounded-xl text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Product</th>
                  <th className="p-3">Brand</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Price</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Stock</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const st = Number(p.stock || 0);
                  const isOut = st <= 0;
                  const isLow = st > 0 && st <= lowStockThreshold;
                  return (
                    <tr
                      key={p.id}
                      className={`border-t border-slate-100 ${
                        isOut ? "bg-red-50/70" : isLow ? "bg-amber-50/70" : ""
                      }`}
                    >
                      <td className="p-3 font-medium">{p.name}</td>
                      <td className="p-3 text-xs text-slate-600">{p.brand || "-"}</td>
                      <td className="p-3 text-xs text-slate-600">{categoryMap[p.category_id] || "-"}</td>
                      <td className="p-3 text-xs font-semibold">
                        {currency} {Number(p.discount_price || p.price).toLocaleString()}
                      </td>
                      <td className="p-3">
                        {isOut ? (
                          <span className="inline-flex items-center gap-1 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                            <AlertTriangle className="w-3 h-3" /> OUT OF STOCK
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                            <AlertTriangle className="w-3 h-3" /> LOW STOCK
                          </span>
                        ) : (
                          <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            OK
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button onClick={() => handleStockChange(p, -1)} className="w-7 h-7 bg-white border border-slate-300 rounded-lg">-</button>
                          <span className={`font-bold w-8 text-center ${isOut ? "text-red-700" : isLow ? "text-amber-700" : ""}`}>
                            {st}
                          </span>
                          <button onClick={() => handleStockChange(p, 1)} className="w-7 h-7 bg-white border border-slate-300 rounded-lg">+</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CATEGORIES */}
      {tab === "categories" && (
        <div className="space-y-4">
          <form onSubmit={handleAddCategory} className="flex gap-2 max-w-md">
            <input
              required
              placeholder="New category name"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <button className="bg-teal-600 text-white px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
          </form>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {categories.map((c) => (
              <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-3 flex justify-between items-center">
                <span className="font-medium text-sm">{c.name}</span>
                <button onClick={() => handleDeleteCategory(c.id)} className="text-red-600 text-xs">Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BRANDS */}
      {tab === "brands" && (
        <div className="space-y-5">
          <form onSubmit={handleAddBrand} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 max-w-xl">
            <h2 className="font-bold text-sm">Add New Brand</h2>
            <input
              required
              placeholder="Brand / Company Name"
              value={newBrandName}
              onChange={(e) => setNewBrandName(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              placeholder="Brand description (ye bahir wale /brands page par bhi show hoga)"
              value={newBrandDesc}
              onChange={(e) => setNewBrandDesc(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <button className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-sm font-semibold">
              <Plus className="w-4 h-4" /> Add Brand
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {brands.map((b) => (
              <div key={b.id || b.name} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-2">
                <div>
                  <div className="font-bold text-base text-slate-900">{b.name}</div>
                  <p className="text-xs text-slate-600 mt-1">
                    {b.description || "No description added."}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteBrand(b.id)}
                  className="self-start inline-flex items-center gap-1 text-xs text-red-600 hover:underline mt-2"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ORDERS */}
      {tab === "orders" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
            >
              <option value="all">All Cities</option>
              {cityOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="New">New</option>
              <option value="Pending">Pending</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>

            <span className="text-xs text-slate-500">Showing {filteredOrders.length} order(s)</span>
          </div>

          <div className="space-y-3">
            {filteredOrders.map((o) => (
              <div key={o.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <div className="font-bold text-sm">{o.customer_name} • {o.phone}</div>
                    <div className="text-xs text-slate-600">{o.address}</div>
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      <span className="bg-slate-100 text-slate-700 text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                        City: {getOrderCity(o)}
                      </span>
                      <span className="bg-blue-50 text-blue-700 text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                        Payment: {o.payment_method || "Cash on Delivery (COD)"}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-teal-700">
                      {currency} {Number(o.total || 0).toLocaleString()}
                    </span>
                    <select
                      value={o.status}
                      onChange={(e) => handleStatusChange(o.order_id || o.id, e.target.value)}
                      className="border border-slate-300 rounded-lg px-2 py-1 text-xs"
                    >
                      <option value="New">New</option>
                      <option value="Pending">Pending</option>
                      <option value="Completed">Completed</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                    <button
                      onClick={() => handlePrintOrder(o)}
                      className="inline-flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print Slip
                    </button>
                  </div>
                </div>
                <div className="text-xs text-slate-500 border-t border-slate-100 pt-2">
                  Items: {(o.items || []).map((i) => `${i.name || productMap[i.product_id]?.name || "Item"} x${i.qty}`).join(", ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* GRAPHS */}
      {tab === "graphs" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <h3 className="font-bold text-sm mb-3">Monthly Sales ({currency})</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="sales" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <h3 className="font-bold text-sm mb-3">City-wise Sales ({currency})</h3>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={cityChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={95} label>
                  {cityChartData.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <h3 className="font-bold text-sm mb-3">Category-wise Sales ({currency})</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={categoryChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="sales" fill="#0284c7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <h3 className="font-bold text-sm mb-3">Company / Brand-wise Sales ({currency})</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={brandChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="sales" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ADMINS */}
      {tab === "admins" && (
        <div className="space-y-4 max-w-xl">
          <form onSubmit={handleAddAdmin} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h2 className="font-bold text-sm">Add New Admin</h2>
            <input
              required
              type="email"
              placeholder="Admin Email"
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <input
              required
              type="password"
              placeholder="Password"
              value={newAdminPassword}
              onChange={(e) => setNewAdminPassword(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <button className="bg-teal-600 text-white px-4 py-2 rounded-xl text-sm font-semibold">Add Admin</button>
          </form>
          <div className="space-y-2">
            {admins.map((a) => (
              <div key={a.id} className="bg-white border border-slate-200 rounded-xl p-3 flex justify-between items-center text-sm">
                <span>{a.email}</span>
                <button onClick={() => handleDeleteAdmin(a.id)} className="text-red-600 text-xs">Remove</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SETTINGS */}
      {tab === "settings" && (
        <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
          <div>
            <label className="block text-xs font-semibold mb-1">Shop Name</label>
            <input
              value={shopForm.shop_name}
              onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Currency</label>
            <input
              value={shopForm.currency}
              onChange={(e) => setShopForm({ ...shopForm, currency: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone Number</label>
            <input
              value={shopForm.phone}
              onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">WhatsApp Number (92...)</label>
            <input
              value={shopForm.whatsapp}
              onChange={(e) => setShopForm({ ...shopForm, whatsapp: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Verification / Contact Email</label>
            <input
              type="email"
              value={shopForm.email}
              onChange={(e) => setShopForm({ ...shopForm, email: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Low Stock Threshold</label>
            <input
              type="number"
              value={shopForm.low_stock_threshold}
              onChange={(e) => setShopForm({ ...shopForm, low_stock_threshold: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Delivery Fee</label>
            <input
              type="number"
              value={shopForm.delivery_fee}
              onChange={(e) => setShopForm({ ...shopForm, delivery_fee: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Free Delivery Minimum</label>
            <input
              type="number"
              value={shopForm.free_delivery_min}
              onChange={(e) => setShopForm({ ...shopForm, free_delivery_min: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Shop Address</label>
            <input
              value={shopForm.address}
              onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          {/* --- Website Theme (Global Colors & Font) --- */}
          <div className="md:col-span-2 pt-4 mt-2 border-t border-slate-200">
            <h3 className="text-base font-bold text-slate-900">Website Theme (Colors & Font)</h3>
            <p className="text-xs text-slate-500">
              Yahan change karne se poori website ka color aur font automatically badal jayega.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="color"
              value={shopForm.primary_color || "#0a0a0a"}
              onChange={(e) => setShopForm({ ...shopForm, primary_color: e.target.value })}
              className="w-10 h-10 rounded cursor-pointer border border-slate-300"
            />
            <div className="text-xs">
              <div className="font-semibold">Primary Color</div>
              <div className="text-slate-500">{shopForm.primary_color || "#0a0a0a"}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="color"
              value={shopForm.accent_color || "#dc2626"}
              onChange={(e) => setShopForm({ ...shopForm, accent_color: e.target.value })}
              className="w-10 h-10 rounded cursor-pointer border border-slate-300"
            />
            <div className="text-xs">
              <div className="font-semibold">Accent / Sale Color</div>
              <div className="text-slate-500">{shopForm.accent_color || "#dc2626"}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="color"
              value={shopForm.bg_color || "#ffffff"}
              onChange={(e) => setShopForm({ ...shopForm, bg_color: e.target.value })}
              className="w-10 h-10 rounded cursor-pointer border border-slate-300"
            />
            <div className="text-xs">
              <div className="font-semibold">Background Color</div>
              <div className="text-slate-500">{shopForm.bg_color || "#ffffff"}</div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Website Font</label>
            <select
              value={shopForm.font_family || "Inter, system-ui, sans-serif"}
              onChange={(e) => setShopForm({ ...shopForm, font_family: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
            >
              <option value="Inter, system-ui, sans-serif">Inter (Modern Clean)</option>
              <option value="Poppins, system-ui, sans-serif">Poppins (Bold Retail)</option>
              <option value="Roboto, system-ui, sans-serif">Roboto (Classic)</option>
              <option value="Montserrat, system-ui, sans-serif">Montserrat (Sharp)</option>
              <option value="Georgia, serif">Georgia (Elegant Serif)</option>
            </select>
          </div>

          {/* --- Home Page Banners (Recommended: 1600x800 px) --- */}
          <div className="md:col-span-2 pt-4 mt-2 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Home Page Banners</h3>
              <p className="text-xs text-slate-500">
                Recommended size: <strong>1600 × 800 px</strong> (Desktop & Mobile) ya <strong>1920 × 700 px</strong> (Wide).
              </p>
            </div>

            <label className="inline-block bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer">
              + Upload Banner Image
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const dataUrl = await compressImageToDataUrl(file, 1400, 0.8);
                    setShopForm((prev) => ({
                      ...prev,
                      banners: [
                        ...(prev.banners || []),
                        { image: dataUrl, title: "", link: "/products" },
                      ],
                    }));
                    notify("Banner added — click Save Settings!");
                  } catch {
                    notify("Banner upload failed");
                  }
                  e.target.value = "";
                }}
              />
            </label>

            {(shopForm.banners || []).length > 0 && (
              <div className="space-y-2">
                {shopForm.banners.map((b, idx) => (
                  <div key={idx} className="flex flex-wrap items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                    <img src={b.image} alt="" className="w-24 h-12 object-cover rounded-lg border" />
                    <input
                      value={b.title || ""}
                      placeholder="Banner title (optional)"
                      onChange={(e) => {
                        const copy = [...shopForm.banners];
                        copy[idx] = { ...copy[idx], title: e.target.value };
                        setShopForm({ ...shopForm, banners: copy });
                      }}
                      className="flex-1 min-w-[140px] border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                    />
                    <input
                      value={b.link || "/products"}
                      placeholder="/products"
                      onChange={(e) => {
                        const copy = [...shopForm.banners];
                        copy[idx] = { ...copy[idx], link: e.target.value };
                        setShopForm({ ...shopForm, banners: copy });
                      }}
                      className="w-28 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShopForm({
                          ...shopForm,
                          banners: shopForm.banners.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-xs text-red-600 font-semibold hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* --- Admin-Editable Home Page Content --- */}
          <div className="md:col-span-2 pt-4 mt-2 border-t border-slate-200">
            <h3 className="text-base font-bold text-slate-900">Home Page Editor</h3>
            <p className="text-xs text-slate-500">
              Yahan se Home Page ka banner, heading, text aur hero image kabhi bhi change karein.
            </p>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Top Announcement Strip</label>
            <input
              value={shopForm.announcement_text || ""}
              onChange={(e) => setShopForm({ ...shopForm, announcement_text: e.target.value })}
              placeholder="e.g. Free delivery across Pakistan on orders above PKR 15,000"
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Hero Badge Text</label>
            <input
              value={shopForm.hero_badge || ""}
              onChange={(e) => setShopForm({ ...shopForm, hero_badge: e.target.value })}
              placeholder="Trusted Medical & Surgical Supplier"
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Hero Button Text</label>
            <input
              value={shopForm.hero_cta_text || ""}
              onChange={(e) => setShopForm({ ...shopForm, hero_cta_text: e.target.value })}
              placeholder="Shop Products"
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Hero Main Title</label>
            <input
              value={shopForm.hero_title || ""}
              onChange={(e) => setShopForm({ ...shopForm, hero_title: e.target.value })}
              placeholder="Precision Surgical & Medical Supplies"
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Hero Subtitle</label>
            <textarea
              rows={2}
              value={shopForm.hero_subtitle || ""}
              onChange={(e) => setShopForm({ ...shopForm, hero_subtitle: e.target.value })}
              placeholder="Genuine diagnostic devices, surgical instruments..."
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-2 space-y-2">
            <label className="block text-xs font-semibold">Hero Image (Upload ya URL Paste Karein)</label>
            <div className="flex flex-wrap gap-2 items-center">
              <label className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer">
                Upload Hero Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await compressImageToDataUrl(file, 1000, 0.8);
                      setShopForm((prev) => ({ ...prev, hero_image: dataUrl }));
                      notify("Hero image loaded — click Save Settings!");
                    } catch {
                      notify("Image upload failed");
                    }
                    e.target.value = "";
                  }}
                />
              </label>
              <input
                value={shopForm.hero_image || ""}
                onChange={(e) => setShopForm({ ...shopForm, hero_image: e.target.value })}
                placeholder="Or paste Hero image URL..."
                className="flex-1 min-w-[200px] border border-slate-300 rounded-xl px-3 py-2 text-xs"
              />
            </div>
            {shopForm.hero_image && (
              <div className="flex items-center gap-3 pt-1">
                <img
                  src={shopForm.hero_image}
                  alt="Hero Preview"
                  className="w-28 h-20 object-cover rounded-xl border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setShopForm({ ...shopForm, hero_image: "" })}
                  className="text-xs text-red-600 hover:underline"
                >
                  Remove Image
                </button>
              </div>
            )}
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Bottom Bulk Inquiry Title</label>
            <input
              value={shopForm.bulk_title || ""}
              onChange={(e) => setShopForm({ ...shopForm, bulk_title: e.target.value })}
              placeholder="Need Bulk Supply for Your Clinic or Hospital?"
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Bottom Bulk Inquiry Subtitle</label>
            <textarea
              rows={2}
              value={shopForm.bulk_subtitle || ""}
              onChange={(e) => setShopForm({ ...shopForm, bulk_subtitle: e.target.value })}
              placeholder="Get special wholesale rates, verified brands..."
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <button
              disabled={savingSettings}
              className="bg-teal-600 hover:bg-teal-700 text-white px-6 py-2.5 rounded-xl text-sm font-semibold"
            >
              {savingSettings ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}