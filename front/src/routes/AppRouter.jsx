import { Routes, Route, BrowserRouter } from "react-router-dom";
import Home from "../pages/Home.jsx";
import Catalog from "../pages/Catalog.jsx";
import PublicLayout from "../layouts/PublicLayout.jsx";
import Cart from "../pages/Cart.jsx";
import { Login } from "../pages/admin/Login.jsx";
import { ProtectedRoute } from "../components/ProtectedRoute.jsx";
import { AdminDashboard } from "../pages/admin/AdminDashboard.jsx";
import { ProductDetail } from "../pages/ProductDetail.jsx";
import { AdminOrders } from "../pages/admin/AdminOrders.jsx";
import AdminLayout from "../layouts/AdminLayout.jsx";
import { AdminCategories } from "../pages/admin/AdminCategories.jsx";
import { AdminSubcategories } from "../pages/admin/AdminSubcategories.jsx";
import { AdminHome } from "../pages/admin/AdminHome.jsx";
import { AdminPrices } from "../pages/admin/AdminPrices.jsx";
import { PaymentStatus } from "../pages/PaymentStatus.jsx";
import { ScrollToTop } from "../components/ScrollToTop.jsx";

const AppRouter = () => {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="productos" element={<Catalog />} />
          <Route path="carrito" element={<Cart />} />
          <Route path="productos/:id" element={<ProductDetail />} />
          <Route
            path="/pago/exitoso"
            element={<PaymentStatus type="success" />}
          />
          <Route
            path="/pago/fallido"
            element={<PaymentStatus type="failure" />}
          />
          <Route
            path="/pago/pendiente"
            element={<PaymentStatus type="pending" />}
          />
        </Route>
        <Route path="/login" element={<Login />} />

        <Route
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/admin" element={<AdminHome />} />
          <Route path="/admin/productos" element={<AdminDashboard />} />
          <Route path="/admin/precios" element={<AdminPrices />} />
          <Route path="/admin/categories" element={<AdminCategories />} />
          <Route path="/admin/orders" element={<AdminOrders />} />
          <Route path="/admin/subcategories" element={<AdminSubcategories />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default AppRouter;
