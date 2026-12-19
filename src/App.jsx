
import { Navigate, Outlet, Routes, Route } from "react-router-dom";

import PGListings from "./pages/PGListings";
import Header from "./components/Header/Header";
import Hero from "./components/Hero/Hero";
import WhyChooseUs from "./components/WhyChooseUs/WhyChooseUs";
import HowItWorks from "./components/HowItWorks/HowItWorks";
import FeaturedPGs from "./components/FeaturedPGs/FeaturedPGs";

import Register from "./pages/Register";
import OwnerAddPG from "./pages/OwnerAddPG";
import Login from "./pages/Login";
import PGDetails from "./pages/PGDetails";

import { useAuth } from "./context/AuthContext";

// Owner Dashboard
import DashboardLayout from "./pages/OwnerDashboard/DashboardLayout";
import MyPGs from "./pages/OwnerDashboard/MyPGs";
import RoomManagement from "./pages/OwnerDashboard/RoomManagement";
import Notices from "./pages/OwnerDashboard/Notices";
import BookingManagement from "./pages/OwnerDashboard/BookingManagement";
import Complaints from "./pages/OwnerDashboard/Complaints";

// Tenant Dashboard
import TenantDashboard from "./pages/TenantDashboard/DashboardLayout";
import DashboardHome from "./pages/TenantDashboard/DashboardHome";
import MyBookings from "./pages/MyBookings";
import TenantNotices from "./pages/TenantDashboard/TenantNotices";
import TenantComplaints from "./pages/TenantDashboard/TenantComplaints";
import PaymentManagement from "./pages/OwnerDashboard/PaymentManagement";
import TenantPayments from "./pages/TenantDashboard/TenantPayments";
import Profile from "./pages/TenantDashboard/Profile";
import Footer from "./pages/Footer";
import TenantDocumentation from "./pages/TenantDashboard/TenantDocumentation";
import DocumentVerification from "./pages/OwnerDashboard/DocumentVerification";

// Home Page
function Home() {
  return (
    <>
      <Header />
      <Hero />
      <FeaturedPGs />
      <WhyChooseUs />
      <HowItWorks />
      <Footer />
    </>
  );
}

// Owner Route Protection
function ProtectedOwnerRoute() {
  const { user, token } = useAuth();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "owner") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

// Tenant Route Protection
function ProtectedTenantRoute() {
  const { user, token } = useAuth();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "tenant") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

// Main App
function App() {
  return (
    <Routes>

      {/* Public Routes */}
      <Route path="/" element={<Home />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route path="/listings" element={<PGListings />} />
      <Route path="/pg/:id" element={<PGDetails />} />

      {/* Owner Protected Routes */}
      <Route element={<ProtectedOwnerRoute />}>

        <Route path="/owner/add-pg" element={<OwnerAddPG />} />

        <Route path="/owner/dashboard" element={<DashboardLayout />}>
          <Route index element={<MyPGs />} />
          <Route path="pgs" element={<MyPGs />} />
          <Route path="rooms" element={<RoomManagement />} />
          <Route path="bookings" element={<BookingManagement />} />
          <Route path="notices" element={<Notices />} />
          {/* <Route path="reviews" element={<Reviews />} /> */}
          <Route path="complaints" element={<Complaints />} />
          <Route path="payments" element={<PaymentManagement />} />
          <Route
  path="document-verification"
  element={<DocumentVerification />}
/>
        </Route>

      </Route>

      {/* Tenant Protected Routes */}
      <Route element={<ProtectedTenantRoute />}>

        <Route path="/tenant/dashboard" element={<TenantDashboard />}>
          <Route index element={<DashboardHome />} />
          <Route path="bookings" element={<MyBookings />} />
          <Route path="notices" element={<TenantNotices />} />
          <Route path="complaints" element={<TenantComplaints />} />
          <Route path="payments" element={<TenantPayments />} />
          <Route path="profile" element={<Profile />} />
          <Route path="documentation" element={<TenantDocumentation />} />
        </Route>

      </Route>

    </Routes>
  );
}

export default App;
