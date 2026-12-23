import { BrowserRouter, Route, Routes } from "react-router-dom";
import { StoreProvider } from "./context/StoreContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import HomePage from "./pages/HomePage";
import ProductsPage from "./pages/ProductsPage";
import CartCheckoutPage from "./pages/CartCheckoutPage";
import AdminDashboard from "./pages/AdminDashboard";
import StaticPage from "./pages/StaticPages";

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/cart" element={<CartCheckoutPage />} />
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/about" element={<StaticPage title="About Us" />} />
              <Route path="/contact" element={<StaticPage title="Contact Us" />} />
              <Route path="/brands" element={<StaticPage title="Our Brands" />} />
              <Route path="/faqs" element={<StaticPage title="FAQs" />} />
              <Route path="/privacy" element={<StaticPage title="Privacy Policy" />} />
              <Route path="/returns" element={<StaticPage title="Return & Refund Policy" />} />
              <Route path="/delivery" element={<StaticPage title="Delivery Policy" />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </StoreProvider>
  );
}
