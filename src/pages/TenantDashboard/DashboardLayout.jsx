import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getMyDocumentationStatus } from "../../services/documentationService";
import "./DashboardLayout.css";

function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const [documentationStatus, setDocumentationStatus] = useState(null);
  const [statusError, setStatusError] = useState("");

  useEffect(() => {
    let active = true;

    const refreshStatus = async () => {
      try {
        const status = await getMyDocumentationStatus();
        if (active) {
          setDocumentationStatus(status);
          setStatusError("");
          window.dispatchEvent(
            new CustomEvent("stayease:documentation-status", {
              detail: status,
            })
          );
        }
      } catch (error) {
        if (active) {
          setStatusError(
            error.response?.data?.message ||
              error.message ||
              "Unable to verify dashboard access."
          );
        }
      }
    };

    const handleStatusUpdate = (event) => {
      setDocumentationStatus(event.detail);
      setStatusError("");
    };

    refreshStatus();
    const refreshTimer = window.setInterval(refreshStatus, 30000);
    window.addEventListener(
      "stayease:documentation-status",
      handleStatusUpdate
    );

    return () => {
      active = false;
      window.clearInterval(refreshTimer);
      window.removeEventListener(
        "stayease:documentation-status",
        handleStatusUpdate
      );
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  const isVerified = documentationStatus?.status === "verified";
  const allowedBeforeVerification = [
    "/tenant/dashboard/bookings",
    "/tenant/dashboard/profile",
    "/tenant/dashboard/documentation",
  ];

  if (!documentationStatus) {
    return (
      <div className="tenant-dashboard">
        <main className="tenant-main">
          {statusError ? (
            <div className="tenant-access-error">
              <p>{statusError}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
              >
                Retry
              </button>
              <Link to="/tenant/dashboard/documentation">
                Open Documents &amp; Forms
              </Link>
            </div>
          ) : (
            <p className="documentation-loading">
              Checking your documentation status...
            </p>
          )}
        </main>
      </div>
    );
  }

  if (
    !isVerified &&
    !allowedBeforeVerification.includes(location.pathname)
  ) {
    return <Navigate to="/tenant/dashboard/bookings" replace />;
  }

  return (
    <div className="tenant-dashboard">
      <aside className="tenant-sidebar">
        <h2>StayEase</h2>
        <p className="tenant-label">Tenant Portal</p>

        <nav>
          {isVerified && (
            <NavLink to="/tenant/dashboard" end>
              Overview
            </NavLink>
          )}

          <NavLink to="/tenant/dashboard/bookings">
            My Bookings
          </NavLink>

          {isVerified && (
            <>
              <NavLink to="/tenant/dashboard/notices">
                Notices
              </NavLink>
              <NavLink to="/tenant/dashboard/complaints">
                Complaints
              </NavLink>
              <NavLink to="/tenant/dashboard/payments">
                Payments
              </NavLink>
            </>
          )}

          <NavLink to="/tenant/dashboard/documentation">
            Documents &amp; Forms
          </NavLink>
          <NavLink to="/tenant/dashboard/profile">My Profile</NavLink>
        </nav>

        <button
          type="button"
          className="tenant-logout-btn"
          onClick={handleLogout}
        >
          Logout
        </button>
      </aside>

      <main className="tenant-main">
        <header className="tenant-header">
          <div>
            <h3>Tenant Dashboard</h3>
            <p>Welcome, {user?.name || "Tenant"}!</p>
          </div>
        </header>

        <section className="tenant-content">
          <Outlet />
        </section>
      </main>
    </div>
  );
}

export default DashboardLayout;
