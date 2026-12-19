
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "./Header.css";

function Header() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const dashboardPath =
    user?.role === "owner"
      ? "/owner/dashboard"
      : "/tenant/dashboard";

  return (
    <header className="navbar">
      <Link to="/" className="navbar-logo">
        Stay<span>Ease</span>
      </Link>

      <nav className="navbar-links">
        <NavLink to="/" end>
          Home
        </NavLink>

        <NavLink to="/listings">
          Find PG
        </NavLink>

        <a href="#about">About</a>
      </nav>

      <div className="navbar-actions">
        {token && user ? (
          <>
            <NavLink to={dashboardPath} className="login-btn">
              Dashboard
            </NavLink>

            <button
              type="button"
              className="register-btn"
              onClick={handleLogout}
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="login-btn">
              Login
            </Link>

            <NavLink to="/register" className="register-btn">
              Get Started
            </NavLink>
          </>
        )}
      </div>
    </header>
  );
}

export default Header;
