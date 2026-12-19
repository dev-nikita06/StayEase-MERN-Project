import { useEffect, useMemo, useRef, useState } from "react";
import { getMyBookings } from "../../services/bookingService";
import {
  submitTenantPayment,
  getMyPayments,
} from "../../services/paymentServices";

import "./TenantPayments.css";

function getCurrentMonth() {
  const today = new Date();

  return `${today.getFullYear()}-${String(
    today.getMonth() + 1
  ).padStart(2, "0")}`;
}

function formatCurrency(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function TenantPayments() {
  const [bookings, setBookings] = useState([]);
  const [bookingId, setBookingId] = useState("");
  const [billingMonth, setBillingMonth] = useState(getCurrentMonth());
  const [amount, setAmount] = useState("");
  const [receipt, setReceipt] = useState(null);

  const [payments, setPayments] = useState([]);
  const [monthlySummary, setMonthlySummary] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fileInputRef = useRef(null);

  // Fetch approved bookings and payment history
  const fetchData = async () => {
    try {
      const [bookingData, paymentData] = await Promise.all([
        getMyBookings(),
        getMyPayments(),
      ]);

      const approvedBookings = (bookingData.bookings || []).filter(
        (booking) => booking.status === "approved"
      );

      setBookings(approvedBookings);
      setPayments(paymentData.payments || []);
      setMonthlySummary(paymentData.monthlySummary || []);

      setBookingId((currentId) => {
        if (
          currentId &&
          approvedBookings.some(
            (booking) => booking._id === currentId
          )
        ) {
          return currentId;
        }

        return approvedBookings[0]?._id || "";
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load payment information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
  let isMounted = true;

  const loadInitialData = async () => {
    try {
      const [bookingData, paymentData] = await Promise.all([
        getMyBookings(),
        getMyPayments(),
      ]);

      if (!isMounted) return;

      const approvedBookings = (bookingData.bookings || []).filter(
        (booking) => booking.status === "approved"
      );

      setBookings(approvedBookings);
      setPayments(paymentData.payments || []);
      setMonthlySummary(paymentData.monthlySummary || []);

      setBookingId(approvedBookings[0]?._id || "");
    } catch (err) {
      if (isMounted) {
        setError(
          err.response?.data?.message ||
            "Unable to load payment information."
        );
      }
    } finally {
      if (isMounted) {
        setLoading(false);
      }
    }
  };

  loadInitialData();

  return () => {
    isMounted = false;
  };
}, []);


  const selectedBooking = bookings.find(
    (booking) => booking._id === bookingId
  );

  // Find the summary for the selected booking and month
  const selectedSummary = useMemo(() => {
    return monthlySummary.find(
      (summary) =>
        String(summary.bookingId) === String(bookingId) &&
        summary.billingMonth === billingMonth
    );
  }, [monthlySummary, bookingId, billingMonth]);

  // If no payment has been submitted for this month,
  // show the full rent as remaining.
  const monthlyRent = Number(
    selectedSummary?.monthlyRent ??
      selectedBooking?.monthlyRent ??
      0
  );

  const approvedAmount = Number(
    selectedSummary?.approvedAmount || 0
  );

  const pendingAmount = Number(
    selectedSummary?.pendingAmount || 0
  );

  const remainingAmount = Math.max(
    0,
    monthlyRent - approvedAmount
  );

  const accountStatus =
    remainingAmount === 0 && monthlyRent > 0
      ? "paid"
      : approvedAmount > 0
      ? "partially_paid"
      : "unpaid";

  // Payment history for selected booking and month
  const filteredPayments = payments.filter(
    (payment) =>
      String(payment.bookingId) === String(bookingId) &&
      payment.billingMonth === billingMonth
  );

  const handleReceiptChange = (event) => {
    const file = event.target.files[0];

    setError("");
    setReceipt(null);

    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png"];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG and PNG images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Receipt image must be smaller than 2 MB.");
      event.target.value = "";
      return;
    }

    setReceipt(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!bookingId) {
      setError("Please select an approved booking.");
      return;
    }

    if (!billingMonth) {
      setError("Please select a billing month.");
      return;
    }

    const paymentAmount = Number(amount);

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      setError("Please enter a valid payment amount.");
      return;
    }

    if (!receipt) {
      setError("Please upload your payment receipt.");
      return;
    }

    if (paymentAmount > remainingAmount - pendingAmount) {
      setError(
        "Your amount exceeds the available amount after pending submissions."
      );
      return;
    }

    try {
      setSubmitting(true);

      const formData = new FormData();

      formData.append("bookingId", bookingId);
      formData.append("billingMonth", billingMonth);
      formData.append("amount", paymentAmount);
      formData.append("receipt", receipt);

      const response = await submitTenantPayment(formData);

      setSuccess(
        response.message ||
          "Payment submitted. Waiting for owner verification."
      );

      setAmount("");
      setReceipt(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await fetchData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Payment submission failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="dashboard-page">Loading payments...</div>;
  }

  return (
    <div className="dashboard-page tenant-payments">
      <div className="page-header">
        <div>
          <h2>Payments</h2>
          <p>Manage your monthly rent and payment receipts.</p>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {bookings.length === 0 ? (
        <div className="empty-state">
          <h3>No approved booking found</h3>
          <p>
            You can submit rent payments after your booking is approved.
          </p>
        </div>
      ) : (
        <>
          {/* Booking and billing month selection */}
          <div className="payment-form-card">
            <div className="form-group">
              <label>Select PG / Room</label>

              <select
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
              >
                {bookings.map((booking) => (
                  <option key={booking._id} value={booking._id}>
                    {booking.pgId?.name || "PG"} - Room{" "}
                    {booking.roomId?.roomNumber || "N/A"}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Billing Month</label>

              <input
                type="month"
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
              />
            </div>
          </div>

          {/* Monthly payment summary */}
          <div className="payment-summary">
            <div className="payment-summary-card">
              <span>Monthly Rent</span>
              <h3>{formatCurrency(monthlyRent)}</h3>
            </div>

            <div className="payment-summary-card">
              <span>Approved Amount</span>
              <h3>{formatCurrency(approvedAmount)}</h3>
            </div>

            <div className="payment-summary-card">
              <span>Pending Amount</span>
              <h3>{formatCurrency(pendingAmount)}</h3>
            </div>

            <div className="payment-summary-card">
              <span>Remaining Due</span>
              <h3>{formatCurrency(remainingAmount)}</h3>
            </div>
          </div>

          <div className="payment-status-card">
            <span
              className={`payment-status ${
                accountStatus === "paid"
                  ? "approved"
                  : accountStatus === "partially_paid"
                  ? "pending"
                  : "rejected"
              }`}
            >
              {accountStatus === "paid"
                ? "No dues remaining"
                : accountStatus === "partially_paid"
                ? "Partially paid"
                : "Unpaid"}
            </span>

            <p>
              {accountStatus === "paid"
                ? "Your monthly rent has been fully verified by the owner."
                : `${formatCurrency(remainingAmount)} remaining for this month.`}
            </p>

            <div className="payment-progress">
              <div
                className="payment-progress-fill"
                style={{
                  width: `${
                    monthlyRent > 0
                      ? Math.min(
                          100,
                          (approvedAmount / monthlyRent) * 100
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
            <small>
              {formatCurrency(approvedAmount)} of{" "}
              {formatCurrency(monthlyRent)} approved
            </small>
          </div>

          {/* Submit payment */}
          <div className="payment-form-card">
            <h3>Submit a Payment</h3>
            <p>Upload your receipt for owner verification.</p>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Amount (₹)</label>

                <input
                  type="number"
                  min="1"
                  max={Math.max(0, remainingAmount - pendingAmount)}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter payment amount"
                  required
                />

                <small>
                  Available after pending submissions:{" "}
                  {formatCurrency(
                    Math.max(0, remainingAmount - pendingAmount)
                  )}
                </small>
              </div>

              <div className="form-group">
                <label>Upload Receipt</label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handleReceiptChange}
                  required
                />

                <small>JPG or PNG · Maximum 2 MB</small>
              </div>

              <button
                type="submit"
                disabled={submitting || remainingAmount - pendingAmount <= 0}
              >
                {submitting ? "Submitting..." : "Submit Payment"}
              </button>
            </form>
          </div>

          {/* Payment history */}
          <div className="payment-history-card">
            <h3>Payment History</h3>

            {filteredPayments.length === 0 ? (
              <p>No payment submissions for this billing month.</p>
            ) : (
              <div className="payment-history-list">
                {filteredPayments.map((payment) => (
                  <div
                    className="payment-history-item"
                    key={payment._id}
                  >
                    <div>
                      <h4>{formatCurrency(payment.amount)}</h4>
                      <p>
                        Submitted:{" "}
                        {new Date(payment.createdAt).toLocaleDateString(
                          "en-IN"
                        )}
                      </p>

                      {payment.ownerResponse && (
                        <p className="owner-response">
                          Owner response: {payment.ownerResponse}
                        </p>
                      )}
                    </div>

                    <span
                      className={`payment-status ${payment.status}`}
                    >
                      {payment.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default TenantPayments;