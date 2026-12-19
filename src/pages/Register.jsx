
import { useState } from "react";
import { Link } from "react-router-dom";
import "./Register.css";
import axios from "axios";


function Register() {
  const defaultRules = [
  "Maintain cleanliness in rooms and common areas.",
  "Avoid loud music after 10 PM.",
  "Visitors must follow PG timings.",
  "Pay monthly rent on the agreed date.",
  "Take care of PG property and furniture.",
];
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "tenant",
    rules: defaultRules,
  });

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
  setSuccess("");
  setLoading(true);

  try {
    const response = await axios.post(
      "http://localhost:5000/api/auth/register",
      formData
    );

    setSuccess(response.data.message);

    setFormData({
      name: "",
      email: "",
      password: "",
      role: "tenant",
    });
  } catch (err) {
    setError(
      err.response?.data?.message ||
        "Registration failed. Please try again."
    );
  } finally {
    setLoading(false);
  }
}


  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  return (
    <main className="register-page">
      <div className="register-card">
        <Link to="/" className="register-logo">
          Stay<span>Ease</span>
        </Link>

        <h1>Create your account</h1>
        <p className="register-subtitle">
          Join StayEase to find or manage your PG.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="name">Full name</label>
          <input
            id="name"
            name="name"
            type="text"
            placeholder="Enter your full name"
            value={formData.name}
            onChange={handleChange}
            required
          />

          <label htmlFor="email">Email address</label>
          <input
            id="email"
            name="email"
            type="email"
            placeholder="Enter your email"
            value={formData.email}
            onChange={handleChange}
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            placeholder="At least 8 characters"
            minLength={8}
            value={formData.password}
            onChange={handleChange}
            required
          />

          <label htmlFor="role">I want to</label>
          <select
            id="role"
            name="role"
            value={formData.role}
            onChange={handleChange}
          >
            <option value="tenant">Find a PG (Tenant)</option>
            <option value="owner">Manage my PG (Owner)</option>
          </select>

          {error && <p className="form-error">{error}</p>}

          {success && <p className="form-success">{success}</p>}

          <button type="submit" className="register-button" disabled={loading}>
            {loading ? "Creating Account...": "Create Account"}
          </button>
        </form>

        <p className="register-login">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </main>
  );
}

export default Register;
