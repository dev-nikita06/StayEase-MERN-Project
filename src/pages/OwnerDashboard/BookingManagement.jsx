
import { useEffect, useState } from "react";
import {
  getOwnerBookings,
  updateBookingStatus,
} from "../../services/bookingService";

import "./DashboardPages.css";

function BookingManagement() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const fetchBookings = async () => {
    try {
      const data = await getOwnerBookings();
      setBookings(data.bookings || []);
    } catch (error) {
      setError(
        error.response?.data?.message ||
        "Failed to fetch booking requests"
      );
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
  let ignore = false;

  const loadBookings = async () => {
    try {
      const data = await getOwnerBookings();

      if (!ignore) {
        setBookings(data.bookings || []);
        setError("");
      }
    } catch (error) {
      if (!ignore) {
        setError(
          error.response?.data?.message ||
          "Failed to fetch booking requests"
        );
      }
    } finally {
      if (!ignore) {
        setLoading(false);
      }
    }
  };

  loadBookings();

  return () => {
    ignore = true;
  };
}, []);

 
  const handleBookingAction = async (bookingId, status) => {
    try {
      setUpdatingId(bookingId);
      setError("");

      await updateBookingStatus(bookingId, status);

      await fetchBookings();
    } catch (error) {
      setError(
        error.response?.data?.message ||
        "Failed to update booking status"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) return <p>Loading booking requests...</p>;

  return (
    <div className="dashboard-page">
      <h2>Booking Management</h2>
      <p>Review and manage tenant booking requests.</p>

      {error && <p className="error-message">{error}</p>}

      {bookings.length === 0 ? (
        <p className="empty-message">
          No booking requests found.
        </p>
      ) : (
        <div className="dashboard-table-wrapper">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Tenant</th>
                <th>PG</th>
                <th>Room</th>
                <th>Monthly Rent</th>
                <th>Move-in Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {bookings.map((booking) => (
                <tr key={booking._id}>
                  <td>{booking.tenantId?.name || "Unknown"}</td>
                  <td>{booking.pgId?.name || "Unknown"}</td>
                  <td>{booking.roomId?.roomNumber || "Unknown"}</td>
                  <td>₹{booking.monthlyRent}</td>
                  <td>
                    {new Date(booking.moveInDate).toLocaleDateString()}
                  </td>

                  <td>
                    <span className={`booking-status ${booking.status}`}>
                      {booking.status}
                    </span>
                  </td>

                  <td>
                    {booking.status === "pending" ? (
                      <div className="booking-actions">
                        <button
                          className="approve-btn"
                          disabled={updatingId === booking._id}
                          onClick={() =>
                            handleBookingAction(booking._id, "approved")
                          }
                        >
                          Approve
                        </button>

                        <button
                          className="reject-btn"
                          disabled={updatingId === booking._id}
                          onClick={() =>
                            handleBookingAction(booking._id, "rejected")
                          }
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="action-completed">
                        No action needed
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
  );
}

export default BookingManagement;
