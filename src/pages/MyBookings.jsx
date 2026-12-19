
import { useEffect, useState } from "react";
import { getMyBookings } from "../services/bookingService";
import { cancelBooking } from "../services/bookingService";

function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  const handleCancelBooking = async (bookingId) => {
  const confirmed = window.confirm(
    "Are you sure you want to cancel this booking?"
  );

  if (!confirmed) return;

  try {
    setCancellingId(bookingId);

    await cancelBooking(bookingId);

    // Remove the cancelled booking from the current list
    setBookings((prevBookings) =>
      prevBookings.map((booking) =>
        booking._id === bookingId
          ? { ...booking, status: "cancelled" }
          : booking
      )
    );

  } catch (error) {
    setError(
      error.response?.data?.message ||
        "Failed to cancel booking"
    );
  } finally {
    setCancellingId(null);
  }
};

  useEffect(() => {
    let ignore = false;

    const loadBookings = async () => {
      try {
        const data = await getMyBookings();

        if (!ignore) {
          setBookings(data.bookings || []);
          setError("");
        }
      } catch (error) {
        if (!ignore) {
          setError(
            error.response?.data?.message ||
              "Failed to load your bookings"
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

  if (loading) return <p>Loading your bookings...</p>;

  return (
    <div className="my-bookings-page">
      <h2>My Bookings</h2>
      <p>Track your PG booking requests and their status.</p>

      {error && <p className="error-message">{error}</p>}

      {bookings.length === 0 ? (
        <p>You haven't made any booking requests yet.</p>
      ) : (
        <div className="my-bookings-list">
          {bookings.map((booking) => (
            <div className="my-booking-card" key={booking._id}>
              <h3>{booking.pgId?.name || "PG Name"}</h3>

              <p>
                Room: {booking.roomId?.roomNumber || "N/A"}
              </p>

              <p>
                Room Type: {booking.roomId?.roomType || "N/A"}
              </p>

              <p>Monthly Rent: ₹{booking.monthlyRent}</p>

              <p>
                Move-in Date:{" "}
                {new Date(booking.moveInDate).toLocaleDateString()}
              </p>

              <span className={`booking-status ${booking.status}`}>
                {booking.status}
              </span>

              {booking.status === "pending" && (
  <button
    className="cancel-booking-btn"
    onClick={() => handleCancelBooking(booking._id)}
    disabled={cancellingId === booking._id}
  >
    {cancellingId === booking._id
      ? "Cancelling..."
      : "Cancel Booking"}
  </button>
)}



              {booking.ownerResponse && (
                <p>Owner Response: {booking.ownerResponse}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default MyBookings;
