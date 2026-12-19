import { useCallback, useEffect, useState } from "react";
import {
  getMyDocumentationStatus,
  submitDocumentation,
} from "../../services/documentationService";
import "./TenantDocumentation.css";

const requirements = [
  {
    id: "tenantForm",
    title: "Tenant Information Form",
    description: "Complete your personal and contact information.",
  },
  {
    id: "identityProof",
    title: "Identity Proof",
    description: "Provide your physical identity proof to the warden.",
  },
  {
    id: "photographs",
    title: "Photographs",
    description: "Submit your required passport-size photographs.",
  },
  {
    id: "parentDetails",
    title: "Parent / Guardian Details",
    description: "Provide and verify your parent or guardian details.",
  },
  {
    id: "rentAgreement",
    title: "Rent Agreement",
    description: "Complete the rent agreement with the owner.",
  },
  {
    id: "rulesAcknowledgement",
    title: "PG Rules Acknowledgement",
    description: "Read and acknowledge the PG rules.",
  },
  {
    id: "admissionFee",
    title: "Admission fee of ₹500 paid",
    description: "Ensure the admission fee has been paid to the owner.",
  },
];

function TenantDocumentation() {
  const [bookingId, setBookingId] = useState("");
  const [status, setStatus] = useState("pending");
  const [ownerNote, setOwnerNote] = useState("");
  const [checkedItems, setCheckedItems] = useState({});
  const [signedForm, setSignedForm] = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchDocumentationStatus = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getMyDocumentationStatus();
      setBookingId(data.bookingId || "");
      setStatus(data.status || "pending");
      setOwnerNote(data.ownerNote || "");
      window.dispatchEvent(
        new CustomEvent("stayease:documentation-status", { detail: data })
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to load documentation status."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadDocumentationStatus = async () => {
      try {
        const data = await getMyDocumentationStatus();
        if (!active) {
          return;
        }
        setBookingId(data.bookingId || "");
        setStatus(data.status || "pending");
        setOwnerNote(data.ownerNote || "");
        window.dispatchEvent(
          new CustomEvent("stayease:documentation-status", { detail: data })
        );
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Unable to load documentation status."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadDocumentationStatus();
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    },
    [preview]
  );

  useEffect(() => {
    const handleStatusUpdate = (event) => {
      const data = event.detail;
      if (!data) {
        return;
      }

      setBookingId(data.bookingId || "");
      setStatus(data.status || "pending");
      setOwnerNote(data.ownerNote || "");
    };

    window.addEventListener(
      "stayease:documentation-status",
      handleStatusUpdate
    );
    return () => {
      window.removeEventListener(
        "stayease:documentation-status",
        handleStatusUpdate
      );
    };
  }, []);

  const completedCount = requirements.filter(
    (item) => checkedItems[item.id]
  ).length;
  const allCompleted = completedCount === requirements.length;

  const handleCheckboxChange = (id) => {
    setCheckedItems((previous) => ({
      ...previous,
      [id]: !previous[id],
    }));
  };

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    setError("");
    setSuccess("");

    if (!file) {
      return;
    }

    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Please upload a JPG or PNG image.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Image size must be less than 2 MB.");
      event.target.value = "";
      return;
    }

    setSignedForm(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!allCompleted) {
      setError("Please complete all documentation requirements.");
      return;
    }

    if (!signedForm) {
      setError("Please upload the warden-signed form.");
      return;
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("requirements", JSON.stringify(checkedItems));
      formData.append("signedForm", signedForm);

      const data = await submitDocumentation(bookingId, formData);
      setStatus(data.status || "submitted");
      setOwnerNote("");
      setSuccess(data.message || "Documents submitted for verification.");
      setSignedForm(null);
      setPreview("");
      setCheckedItems({});
      window.dispatchEvent(
        new CustomEvent("stayease:documentation-status", {
          detail: { status: data.status || "submitted", verified: false },
        })
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to submit documentation. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p className="documentation-loading">Loading documentation...</p>;
  }

  if (error && !bookingId) {
    return (
      <div className="documentation-page">
        <h2>Documents & Forms</h2>
        <p className="documentation-error">{error}</p>
        <button
          type="button"
          className="documentation-submit"
          onClick={fetchDocumentationStatus}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!bookingId) {
    return (
      <div className="documentation-page">
        <h2>Documents &amp; Forms</h2>
        <p>
          Your documentation form will be available after your booking is
          approved.
        </p>
      </div>
    );
  }

  if (status === "verified") {
    return (
      <div className="documentation-page">
        <div className="documentation-status verified">
          <h2>Documentation Verified!</h2>
          <p>
            Congratulations! Your documents have been verified successfully.
            Your StayEase tenant dashboard is now fully accessible.
          </p>
        </div>
        <button
          type="button"
          className="documentation-submit"
          onClick={fetchDocumentationStatus}
        >
          Refresh verification status
        </button>
      </div>
    );
  }

  if (status === "submitted") {
    return (
      <div className="documentation-page">
        <div className="documentation-status">
          <h2>Documents Submitted</h2>
          <p>
            Your documents have been submitted and are waiting for owner
            verification.
          </p>
          {success && <p className="documentation-success">{success}</p>}
        </div>
        {error && <p className="documentation-error">{error}</p>}
        <button
          type="button"
          className="documentation-submit"
          onClick={fetchDocumentationStatus}
        >
          Refresh verification status
        </button>
      </div>
    );
  }

  return (
    <div className="documentation-page">
      <div className="documentation-header">
        <div>
          <span className="documentation-label">TENANT ONBOARDING</span>
          <h2>Documents &amp; Forms</h2>
          <p>
            Complete the requirements below and submit your warden-signed form
            for verification.
          </p>
        </div>

        <span className={`documentation-badge ${status}`}>
          {status.replace("_", " ")}
        </span>
      </div>

      {status === "correction_required" && (
        <div className="documentation-warning">
          <strong>The owner requested a correction:</strong>
          <p>{ownerNote || "Please review and correct your documents."}</p>
          <p>Update your submission and send the corrected form for review.</p>
        </div>
      )}

      <div className="documentation-progress">
        <div className="progress-heading">
          <strong>Documentation checklist</strong>
          <span>
            {completedCount} of {requirements.length} completed
          </span>
        </div>

        <div className="progress-track">
          <div
            className="progress-fill"
            style={{
              width: `${(completedCount / requirements.length) * 100}%`,
            }}
          />
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <section className="requirements-section">
          <h3>Required Documents</h3>
          <p>Tick each item after completing it with the PG owner or warden.</p>

          <div className="requirements-list">
            {requirements.map((item, index) => (
              <label className="requirement-item" key={item.id}>
                <input
                  type="checkbox"
                  checked={!!checkedItems[item.id]}
                  onChange={() => handleCheckboxChange(item.id)}
                />
                <span className="requirement-number">{index + 1}</span>
                <span className="requirement-content">
                  <strong>{item.title}</strong>
                  <small>{item.description}</small>
                </span>
              </label>
            ))}
          </div>
        </section>

        <section className="signed-form-section">
          <h3>Upload Warden-Signed Form</h3>
          <p>
            Upload a clear photo or scan of the physical form signed by your PG
            warden.
          </p>

          <label className="upload-area">
            <span className="upload-icon">↑</span>
            <strong>
              {signedForm ? signedForm.name : "Choose signed form image"}
            </strong>
            <small>JPG or PNG · Maximum 2 MB</small>
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={handleFileChange}
            />
          </label>

          {preview && (
            <div className="signed-form-preview">
              <h4>Image Preview</h4>
              <img src={preview} alt="Warden signed form preview" />
              <button
                type="button"
                className="remove-upload"
                onClick={() => {
                  setPreview("");
                  setSignedForm(null);
                }}
              >
                Remove image
              </button>
            </div>
          )}
        </section>

        {error && <p className="documentation-error">{error}</p>}
        {success && <p className="documentation-success">{success}</p>}

        <button
          type="submit"
          className="documentation-submit"
          disabled={!allCompleted || !signedForm || submitting}
        >
          {submitting ? "Submitting..." : "Submit for Verification"}
        </button>

        <p className="documentation-note">
          Your full dashboard access will be enabled after the owner verifies
          your documentation.
        </p>
      </form>
    </div>
  );
}

export default TenantDocumentation;
