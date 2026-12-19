
import { useEffect, useState } from "react";
import {
  createComplaint,
  getMyComplaints,
} from "../../services/complaintService";
import { getMyBookings } from "../../services/bookingService";
import "./TenantComplaints.css";

function TenantComplaints() {
  const [complaints, setComplaints] = useState([]);
  const [approvedPGs, setApprovedPGs] = useState([]);

  const [pgId, setPgId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch complaint history
  useEffect(() => {
    let ignore = false;

    const fetchComplaints = async () => {
      try {
        const data = await getMyComplaints();

        if (!ignore) {
          setComplaints(data.complaints || []);
        }
      } catch (error) {
        if (!ignore) {
          setError(
            error.response?.data?.message ||
              "Unable to fetch complaints"
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    fetchComplaints();

    return () => {
      ignore = true;
    };
  }, []);

  // Fetch PGs with approved bookings
  useEffect(() => {
    let ignore = false;

    const fetchApprovedPGs = async () => {
      try {
        const data = await getMyBookings();

        const approvedBookings = (data.bookings || []).filter(
          (booking) =>
            booking.status === "approved" && booking.pgId
        );

        // Remove duplicate PGs
        const uniquePGs = [
          ...new Map(
            approvedBookings.map((booking) => [
              booking.pgId._id,
              booking.pgId,
            ])
          ).values(),
        ];

        if (!ignore) {
          setApprovedPGs(uniquePGs);
        }
      } catch (error) {
        if (!ignore) {
          setError(
            error.response?.data?.message ||
              "Unable to fetch your approved PGs"
          );
        }
      }
    };

    fetchApprovedPGs();

    return () => {
      ignore = true;
    };
  }, []);

  // Submit complaint
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    try {
      setSubmitting(true);

      await createComplaint({
        pgId,
        title,
        description,
      });

      setTitle("");
      setDescription("");
      setPgId("");

      setSuccess("Complaint submitted successfully!");

      // Refresh complaint history
      const data = await getMyComplaints();
      setComplaints(data.complaints || []);
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "Unable to submit complaint"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="tenant-complaints-page">
        <p className="complaints-loading">Loading complaints...</p>
      </div>
    );
  }

  return (
    <div className="tenant-complaints-page">
      <h2>My Complaints</h2>
      <p>Submit an issue and track its resolution.</p>

      {error && <p className="error-message">{error}</p>}
      {success && <p className="success-message">{success}</p>}

      <form onSubmit={handleSubmit}>
        <h3>Submit a Complaint</h3>

        <label htmlFor="complaint-pg">Select your PG</label>

        <select
          id="complaint-pg"
          value={pgId}
          onChange={(e) => setPgId(e.target.value)}
          required
        >
          <option value="">Choose your PG</option>

          {approvedPGs.map((pg) => (
            <option key={pg._id} value={pg._id}>
              {pg.name}
            </option>
          ))}
        </select>

        {approvedPGs.length === 0 && (
          <p>
            You need an approved booking to submit a complaint.
          </p>
        )}

        <label htmlFor="complaint-title">Complaint title</label>

        <input
          id="complaint-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Example: Water leakage"
          required
        />

        <label htmlFor="complaint-description">Description</label>

        <textarea
          id="complaint-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe your issue..."
          required
        />

        <button
          type="submit"
          disabled={submitting || approvedPGs.length === 0}
        >
          {submitting ? "Submitting..." : "Submit Complaint"}
        </button>
      </form>

      <h3>Complaint History</h3>

      {complaints.length === 0 ? (
        <p className="complaints-empty">
          You haven't submitted any complaints yet.
        </p>
      ) : (
        <div className="tenant-complaints-list">
          {complaints.map((complaint) => (
            <div
              className="tenant-complaint-card"
              key={complaint._id}
            >
              <h4>{complaint.title}</h4>

              <p>{complaint.description}</p>

              <p>
                <strong>PG:</strong>{" "}
                {complaint.pgId?.name || "PG"}
              </p>

              <div className="tenant-complaint-status-row">
                <strong>Status</strong>
                <span
                  className={`tenant-complaint-status ${complaint.status}`}
                >
                  {(complaint.status || "pending").replace("-", " ")}
                </span>
              </div>

              <div className="tenant-owner-response">
                <strong>Owner response</strong>
                <p>
                  {complaint.ownerResponse ||
                    "Awaiting owner response"}
                </p>
              </div>

              <small>
                Submitted{" "}
                {new Date(
                  complaint.createdAt
                ).toLocaleDateString()}
              </small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default TenantComplaints;
