
import { useEffect, useState } from "react";
import {
  getOwnerComplaints,
  updateComplaint,
} from "../../services/complaintService";
import "./DashboardPages.css";

function Complaints() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const [responses, setResponses] = useState({});
  const [statuses, setStatuses] = useState({});

  useEffect(() => {
    let ignore = false;

    const fetchComplaints = async () => {
      try {
        const data = await getOwnerComplaints();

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

  const handleUpdate = async (complaint) => {
    setError("");
    setSuccess("");

    const status = statuses[complaint._id] || complaint.status;
    const ownerResponse =
      responses[complaint._id] ?? complaint.ownerResponse ?? "";

    try {
      setUpdatingId(complaint._id);

      const data = await updateComplaint(
        complaint._id,
        status,
        ownerResponse
      );

      setComplaints((previous) =>
        previous.map((item) =>
          item._id === complaint._id ? data.complaint : item
        )
      );

      setSuccess("Complaint updated successfully!");
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "Unable to update complaint"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="dashboard-page complaints-page">
        <p className="complaints-loading">Loading complaints...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-page complaints-page">
      <div className="page-header">
        <div>
          <h2>Tenant Complaints</h2>
          <p>Review and manage complaints submitted by your tenants.</p>
        </div>

        <div className="complaint-count">
          {complaints.length} Total Complaints
        </div>
      </div>

      {error && <p className="error-message">{error}</p>}
      {success && <p className="success-message">{success}</p>}

      {complaints.length === 0 ? (
        <div className="empty-state">
          <h3>No complaints yet</h3>
          <p>Tenant complaints will appear here.</p>
        </div>
      ) : (
        <div className="owner-complaints-list">
          {complaints.map((complaint) => (
            <div className="owner-complaint-card" key={complaint._id}>
              <div className="complaint-card-header">
                <div>
                  <h3>{complaint.title}</h3>
                  <p>
                    Tenant: {complaint.tenantId?.name || "Unknown"}
                  </p>
                  <p>
                    PG: {complaint.pgId?.name || "Unknown"}
                  </p>
                </div>

                <span
                  className={`complaint-status ${
                    statuses[complaint._id] || complaint.status
                  }`}
                >
                  {statuses[complaint._id] || complaint.status}
                </span>
              </div>

              <div className="complaint-description">
                <strong>Description</strong>
                <p>{complaint.description}</p>
              </div>

              <small>
                Submitted:{" "}
                {new Date(complaint.createdAt).toLocaleDateString()}
              </small>

              <div className="complaint-management">
                <label htmlFor={`complaint-status-${complaint._id}`}>
                  Update status
                </label>

                <select
                  id={`complaint-status-${complaint._id}`}
                  value={statuses[complaint._id] || complaint.status}
                  onChange={(e) =>
                    setStatuses((previous) => ({
                      ...previous,
                      [complaint._id]: e.target.value,
                    }))
                  }
                >
                  <option value="pending">Pending</option>
                  <option value="in-progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>

                <label htmlFor={`complaint-response-${complaint._id}`}>
                  Response to tenant
                </label>

                <textarea
                  id={`complaint-response-${complaint._id}`}
                  value={
                    responses[complaint._id] ??
                    complaint.ownerResponse ??
                    ""
                  }
                  onChange={(e) =>
                    setResponses((previous) => ({
                      ...previous,
                      [complaint._id]: e.target.value,
                    }))
                  }
                  placeholder="Write your response..."
                  rows="3"
                />

                <button
                  className="complaint-save-button"
                  type="button"
                  onClick={() => handleUpdate(complaint)}
                  disabled={updatingId === complaint._id}
                >
                  {updatingId === complaint._id
                    ? "Updating..."
                    : "Save Changes"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Complaints;
