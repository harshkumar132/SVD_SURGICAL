import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

const SAVED_KEY = "svd_checkout_info";

export default function CartCheckoutPage() {
  const { cart, removeFromCart, clearCart, settings } = useStore();
  const [form, setForm] = useState({
    email: "",
    newsletter: true,
    country: "Pakistan",
    first_name: "",
    last_name: "",
    address: "",
    city: "",
    postal_code: "",
    phone: "",
    save_info: false,
    shipping_method: "flat", // flat | free
    payment_method: "Cash on Delivery (COD)",
    billing_same: true,
    billing_address: "",
    billing_city: "",
    verify_via: "whatsapp", // whatsapp | email
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(null);

  // Load saved customer info if checked previously
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_KEY) || "null");
      if (saved) setForm((f) => ({ ...f, ...saved, save_info: true }));
    } catch {}
  }, []);

  const subtotal = cart.reduce(
    (s, i) => s + (i.product.discount_price || i.product.price) * i.qty,
    0
  );
  const freeEligible =
    subtotal >= Number(settings.free_delivery_min || 15000) ||
    form.shipping_method === "free";
  const deliveryFee =
    subtotal === 0 ? 0 : freeEligible ? 0 : Number(settings.delivery_fee ?? 200);
  const total = subtotal + deliveryFee;

  async function submitOrder(e) {
    e.preventDefault();
    if (!cart.length) return;
    setSubmitting(true);
    setError("");
    try {
      if (form.save_info) {
        try {
          localStorage.setItem(
            SAVED_KEY,
            JSON.stringify({
              email: form.email,
              first_name: form.first_name,
              last_name: form.last_name,
              address: form.address,
              city: form.city,
              postal_code: form.postal_code,
              phone: form.phone,
            })
          );
        } catch {}
      }

      const fullName = `${form.first_name} ${form.last_name}`.trim();
      const notes = [
        form.postal_code ? `Postal: ${form.postal_code}` : "",
        `Verify via: ${form.verify_via.toUpperCase()}`,
        form.email ? `Email: ${form.email}` : "",
        !form.billing_same
          ? `Billing: ${form.billing_address}, ${form.billing_city}`
          : "",
      ]
        .filter(Boolean)
        .join(" | ");

      const res = await apiRequest("/orders", {
        method: "POST",
        body: {
          customer_name: fullName,
          phone: form.phone.trim(),
          address: `${form.address.trim()}, ${form.city.trim()}`,
          city: form.city.trim(),
          email: form.email.trim(),
          verify_via: form.verify_via,
          payment_method: form.payment_method,
          notes,
          source: form.verify_via === "whatsapp" ? "WhatsApp" : "Checkout",
          items: cart.map((i) => ({ product_id: i.product.id, qty: i.qty })),
        },
      });
      setConfirmation({ ...res, verify_via: form.verify_via, email: form.email });
      clearCart();
    } catch (err) {
      setError(err.message || "Could not place order.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    const mailSubject = encodeURIComponent(`Order Confirmation - ${confirmation.order_id}`);
    const mailBody = encodeURIComponent(
      `Hello ${settings.shop_name},\n\nI want to verify my order ${confirmation.order_id}.\nTotal: ${settings.currency} ${Number(confirmation.total || 0).toLocaleString()}\nCustomer: ${confirmation.customer_name}\nPhone: ${confirmation.phone}`
    );
   const mailtoUrl = `mailto:${settings.email || "harshrohra573@gmail.com"}?subject=${mailSubject}&body=${mailBody}`;

    return (
      <div className="max-w-xl mx-auto px-4 py-14 text-center space-y-5">
        <div className="bg-white border border-emerald-200 rounded-3xl p-8 shadow-sm space-y-4">
          <div className="text-4xl">✅</div>
          <h1 className="text-2xl font-bold text-slate-900">
            Order Placed: {confirmation.order_id}
          </h1>
          <p className="text-sm text-slate-600">
            Total Bill:{" "}
            <strong className="text-teal-700">
              {settings.currency} {Number(confirmation.total || 0).toLocaleString()}
            </strong>
          </p>
          <p className="text-xs text-slate-500">
            Apne order ki verification ke liye neeche button par click karein:
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            {confirmation.whatsapp_url && (
              <a
                href={confirmation.whatsapp_url}
                target="_blank"
                rel="noreferrer"
                className="bg-green-600 hover:bg-green-700 text-white font-semibold px-6 py-3 rounded-xl text-sm"
              >
                Verify on WhatsApp
              </a>
            )}
            <a
              href={mailtoUrl}
              className="bg-sky-600 hover:bg-sky-700 text-white font-semibold px-6 py-3 rounded-xl text-sm"
            >
              Verify via Email
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-5 gap-8">
      {/* LEFT: Checkout Form */}
      <form onSubmit={submitOrder} className="lg:col-span-3 space-y-6">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-xl">
            {error}
          </div>
        )}

        {/* Contact */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Contact</h2>
          <input
            type="email"
            required
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
          />
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={form.newsletter}
              onChange={(e) => setForm({ ...form, newsletter: e.target.checked })}
              className="accent-sky-600"
            />
            Email me with news and offers
          </label>
        </section>

        {/* Delivery */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Delivery</h2>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Country/Region</label>
            <select
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="Pakistan">Pakistan</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              placeholder="First name"
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
            />
            <input
              required
              placeholder="Last name"
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
            />
          </div>
          <input
            required
            placeholder="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              placeholder="City (e.g. Sukkur, Karachi)"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
            />
            <input
              placeholder="Postal code"
              value={form.postal_code}
              onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
            />
          </div>
          <input
            required
            type="tel"
            placeholder="Phone / WhatsApp Number (e.g. 03001234567)"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white"
          />
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={form.save_info}
              onChange={(e) => setForm({ ...form, save_info: e.target.checked })}
              className="accent-sky-600"
            />
            Save this information for next time
          </label>
        </section>

        {/* Shipping Method */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-bold text-slate-900">Shipping method</h2>
          <label
            className={`flex items-center justify-between border rounded-xl p-3.5 cursor-pointer text-sm ${
              form.shipping_method === "flat" ? "border-sky-600 bg-sky-50/40" : "border-slate-300 bg-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <input
                type="radio"
                name="shipping"
                checked={form.shipping_method === "flat"}
                onChange={() => setForm({ ...form, shipping_method: "flat" })}
              />
              <span className="font-medium">FLAT Shipping</span>
            </span>
            <span className="font-bold">
              {settings.currency} {Number(settings.delivery_fee ?? 200).toLocaleString()}
            </span>
          </label>
          <label
            className={`flex items-center justify-between border rounded-xl p-3.5 cursor-pointer text-sm ${
              form.shipping_method === "free" ? "border-sky-600 bg-sky-50/40" : "border-slate-300 bg-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <input
                type="radio"
                name="shipping"
                checked={form.shipping_method === "free"}
                onChange={() => setForm({ ...form, shipping_method: "free" })}
              />
              <span className="font-medium">
                FREE DELIVERY (Card / Advance Payment or over {settings.currency}{" "}
                {Number(settings.free_delivery_min || 15000).toLocaleString()})
              </span>
            </span>
            <span className="font-bold text-emerald-600">FREE</span>
          </label>
        </section>

        {/* Payment */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-bold text-slate-900">Payment</h2>
          <p className="text-xs text-slate-500">All orders are verified securely before dispatch.</p>
          <div className="border border-sky-600 rounded-xl overflow-hidden bg-white">
            <div className="px-4 py-3 text-sm font-semibold bg-sky-50/40 border-b border-slate-200">
              {form.payment_method}
            </div>
            <div className="p-3 flex flex-wrap gap-3 text-xs">
              {["Cash on Delivery (COD)", "Bank Transfer", "EasyPaisa / JazzCash"].map((m) => (
                <label key={m} className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="payment"
                    checked={form.payment_method === m}
                    onChange={() => setForm({ ...form, payment_method: m })}
                  />
                  {m}
                </label>
              ))}
            </div>
          </div>
        </section>

        {/* Order Verification Option */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-bold text-slate-900">Order Verification Method</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <label
              className={`flex items-center gap-2.5 border rounded-xl p-3.5 cursor-pointer ${
                form.verify_via === "whatsapp" ? "border-green-600 bg-green-50/50" : "border-slate-300 bg-white"
              }`}
            >
              <input
                type="radio"
                name="verify_via"
                checked={form.verify_via === "whatsapp"}
                onChange={() => setForm({ ...form, verify_via: "whatsapp" })}
              />
              <span>WhatsApp Verification</span>
            </label>
            <label
              className={`flex items-center gap-2.5 border rounded-xl p-3.5 cursor-pointer ${
                form.verify_via === "email" ? "border-sky-600 bg-sky-50/50" : "border-slate-300 bg-white"
              }`}
            >
              <input
                type="radio"
                name="verify_via"
                checked={form.verify_via === "email"}
                onChange={() => setForm({ ...form, verify_via: "email" })}
              />
              <span>Email Verification</span>
            </label>
          </div>
        </section>

        {/* Billing Address */}
        <section className="space-y-2.5">
          <h2 className="text-lg font-bold text-slate-900">Billing address</h2>
          <div className="border border-slate-300 rounded-xl overflow-hidden bg-white divide-y">
            <label className="flex items-center gap-2.5 px-4 py-3 text-sm cursor-pointer">
              <input
                type="radio"
                name="billing"
                checked={form.billing_same}
                onChange={() => setForm({ ...form, billing_same: true })}
              />
              Same as shipping address
            </label>
            <label className="flex items-center gap-2.5 px-4 py-3 text-sm cursor-pointer">
              <input
                type="radio"
                name="billing"
                checked={!form.billing_same}
                onChange={() => setForm({ ...form, billing_same: false })}
              />
              Use a different billing address
            </label>
            {!form.billing_same && (
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50">
                <input
                  required
                  placeholder="Billing Address"
                  value={form.billing_address}
                  onChange={(e) => setForm({ ...form, billing_address: e.target.value })}
                  className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
                />
                <input
                  required
                  placeholder="Billing City"
                  value={form.billing_city}
                  onChange={(e) => setForm({ ...form, billing_city: e.target.value })}
                  className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
                />
              </div>
            )}
          </div>
        </section>

        <button
          disabled={!cart.length || submitting}
          className="w-full bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white font-bold py-3.5 rounded-xl text-sm transition"
        >
          {submitting ? "Placing order..." : "Complete order"}
        </button>
      </form>

      {/* RIGHT: Order Summary */}
      <aside className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 h-fit space-y-4">
        <h2 className="font-bold text-lg text-slate-900">Your Order ({cart.length})</h2>
        {cart.length === 0 ? (
          <p className="text-sm text-slate-500">Your cart is empty.</p>
        ) : (
          <div className="space-y-3">
            {cart.map((i) => (
              <div key={i.product.id} className="flex items-center gap-3 border-b border-slate-100 pb-3">
                {i.product.images?.[0] ? (
                  <img src={i.product.images[0]} alt="" className="w-14 h-14 object-cover rounded-lg border" />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-slate-100" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{i.product.name}</div>
                  <div className="text-xs text-slate-500">Qty: {i.qty}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-sm">
                    {settings.currency}{" "}
                    {((i.product.discount_price || i.product.price) * i.qty).toLocaleString()}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(i.product.id)}
                    className="text-[11px] text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            <div className="space-y-1.5 text-sm pt-2">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>
                  {settings.currency} {subtotal.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span>
                  {deliveryFee === 0 ? "FREE" : `${settings.currency} ${deliveryFee.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between font-extrabold text-base text-slate-900 border-t pt-2">
                <span>Total</span>
                <span>
                  {settings.currency} {total.toLocaleString()}
                </span>
              </div>
            </div>
          $env:MONGODB_URI="mongodb+srv://svd_surgical:Gc6aF5TR8YxhJYV@cluster0.tbfgqvc.mongodb.net/?retryWrites=true&w=majority"</div>
        )}
      </aside>
    </div>
  );
}