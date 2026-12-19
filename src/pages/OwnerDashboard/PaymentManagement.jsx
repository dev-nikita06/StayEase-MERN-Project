
import { useEffect, useState } from "react";

import {
  getOwnerPayments,
  updatePaymentStatus,
  getPaymentReceipt,
} from "../../services/paymentServices";

import "./DashboardPages.css";

function PaymentManagement() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [responses, setResponses] = useState({});

  const [selectedReceiptUrl, setSelectedReceiptUrl] = useState("");
  const [receiptLoadingId, setReceiptLoadingId] = useState(null);
  const [receiptError, setReceiptError] = useState("");

  // Fetch owner payment records
  const fetchPayments = async () => {
    try {
      setError("");

      const data = await getOwnerPayments();

      setPayments(data.payments || []);
    } catch (error) {
      setError(
        error.response?.data?.message ||
        "Failed to fetch payment records."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;

    const loadPayments = async () => {
      try {
        const data = await getOwnerPayments();

        if (!ignore) {
          setPayments(data.payments || []);
          setError("");
        }
      } catch (error) {
        if (!ignore) {
          setError(
            error.response?.data?.message ||
            "Failed to fetch payment records."
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadPayments();

    return () => {
      ignore = true;
    };
  }, []);

  // Approve or reject payment
  const handlePaymentAction = async (paymentId, status) => {
    try {
      setUpdatingId(paymentId);
      setError("");

      await updatePaymentStatus(
        paymentId,
        status,
        responses[paymentId] || ""
      );

      await fetchPayments();

      setResponses((prev) => ({
        ...prev,
        [paymentId]: "",
      }));
    } catch (error) {
      setError(
        error.response?.data?.message ||
        "Failed to update payment status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // Update owner response
  const handleResponseChange = (paymentId, value) => {
    setResponses((prev) => ({
      ...prev,
      [paymentId]: value,
    }));
  };

  // Fetch protected receipt image
  const handleViewReceipt = async (paymentId) => {
    try {
      setReceiptLoadingId(paymentId);
      setReceiptError("");

      const imageUrl = await getPaymentReceipt(paymentId);

      setSelectedReceiptUrl(imageUrl);
    } catch (error) {
      setReceiptError(
        error.response?.data?.message ||
        "Failed to load receipt image."
      );
    } finally {
      setReceiptLoadingId(null);
    }
  };

  // Release temporary image URL
  useEffect(() => {
    return () => {
      if (selectedReceiptUrl) {
        URL.revokeObjectURL(selectedReceiptUrl);
      }
    };
  }, [selectedReceiptUrl]);

  // Payment summary
  const totalPayments = payments.length;

  const pendingPayments = payments.filter(
    (payment) => payment.status === "pending"
  ).length;

  const approvedPayments = payments.filter(
    (payment) => payment.status === "approved"
  ).length;

  const rejectedPayments = payments.filter(
    (payment) => payment.status === "rejected"
  ).length;

  const approvedAmount = payments
    .filter((payment) => payment.status === "approved")
    .reduce((total, payment) => total + Number(payment.amount || 0), 0);

  if (loading) {
    return <p>Loading payment records...</p>;
  }

  return (
    <div className="dashboard-page">
      <h2>Payment Management</h2>

      <p>
        Review tenant payment submissions and verify their receipts.
      </p>

      {error && (
        <p className="error-message">{error}</p>
      )}

      {/* Payment summary */}
      <div className="payment-summary">
        <div className="payment-summary-card">
          <h4>Total Submissions</h4>
          <h2>{totalPayments}</h2>
        </div>

        <div className="payment-summary-card">
          <h4>Pending Verification</h4>
          <h2>{pendingPayments}</h2>
        </div>

        <div className="payment-summary-card">
          <h4>Approved Payments</h4>
          <h2>{approvedPayments}</h2>
        </div>

        <div className="payment-summary-card">
          <h4>Rejected Payments</h4>
          <h2>{rejectedPayments}</h2>
        </div>

        <div className="payment-summary-card">
          <h4>Verified Amount</h4>
          <h2>₹{approvedAmount.toLocaleString("en-IN")}</h2>
        </div>
      </div>

      {/* Payment records */}
      <div className="dashboard-section">
        <h3>Payment Submissions</h3>

        {payments.length === 0 ? (
          <p className="empty-message">
            No payment records found.
          </p>
        ) : (
          <div className="dashboard-table-wrapper">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Tenant</th>
                  <th>PG</th>
                  <th>Room</th>
                  <th>Billing Month</th>
                  <th>Monthly Rent</th>
                  <th>Submitted Amount</th>
                  <th>Receipt</th>
                  <th>Status</th>
                  <th>Owner Response</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {payments.map((payment) => (
                  <tr key={payment._id}>
                    <td>
                      {payment.tenantId?.name || "Unknown"}
                    </td>

                    <td>
                      {payment.pgId?.name || "Unknown"}
                    </td>

                    <td>
                      {payment.roomId?.roomNumber || "Unknown"}
                    </td>

                    <td>{payment.billingMonth}</td>

                    <td>
                      ₹{Number(payment.monthlyRent || 0).toLocaleString("en-IN")}
                    </td>

                    <td>
                      ₹{Number(payment.amount || 0).toLocaleString("en-IN")}
                    </td>

                    <td>
                      <button
                        type="button"
                        className="receipt-link"
                        onClick={() =>
                          handleViewReceipt(payment._id)
                        }
                        disabled={receiptLoadingId === payment._id}
                      >
                        {receiptLoadingId === payment._id
                          ? "Loading..."
                          : "View Receipt"}
                      </button>
                    </td>

                    <td>
                      <span
                        className={`booking-status ${payment.status}`}
                      >
                        {payment.status}
                      </span>
                    </td>

                    <td>
                      {payment.status === "pending" ? (
                        <textarea
                          rows="2"
                          placeholder="Optional response..."
                          value={responses[payment._id] || ""}
                          onChange={(e) =>
                            handleResponseChange(
                              payment._id,
                              e.target.value
                            )
                          }
                        />
                      ) : (
                        payment.ownerResponse || "—"
                      )}
                    </td>

                    <td>
                      {payment.status === "pending" ? (
                        <div className="booking-actions">
                          <button
                            type="button"
                            className="approve-btn"
                            disabled={updatingId === payment._id}
                            onClick={() =>
                              handlePaymentAction(
                                payment._id,
                                "approved"
                              )
                            }
                          >
                            {updatingId === payment._id
                              ? "Updating..."
                              : "Approve"}
                          </button>

                          <button
                            type="button"
                            className="reject-btn"
                            disabled={updatingId === payment._id}
                            onClick={() =>
                              handlePaymentAction(
                                payment._id,
                                "rejected"
                              )
                            }
                          >
                            {updatingId === payment._id
                              ? "Updating..."
                              : "Reject"}
                          </button>
                        </div>
                      ) : (
                        <span className="action-completed">
                          Reviewed
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {receiptError && (
        <p className="error-message">{receiptError}</p>
      )}

      {/* Receipt preview modal */}
      {selectedReceiptUrl && (
        <div className="receipt-preview">
          <div className="receipt-preview-content">
            <div className="receipt-preview-header">
              <h3>Payment Receipt</h3>

              <button
                type="button"
                onClick={() => setSelectedReceiptUrl("")}
              >
                ✕
              </button>
            </div>

            <img
              src={selectedReceiptUrl}
              alt="Tenant payment receipt"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default PaymentManagement;
