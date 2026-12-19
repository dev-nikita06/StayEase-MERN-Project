
import { Outlet, useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import { useAuth } from "../../context/AuthContext";
import "./DashboardLayout.css";

function DashboardLayout() {
  const navigate = useNavigate();

  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="dashboard-layout">
      <Sidebar onLogout={handleLogout} />

      <div className="dashboard-content">
        <header className="dashboard-header">
          <div>
            <h2>Welcome back, {user?.name || "Owner"}!</h2>
            <p>Manage your PG properties from one place.</p>
          </div>

          <div className="dashboard-header-actions">
            <button
              className="notification-button"
              type="button"
              aria-label="Notifications"
            >
              ♧
            </button>

            <div className="owner-profile">
              <div className="owner-avatar">
                {(user?.name || "O").charAt(0).toUpperCase()}
              </div>

              <span>{user?.name || "Owner"}</span>
            </div>

            <button
              className="add-pg-button"
              type="button"
              onClick={() => navigate("/owner/add-pg")}
            >
              + Add New PG
            </button>
          </div>
        </header>

        <main className="dashboard-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
