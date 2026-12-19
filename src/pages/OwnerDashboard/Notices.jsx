
import { useEffect, useState } from "react";
import axios from "axios";
import { getOwnerPGs } from "../../services/pgService";
import "./DashboardPages.css";

const API_URL = "http://localhost:5000/api/notices";

function Notices() {
  const [pgs, setPgs] = useState([]);
  const [selectedPGId, setSelectedPGId] = useState("");
  const [notices, setNotices] = useState([]);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "General",
    expiryDate: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  });

  // Fetch owner's PGs
  useEffect(() => {
    let isMounted = true;

    const fetchPGs = async () => {
      try {
        const data = await getOwnerPGs();

        if (isMounted) {
          const ownerPGs = Array.isArray(data.pgs) ? data.pgs : [];
          setPgs(ownerPGs);

          if (ownerPGs.length > 0) {
            setSelectedPGId(ownerPGs[0]._id);
          }
        }
      } catch {
        if (isMounted) {
          setError("Unable to load your PG listings.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchPGs();

    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch notices when PG changes
  useEffect(() => {
    if (!selectedPGId) {
      return;
    }

    let isMounted = true;

    const fetchNotices = async () => {
      try {
        const response = await axios.get(
          `${API_URL}/owner/my-notices`,
          {
            headers: getHeaders(),
            params: { pgId: selectedPGId },
          }
        );

        if (isMounted) {
          setNotices(response.data.notices || []);
        }
      } catch{
        if (isMounted) {
          setError("Unable to load notices.");
        }
      }
    };

    fetchNotices();

    return () => {
      isMounted = false;
    };
  }, [selectedPGId]);

  
  // Handle form inputs
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Create notice
  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const response = await axios.post(
        API_URL,
        {
          ...formData,
          pgId: selectedPGId,
          expiryDate: formData.expiryDate || null,
        },
        { headers: getHeaders() }
      );

      setNotices((previous) => [
        response.data.notice,
        ...previous,
      ]);

      setFormData({
        title: "",
        description: "",
        category: "General",
        expiryDate: "",
      });

      alert("Notice created successfully!");
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to create notice."
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete notice
  const handleDelete = async (noticeId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this notice?"
    );

    if (!confirmed) return;

    try {
      await axios.delete(`${API_URL}/${noticeId}`, {
        headers: getHeaders(),
      });

      setNotices((previous) =>
        previous.filter((notice) => notice._id !== noticeId)
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to delete notice."
      );
    }
  };

  if (loading) {
    return <p className="dashboard-message">Loading PG listings...</p>;
  }

  if (error && pgs.length === 0) {
    return <p className="dashboard-error">{error}</p>;
  }

  if (pgs.length === 0) {
    return (
      <div className="dashboard-empty">
        <h3>No PG listings found</h3>
        <p>Add a PG before creating notices.</p>
      </div>
    );
  }

  return (
    <section className="dashboard-page">
      <div className="page-heading">
        <div>
          <h1>Notice Management</h1>
          <p>Create and manage announcements for your residents.</p>
        </div>
      </div>

      {error && <p className="dashboard-error">{error}</p>}

      <div className="notice-filter">
        <label htmlFor="notice-pg">Select PG</label>

        <select
          id="notice-pg"
          value={selectedPGId}
          onChange={(event) => setSelectedPGId(event.target.value)}
        >
          {pgs.map((pg) => (
            <option key={pg._id} value={pg._id}>
              {pg.name}
            </option>
          ))}
        </select>
      </div>

      {/* Create Notice Form */}
      <div className="dashboard-section">
        <h2>Create New Notice</h2>

        <form onSubmit={handleSubmit} className="notice-form">
          <div className="form-group">
            <label>Notice Title</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="Enter notice title"
              required
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Write your announcement..."
              rows="4"
              required
            />
          </div>

          <div className="form-group">
            <label>Category</label>
            <select
              name="category"
              value={formData.category}
              onChange={handleChange}
            >
              <option value="General">General</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Payment">Payment</option>
              <option value="Rules">Rules</option>
              <option value="Emergency">Emergency</option>
            </select>
          </div>

          <div className="form-group">
            <label>Expiry Date (Optional)</label>
            <input
              type="date"
              name="expiryDate"
              value={formData.expiryDate}
              min={new Date().toISOString().split("T")[0]}
              onChange={handleChange}
            />
          </div>

          <button type="submit" disabled={saving}>
            {saving ? "Publishing..." : "Publish Notice"}
          </button>
        </form>
      </div>

      {/* Notice List */}
      <div className="dashboard-section">
        <h2>Published Notices ({notices.length})</h2>

        {notices.length === 0 ? (
          <div className="dashboard-empty">
            <h3>No notices yet</h3>
            <p>Your published notices will appear here.</p>
          </div>
        ) : (
          <div className="notice-list">
            {notices.map((notice) => (
              <article className="notice-card" key={notice._id}>
                <div className="notice-card-header">
                  <h3>{notice.title}</h3>
                  <span className="notice-category">
                    {notice.category}
                  </span>
                </div>

                <p>{notice.description}</p>

                <div className="notice-meta">
                  <span>
                    Published:{" "}
                    {new Date(notice.createdAt).toLocaleDateString("en-IN")}
                  </span>

                  <span>
                    Expires:{" "}
                    {notice.expiryDate
                      ? new Date(notice.expiryDate).toLocaleDateString("en-IN")
                      : "No expiry"}
                  </span>
                </div>

                <button
                  type="button"
                  className="notice-delete-btn"
                  onClick={() => handleDelete(notice._id)}
                >
                  Delete Notice
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default Notices;
