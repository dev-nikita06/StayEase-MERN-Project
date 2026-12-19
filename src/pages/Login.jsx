
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getOwnerPGs } from "../services/pgService";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import "./Login.css";

function Login() {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [selectedRole, setSelectedRole] = useState("tenant");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const { login } = useAuth();

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await axios.post(
        "http://localhost:5000/api/auth/login",
        formData
      );

      const { token, user } = response.data;

      // Verify selected role matches the actual account role
      if (user.role !== selectedRole) {
        setError(
          `This account is registered as ${
            user.role === "owner" ? "Owner" : "Tenant"
          }. Please select the correct role.`
        );
        return;
      }

      // Save user and token
      login(user, token);

      // Redirect according to role
      if (user.role === "owner") {
        try {
          const data = await getOwnerPGs();

          if (data.pgs && data.pgs.length > 0) {
            navigate("/owner/dashboard");
          } else {
            navigate("/owner/add-pg");
          }
        } catch (pgError) {
          console.error("Unable to fetch owner PGs:", pgError);

          setError(
            "Login successful, but unable to load your PG listings. Please try again."
          );
        }
      } else if (user.role === "tenant") {
        navigate("/tenant/dashboard");
      } else {
        navigate("/");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Login failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <Link to="/" className="login-logo">
          Stay<span>Ease</span>
        </Link>

        <h1>Welcome Back!</h1>

        <p className="login-subtitle">
          Log in to continue to your StayEase account.
        </p>

        {/* Role Selection */}
        <div className="login-role-selector">
          <label>Select account type</label>

          <div className="login-role-options">
            <button
              type="button"
              className={
                selectedRole === "tenant"
                  ? "login-role-option active"
                  : "login-role-option"
              }
              onClick={() => {
                setSelectedRole("tenant");
                setError("");
              }}
            >
              <span>👤</span>
              Tenant
            </button>

            <button
              type="button"
              className={
                selectedRole === "owner"
                  ? "login-role-option active"
                  : "login-role-option"
              }
              onClick={() => {
                setSelectedRole("owner");
                setError("");
              }}
            >
              <span>🏠</span>
              Owner
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="email">Email address</label>

          <input
            id="email"
            name="email"
            type="email"
            placeholder="Enter your email"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
            required
          />

          <label htmlFor="password">Password</label>

          <input
            id="password"
            name="password"
            type="password"
            placeholder="Enter your password"
            value={formData.password}
            onChange={handleChange}
            autoComplete="current-password"
            required
          />

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={loading}
          >
            {loading ? "Logging in..." : "Log In"}
          </button>
        </form>

        <p className="login-register">
          Don't have an account?{" "}
          <Link to="/register">Create an account</Link>
        </p>
      </div>
    </main>
  );
}

export default Login;
