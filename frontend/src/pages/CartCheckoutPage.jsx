import { useState } from "react";
import { apiRequest } from "../api/client";
import { useStore } from "../context/StoreContext";

export default function CartCheckoutPage() {
  const { cart, removeFromCart, clearCart, settings } = useStore();
  const [form, setForm] = useState({ customer_name: "", phone: "", address: "", payment_method: "Cash on Delivery (COD)", notes: "" });
  const [confirmation, setConfirmation] = useState(null);

  const subtotal = cart.reduce((s, i) => s + (i.product.discount_price || i.product.price) * i.qty, 0);
  const fee = subtotal === 0 || subtotal >= settings.free_delivery_min ? 0 : settings.delivery_fee;

  async function submitOrder(e) {
    e.preventDefault();
    const res = await apiRequest("/orders", {
      method: "POST",
      body: { ...form, source: "Checkout", items: cart.map(i => ({ product_id: i.product.id, qty: i.qty })) },
    });
    setConfirmation(res);
    clearCart();
  }

  if (confirmation) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-emerald-700">Order Confirmed: {confirmation.order_id}</h1>
        <p>Total Bill: {settings.currency} {confirmation.total.toLocaleString()}</p>
        <a href={confirmation.whatsapp_url} target="_blank" rel="noreferrer" className="inline-block bg-green-600 text-white font-semibold px-6 py-3 rounded-xl">Send Order on WhatsApp</a>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 grid md:grid-cols-2 gap-8">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold">Shopping Cart</h1>
        {cart.map(i => (
          <div key={i.product.id} className="bg-white border border-slate-200 rounded-xl p-4 flex justify-between items-center">
            <div><div className="font-semibold text-sm">{i.product.name}</div><div className="text-xs text-slate-500">Qty: {i.qty}</div></div>
            <button onClick={() => removeFromCart(i.product.id)} className="text-xs text-red-600">Remove</button>
          </div>
        ))}
      </div>
      <form onSubmit={submitOrder} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
        <h2 className="font-bold text-lg">Checkout</h2>
        <input required placeholder="Full Name" value={form.customer_name} onChange={e => setForm({ ...form, customer_name: e.target.value })} className="w-full border rounded-xl px-3 py-2 text-sm" />
        <input required placeholder="Phone / WhatsApp" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="w-full border rounded-xl px-3 py-2 text-sm" />
        <textarea required placeholder="Delivery Address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className="w-full border rounded-xl px-3 py-2 text-sm" />
        <div className="font-bold text-sm">Total: {settings.currency} {(subtotal + fee).toLocaleString()}</div>
        <button disabled={!cart.length} className="w-full bg-teal-600 text-white font-semibold py-2.5 rounded-xl">Place Order</button>
      </form>
    </div>
  );
}
