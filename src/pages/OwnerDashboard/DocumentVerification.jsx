import { useCallback, useEffect, useState } from "react";
import {
  approveDocumentation,
  getOwnerDocumentation,
  getSignedForm,
  requestDocumentationCorrection,
  updateOwnerChecklist,
} from "../../services/documentationService";
import "./DocumentVerification.css";

const checklistFields = [
  ["formReceived", "Form received"],
  ["identityVerified", "Identity verified"],
  ["photoReceived", "Photo received"],
  ["parentDetailsVerified", "Parent details verified"],
  ["agreementSigned", "Agreement signed"],
  ["rulesAccepted", "Rules accepted"],
];

function formatDate(value) {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString();
}

function DocumentVerification() {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [totalTenants, setTotalTenants] = useState(0);
  const [workingId, setWorkingId] = useState("");
  const [imageModal, setImageModal] = useState({
    open: false,
    url: "",
    loading: false,
    error: "",
  });
  const [correctionRecord, setCorrectionRecord] = useState(null);
  const [correctionMessage, setCorrectionMessage] = useState("");

  const fetchSubmissions = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getOwnerDocumentation();
      setSubmissions(response.submissions || []);
      setTotalTenants(response.totalTenants || 0);
    } catch (requestError) {
      console.error("Documentation fetch error:", requestError);
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to fetch document submissions."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadSubmissions = async () => {
      try {
        const response = await getOwnerDocumentation();
        if (active) {
          setSubmissions(response.submissions || []);
          setTotalTenants(response.totalTenants || 0);
        }
      } catch (requestError) {
        if (active) {
          console.error("Documentation fetch error:", requestError);
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Unable to fetch document submissions."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadSubmissions();
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (imageModal.url) {
        URL.revokeObjectURL(imageModal.url);
      }
    },
    [imageModal.url]
  );

  const updateSubmission = (documentation) => {
    setSubmissions((current) =>
      current.map((item) =>
        item._id === documentation._id
          ? {
              ...item,
              ...documentation,
              tenantId: item.tenantId,
              pgId: item.pgId,
              bookingId: item.bookingId,
            }
          : item
      )
    );
  };

  const getStatusClass = (status) => {
    switch (status) {
      case "submitted":
        return "status-submitted";
      case "correction_required":
        return "status-correction";
      case "verified":
        return "status-verified";
      default:
        return "";
    }
  };

  const handleViewForm = async (documentationId) => {
    setImageModal({ open: true, url: "", loading: true, error: "" });

    try {
      const imageUrl = await getSignedForm(documentationId);
      setImageModal({
        open: true,
        url: imageUrl,
        loading: false,
        error: "",
      });
    } catch (requestError) {
      console.error("Unable to load signed form:", requestError);
      setImageModal({
        open: true,
        url: "",
        loading: false,
        error:
          requestError.message || "Unable to load the uploaded form image.",
      });
    }
  };

  const closeImageModal = () => {
    if (imageModal.url) {
      URL.revokeObjectURL(imageModal.url);
    }
    setImageModal({ open: false, url: "", loading: false, error: "" });
  };

  const handleChecklistChange = async (item, field, checked) => {
    try {
      setWorkingId(item._id);
      setError("");
      setSuccess("");
      const response = await updateOwnerChecklist(item._id, {
        [field]: checked,
      });
      updateSubmission(response.documentation);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to update the verification checklist."
      );
    } finally {
      setWorkingId("");
    }
  };

  const handleApprove = async (item) => {
    try {
      setWorkingId(item._id);
      setError("");
      setSuccess("");
      const response = await approveDocumentation(item._id);
      updateSubmission(response.documentation);
      setSuccess(response.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to approve documentation."
      );
    } finally {
      setWorkingId("");
    }
  };

  const openCorrectionForm = (item) => {
    setCorrectionRecord(item);
    setCorrectionMessage("");
    setError("");
  };

  const handleRequestCorrection = async (event) => {
    event.preventDefault();
    if (!correctionRecord) {
      return;
    }

    try {
      setWorkingId(correctionRecord._id);
      setError("");
      setSuccess("");
      const response = await requestDocumentationCorrection(
        correctionRecord._id,
        correctionMessage
      );
      updateSubmission(response.documentation);
      setSuccess(response.message);
      setCorrectionRecord(null);
      setCorrectionMessage("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to request documentation corrections."
      );
    } finally {
      setWorkingId("");
    }
  };

  if (loading) {
    return (
      <div className="document-verification">
        <p>Loading document submissions...</p>
      </div>
    );
  }

  return (
    <div className="document-verification">
      <div className="document-page-header">
        <div>
          <h2>Document Verification</h2>
          <p>Review tenant documents and manage verification requests.</p>
        </div>

        <button
          className="refresh-documents-btn"
          onClick={fetchSubmissions}
          type="button"
        >
          Refresh
        </button>
      </div>

      {error && <div className="document-error">{error}</div>}
      {success && <div className="document-success">{success}</div>}

      <div className="document-summary">
        <div className="document-summary-card">
          <h3>{submissions.length}</h3>
          <p>Total Submissions</p>
        </div>
        <div className="document-summary-card">
          <h3>
            {submissions.filter((item) => item.status === "submitted").length}
          </h3>
          <p>Pending Review</p>
        </div>
        <div className="document-summary-card">
          <h3>
            {submissions.filter((item) => item.status === "verified").length}
          </h3>
          <p>Verified</p>
        </div>
        <div className="document-summary-card">
          <h3>
            {
              submissions.filter(
                (item) => item.status === "correction_required"
              ).length
            }
          </h3>
          <p>Corrections Required</p>
        </div>
        <div className="document-summary-card">
          <h3>{totalTenants}</h3>
          <p>Approved Tenants</p>
        </div>
      </div>

      <div className="document-submissions-section">
        <h3>Tenant Submissions</h3>

        {submissions.length === 0 ? (
          <div className="empty-documents">
            <h3>No submissions yet</h3>
            <p>
              Tenant document submissions will appear here once they are
              submitted.
            </p>
          </div>
        ) : (
          <div className="document-submission-list">
            {submissions.map((item) => {
              const completedChecks = checklistFields.filter(
                ([field]) => item[field] === true
              ).length;
              const allChecksComplete =
                completedChecks === checklistFields.length;

              return (
                <article className="document-submission-card" key={item._id}>
                  <header className="document-submission-header">
                    <div className="document-tenant">
                      <h4>{item.tenantId?.name || "Unknown Tenant"}</h4>
                      <p>{item.tenantId?.email || "No email available"}</p>
                    </div>
                    <span
                      className={`document-status ${getStatusClass(
                        item.status
                      )}`}
                    >
                      {(item.status || "pending").replace("_", " ")}
                    </span>
                  </header>

                  {item.status === "correction_required" && item.ownerNote && (
                    <p className="owner-correction-note">{item.ownerNote}</p>
                  )}

                  <dl className="document-booking-details">
                    <div>
                      <dt>PG</dt>
                      <dd>{item.pgId?.name || "Unknown PG"}</dd>
                    </div>
                    <div>
                      <dt>Booking</dt>
                      <dd>{item.bookingId?._id || "Not available"}</dd>
                    </div>
                    <div>
                      <dt>Room</dt>
                      <dd>{item.bookingId?.roomId?.roomNumber || "N/A"}</dd>
                    </div>
                    <div>
                      <dt>Move-in</dt>
                      <dd>{formatDate(item.bookingId?.moveInDate)}</dd>
                    </div>
                    <div>
                      <dt>Monthly rent</dt>
                      <dd>
                        {item.bookingId?.monthlyRent != null
                          ? `₹${item.bookingId.monthlyRent}`
                          : "N/A"}
                      </dd>
                    </div>
                    <div>
                      <dt>Submitted</dt>
                      <dd>{formatDate(item.submittedAt)}</dd>
                    </div>
                  </dl>

                  <section className="document-form-preview">
                    <div>
                      <h5>Tenant signed form</h5>
                      <p>
                        {item.signedForm
                          ? "Open the uploaded form in a larger preview."
                          : "The tenant has not uploaded a signed form yet."}
                      </p>
                    </div>
                    {item.signedForm ? (
                      <button
                        className="view-form-btn"
                        onClick={() => handleViewForm(item._id)}
                        type="button"
                      >
                        Preview signed form
                      </button>
                    ) : (
                      <span className="form-missing">Form not uploaded</span>
                    )}
                  </section>

                  <section className="document-checklist-section">
                    <div className="document-checklist-heading">
                      <div>
                        <h5>Verification checklist</h5>
                        <p>
                          {completedChecks} of {checklistFields.length} checks
                          complete
                        </p>
                      </div>
                      <progress
                        value={completedChecks}
                        max={checklistFields.length}
                        aria-label={`${completedChecks} of ${checklistFields.length} verification checks complete`}
                      />
                    </div>
                    <div className="owner-checklist">
                      {checklistFields.map(([field, label]) => (
                        <label key={field}>
                          <input
                            type="checkbox"
                            checked={item[field] === true}
                            disabled={
                              item.status !== "submitted" ||
                              workingId === item._id
                            }
                            onChange={(event) =>
                              handleChecklistChange(
                                item,
                                field,
                                event.target.checked
                              )
                            }
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </section>

                  <footer className="documentation-actions">
                    {item.status === "submitted" ? (
                      <>
                        <button
                          className="approve-document-btn"
                          onClick={() => handleApprove(item)}
                          disabled={
                            workingId === item._id || !allChecksComplete
                          }
                          title={
                            allChecksComplete
                              ? "Approve verified documentation"
                              : "Complete all checklist items before approval"
                          }
                          type="button"
                        >
                          {workingId === item._id
                            ? "Saving..."
                            : "Approve Documentation"}
                        </button>
                        <button
                          className="request-correction-btn"
                          onClick={() => openCorrectionForm(item)}
                          disabled={workingId === item._id}
                          type="button"
                        >
                          Request Correction
                        </button>
                      </>
                    ) : (
                      <p className="document-actions-note">
                        No actions available for this submission.
                      </p>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {imageModal.open && (
        <div
          className="form-image-modal"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeImageModal();
            }
          }}
        >
          <div
            className="form-image-modal-content"
            role="dialog"
            aria-modal="true"
            aria-labelledby="signed-form-title"
          >
            <button
              className="close-form-modal"
              onClick={closeImageModal}
              type="button"
              aria-label="Close signed form"
            >
              ×
            </button>
            <h3 id="signed-form-title">Tenant Signed Form Preview</h3>
            {imageModal.loading && <p>Loading uploaded form...</p>}
            {imageModal.error && (
              <p className="document-error">{imageModal.error}</p>
            )}
            {imageModal.url && (
              <img
                src={imageModal.url}
                alt="Tenant uploaded signed form"
                onError={() =>
                  setImageModal((current) => ({
                    ...current,
                    url: "",
                    error: "The signed form image could not be displayed.",
                  }))
                }
              />
            )}
          </div>
        </div>
      )}

      {correctionRecord && (
        <div className="form-image-modal">
          <form
            className="form-image-modal-content correction-modal-content"
            onSubmit={handleRequestCorrection}
            role="dialog"
            aria-modal="true"
            aria-labelledby="correction-title"
          >
            <button
              className="close-form-modal"
              onClick={() => setCorrectionRecord(null)}
              type="button"
              aria-label="Close correction request"
            >
              ×
            </button>
            <h3 id="correction-title">Request Documentation Correction</h3>
            <p>
              Enter what {correctionRecord.tenantId?.name || "the tenant"} needs
              to correct.
            </p>
            <textarea
              value={correctionMessage}
              onChange={(event) => setCorrectionMessage(event.target.value)}
              maxLength={1000}
              rows={5}
              required
              aria-label="Correction message"
            />
            <button
              className="request-correction-btn"
              type="submit"
              disabled={!correctionMessage.trim() || workingId === correctionRecord._id}
            >
              {workingId === correctionRecord._id
                ? "Sending..."
                : "Send Correction Request"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default DocumentVerification;
