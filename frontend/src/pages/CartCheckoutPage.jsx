import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Lock, ShoppingBag, Trash2 } from "lucide-react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

const STORAGE_KEY = "svd_saved_checkout_info";

// Safely read product whether cart stores { product, qty } or flat item
function getProd(item) {
  return item?.product || item || {};
}

export default function CartCheckoutPage() {
  const { cart, removeFromCart, clearCart, settings } = useStore();
  const currency = settings?.currency || "PKR";
  const flatFee = Number(settings?.delivery_fee ?? 200);
  const freeMin = Number(settings?.free_delivery_min ?? 15000);

  const [email, setEmail] = useState("");
  const [newsletter, setNewsletter] = useState(true);
  const [country, setCountry] = useState("Pakistan");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [phone, setPhone] = useState("");
  const [saveInfo, setSaveInfo] = useState(false);

  const [shippingChoice, setShippingChoice] = useState("flat");
  const [paymentMethod, setPaymentMethod] = useState("Cash on Delivery (COD)");
  const [billingMode, setBillingMode] = useState("same");
  const [billingAddress, setBillingAddress] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [placedOrder, setPlacedOrder] = useState(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved) {
        setEmail(saved.email || "");
        setFirstName(saved.firstName || "");
        setLastName(saved.lastName || "");
        setAddress(saved.address || "");
        setCity(saved.city || "");
        setPostalCode(saved.postalCode || "");
        setPhone(saved.phone || "");
        setSaveInfo(true);
      }
    } catch {
      // ignore corrupted storage
    }
  }, []);

  const subtotal = cart.reduce((sum, item) => {
    const p = getProd(item);
    const price =
      p.discount_price && Number(p.discount_price) < Number(p.price)
        ? Number(p.discount_price)
        : Number(p.price || 0);
    return sum + price * Number(item.qty || 1);
  }, 0);

  const qualifiesFree = subtotal >= freeMin;
  const shippingFee = qualifiesFree || shippingChoice === "free" ? 0 : flatFee;
  const total = subtotal + shippingFee;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!cart.length) return;
    setError("");
    setSubmitting(true);

    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    const fullAddress = `${address.trim()}, ${city.trim()}${
      postalCode.trim() ? ` ${postalCode.trim()}` : ""
    }, ${country}`;

    if (saveInfo) {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ email, firstName, lastName, address, city, postalCode, phone })
      );
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }

    try {
      const orderNotes = [
        notes.trim(),
        billingMode === "different" && billingAddress.trim()
          ? `Billing Address: ${billingAddress.trim()}`
          : "",
        newsletter ? "Subscribed to offers" : "",
      ]
        .filter(Boolean)
        .join(" | ");

      const res = await apiRequest("/orders", {
        method: "POST",
        body: {
          customer_name: fullName || "Customer",
          email: email.trim(),
          phone: phone.trim(),
          address: fullAddress,
          city: city.trim(),
          payment_method: paymentMethod,
          notes: orderNotes,
          source: "Checkout",
          items: cart.map((it) => {
            const p = getProd(it);
            return {
              product_id: p.id,
              qty: Number(it.qty || 1),
            };
          }),
        },
      });

      setPlacedOrder(res);
      clearCart();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message || "Could not place order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // Order Confirmation Screen (NO WhatsApp button)
  if (placedOrder) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <h1 className="text-2xl font-bold text-slate-900">Order Confirmed!</h1>
          <p className="text-sm text-slate-600">
            Thank you, <strong>{placedOrder.customer_name}</strong>. Your order{" "}
            <strong className="text-teal-700">{placedOrder.order_id}</strong> has been received.
          </p>

          {placedOrder.email && (
            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
              {placedOrder.email_sent
                ? `A confirmation email has been sent to ${placedOrder.email}.`
                : `Order saved! Our team will contact you at ${placedOrder.phone} or ${placedOrder.email} to confirm dispatch.`}
            </p>
          )}

          <div className="text-left bg-slate-50 rounded-xl p-4 text-xs space-y-1.5 border border-slate-200">
            <div className="flex justify-between">
              <span className="text-slate-500">Order ID</span>
              <span className="font-bold">{placedOrder.order_id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Payment Method</span>
              <span className="font-semibold">{placedOrder.payment_method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">City</span>
              <span className="font-semibold">{placedOrder.city || city || "-"}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-slate-200 text-sm">
              <span className="font-bold">Total</span>
              <span className="font-bold text-teal-700">
                {currency} {Number(placedOrder.total || 0).toLocaleString()}
              </span>
            </div>
          </div>

          <Link
            to="/products"
            className="inline-block w-full bg-teal-600 hover:bg-teal-700 text-white font-semibold py-3 rounded-xl text-sm transition"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  // Empty Cart Screen
  if (!cart.length) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 mx-auto text-slate-300" />
        <h1 className="text-2xl font-bold text-slate-900">Your Cart is Empty</h1>
        <p className="text-sm text-slate-500">Add surgical or medical products to place an order.</p>
        <Link
          to="/products"
          className="inline-block bg-teal-600 hover:bg-teal-700 text-white font-semibold px-6 py-3 rounded-xl text-sm"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Checkout Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-7">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl">
              {error}
            </div>
          )}

          {/* Contact */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Contact</h2>
            <input
              type="email"
              required
              placeholder="Email address (for order confirmation)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newsletter}
                onChange={(e) => setNewsletter(e.target.checked)}
                className="rounded accent-blue-600"
              />
              Email me with news and offers
            </label>
          </section>

          {/* Delivery */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Delivery</h2>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-blue-600"
            >
              <option value="Pakistan">Pakistan</option>
            </select>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="First name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
              />
              <input
                required
                placeholder="Last name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
              />
            </div>

            <input
              required
              placeholder="Address (Street, House / Clinic / Hospital)"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
              />
              <input
                placeholder="Postal code (optional)"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
              />
            </div>

            <input
              required
              type="tel"
              placeholder="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600"
            />

            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={saveInfo}
                onChange={(e) => setSaveInfo(e.target.checked)}
                className="rounded accent-blue-600"
              />
              Save this information for next time
            </label>
          </section>

          {/* Shipping Method */}
          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-900">Shipping method</h2>
            <div className="border border-slate-300 rounded-lg overflow-hidden divide-y divide-slate-200">
              <label className={`flex items-center justify-between p-3.5 text-sm cursor-pointer ${shippingChoice === "flat" && !qualifiesFree ? "bg-blue-50/70" : ""}`}>
                <span className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="shipping"
                    checked={shippingChoice === "flat" && !qualifiesFree}
                    onChange={() => setShippingChoice("flat")}
                    className="accent-blue-600"
                  />
                  <span>Standard Delivery ({settings?.delivery_time || "2-4 working days"})</span>
                </span>
                <span className="font-semibold">
                  {qualifiesFree ? "FREE" : `${currency} ${flatFee.toLocaleString()}`}
                </span>
              </label>

              {qualifiesFree && (
                <label className="flex items-center justify-between p-3.5 text-sm bg-emerald-50/70 cursor-pointer">
                  <span className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="shipping"
                      checked={qualifiesFree}
                      onChange={() => setShippingChoice("free")}
                      className="accent-emerald-600"
                    />
                    <span>FREE DELIVERY (Orders over {currency} {freeMin.toLocaleString()})</span>
                  </span>
                  <span className="font-bold text-emerald-700">FREE</span>
                </label>
              )}
            </div>
          </section>

          {/* Payment */}
          <section className="space-y-2.5">
            <div>
              <h2 className="text-base font-bold text-slate-900">Payment</h2>
              <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                <Lock className="w-3 h-3" /> All transactions are secure and encrypted.
              </p>
            </div>

            <div className="border border-slate-300 rounded-lg overflow-hidden divide-y divide-slate-200">
              {[
                "Cash on Delivery (COD)",
                "Bank Transfer",
                "EasyPaisa / JazzCash",
              ].map((method) => (
                <label
                  key={method}
                  className={`flex items-center gap-2.5 p-3.5 text-sm cursor-pointer ${
                    paymentMethod === method ? "bg-blue-50/70 font-semibold" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    value={method}
                    checked={paymentMethod === method}
                    onChange={() => setPaymentMethod(method)}
                    className="accent-blue-600"
                  />
                  <span>{method}</span>
                </label>
              ))}
            </div>
          </section>

          {/* Billing Address */}
          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-900">Billing address</h2>
            <div className="border border-slate-300 rounded-lg overflow-hidden divide-y divide-slate-200">
              <label className={`flex items-center gap-2.5 p-3.5 text-sm cursor-pointer ${billingMode === "same" ? "bg-blue-50/70" : ""}`}>
                <input
                  type="radio"
                  name="billing"
                  checked={billingMode === "same"}
                  onChange={() => setBillingMode("same")}
                  className="accent-blue-600"
                />
                <span>Same as shipping address</span>
              </label>
              <label className={`flex items-center gap-2.5 p-3.5 text-sm cursor-pointer ${billingMode === "different" ? "bg-blue-50/70" : ""}`}>
                <input
                  type="radio"
                  name="billing"
                  checked={billingMode === "different"}
                  onChange={() => setBillingMode("different")}
                  className="accent-blue-600"
                />
                <span>Use a different billing address</span>
              </label>
            </div>
            {billingMode === "different" && (
              <input
                placeholder="Enter billing address"
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm"
              />
            )}
          </section>

          {/* Optional Note */}
          <section>
            <input
              placeholder="Order notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm"
            />
          </section>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-bold py-3.5 rounded-lg text-sm transition"
          >
            {submitting ? "Placing Order..." : `Complete order • ${currency} ${total.toLocaleString()}`}
          </button>
        </form>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Your Order ({cart.reduce((s, i) => s + Number(i.qty || 1), 0)})
          </h2>

          <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto pr-1">
            {cart.map((item, idx) => {
              const p = getProd(item);
              const price =
                p.discount_price && Number(p.discount_price) < Number(p.price)
                  ? Number(p.discount_price)
                  : Number(p.price || 0);
              return (
                <div key={p.id || idx} className="py-3 flex gap-3 items-center">
                  <div className="w-14 h-14 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                    {p.images?.[0] ? (
                      <img src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400">
                        No Img
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{p.name}</div>
                    <div className="text-xs text-slate-500">Qty: {item.qty}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-slate-900">
                      {currency} {(price * Number(item.qty || 1)).toLocaleString()}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(p.id)}
                      className="text-[11px] text-red-500 hover:underline inline-flex items-center gap-0.5 mt-0.5"
                    >
                      <Trash2 className="w-3 h-3" /> Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{currency} {subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Shipping</span>
              <span>{shippingFee === 0 ? "FREE" : `${currency} ${shippingFee.toLocaleString()}`}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
              <span>Total</span>
              <span>{currency} {total.toLocaleString()}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}