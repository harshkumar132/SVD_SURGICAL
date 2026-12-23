# MedCore Surgical — Full-Stack E-Commerce & Inventory Management

A responsive Medical & Surgical Equipment Store built with **React.js + Tailwind CSS**, **Python + FastAPI**, **MongoDB**, and **WhatsApp Business ordering**.

## Project Structure

```text
surgical-shop-fullstack/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entry point & CORS
│   │   ├── config.py            # Environment settings
│   │   ├── database.py          # Async MongoDB (Motor) & indexes
│   │   ├── security.py          # JWT auth & password hashing
│   │   ├── schemas.py           # Pydantic v2 models
│   │   └── routers/
│   │       ├── auth.py          # Admin login
│   │       ├── catalog.py       # Categories, products & inventory
│   │       ├── orders.py        # Checkout, stock deduction, WhatsApp text
│   │       └── admin.py         # KPIs, customers, offers, reports, CSV, settings
│   ├── seed.py                  # Pre-seeds 6 categories, 12 products, offers, admin
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/client.js        # Backend API client
    │   ├── context/StoreContext.jsx
    │   ├── components/          # Navbar, Footer, ProductCard, WhatsAppButton
    │   ├── pages/               # Home, Products, ProductDetails, Cart, StaticPages, AdminDashboard
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── index.css
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── index.html
    └── .env.example
```

## Quick Start (Local Development)

### 1. Start MongoDB
Ensure MongoDB is running locally on `mongodb://localhost:27017` (or set a MongoDB Atlas URI in `backend/.env`).

### 2. Backend Setup (FastAPI)
```bash
cd backend
cp .env.example .env
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload --port 8000
```
- API Docs: `http://localhost:8000/docs`
- Default Admin Account (change immediately in production): `admin@medcoresurgical.com` / `admin123`

### 3. Frontend Setup (React + Vite + Tailwind)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
- Storefront: `http://localhost:5173`
- Admin Portal: `http://localhost:5173/admin`
