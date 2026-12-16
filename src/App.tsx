import { Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { HomePage } from "@/pages/HomePage";
import { LoginPage } from "@/pages/LoginPage";
import { SignupPage } from "@/pages/SignupPage";
import { AuthCallbackPage } from "@/pages/AuthCallbackPage";
import { BuyerHomePage } from "@/pages/buyer/BuyerHomePage";
import { BuyerCartPage } from "@/pages/buyer/BuyerCartPage";
import { FarmStorePage } from "@/pages/buyer/FarmStorePage";
import { BuyerOrdersPage } from "@/pages/buyer/BuyerOrdersPage";
import { BuyerOrderDetailPage } from "@/pages/buyer/BuyerOrderDetailPage";
import { FarmerOrdersPage } from "@/pages/farmer/FarmerOrdersPage";
import { FarmerInventoryPage } from "@/pages/farmer/FarmerInventoryPage";
import { FarmerProfilePage } from "@/pages/farmer/FarmerProfilePage";
import { FarmerWalletPage } from "@/pages/farmer/FarmerWalletPage";
import { RiderJobsPage } from "@/pages/rider/RiderJobsPage";
import { RiderActivePage } from "@/pages/rider/RiderActivePage";
import { RiderWalletPage } from "@/pages/rider/RiderWalletPage";
import { AdminMonitorPage } from "@/pages/admin/AdminMonitorPage";
import { AdminApprovalsPage } from "@/pages/admin/AdminApprovalsPage";
import { AdminDisputesPage } from "@/pages/admin/AdminDisputesPage";
import { AdminPayoutsPage } from "@/pages/admin/AdminPayoutsPage";
import { AdminPricingPage } from "@/pages/admin/AdminPricingPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />

      <Route element={<ProtectedRoute allowedRoles={["buyer", "admin"]} />}>
        <Route path="/buyer" element={<BuyerHomePage />} />
        <Route path="/buyer/cart" element={<BuyerCartPage />} />
        <Route path="/buyer/farms/:id" element={<FarmStorePage />} />
        <Route path="/buyer/orders" element={<BuyerOrdersPage />} />
        <Route path="/buyer/orders/:id" element={<BuyerOrderDetailPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={["farmer", "admin"]} />}>
        <Route path="/farmer" element={<FarmerOrdersPage />} />
        <Route path="/farmer/inventory" element={<FarmerInventoryPage />} />
        <Route path="/farmer/profile" element={<FarmerProfilePage />} />
        <Route path="/farmer/wallet" element={<FarmerWalletPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={["rider", "admin"]} />}>
        <Route path="/rider" element={<RiderJobsPage />} />
        <Route path="/rider/active" element={<RiderActivePage />} />
        <Route path="/rider/wallet" element={<RiderWalletPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
        <Route path="/admin" element={<AdminMonitorPage />} />
        <Route path="/admin/approvals" element={<AdminApprovalsPage />} />
        <Route path="/admin/pricing" element={<AdminPricingPage />} />
        <Route path="/admin/disputes" element={<AdminDisputesPage />} />
        <Route path="/admin/payouts" element={<AdminPayoutsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
