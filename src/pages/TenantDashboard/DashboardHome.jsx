
import { useEffect, useState } from "react";
import { getMyBookings } from "../../services/bookingService";
import { getMyDocumentationStatus } from "../../services/documentationService";

function DashboardHome() {
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [documentationVerified, setDocumentationVerified] = useState(false);

  useEffect(() => {
    const fetchBooking = async () => {
      try {
        const data = await getMyBookings();
        const documentation = await getMyDocumentationStatus();

        const approvedBooking = data.bookings?.find(
          (item) => item.status === "approved"
        );

        setBooking(approvedBooking || null);
        setDocumentationVerified(documentation.status === "verified");
      } catch (error) {
        setError(
          error.response?.data?.message ||
            "Unable to load your PG information."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchBooking();
  }, []);

  if (loading) {
    return <p>Loading your stay information...</p>;
  }

  if (error) {
    return <p>{error}</p>;
  }

  return (
    <div className="dashboard-home">
      <h2>Welcome to StayEase!</h2>
      <p>
        Manage your PG bookings and stay information
        from one place.
      </p>

      {documentationVerified && (
        <div className="documentation-status verified">
          Congratulations! Your documents have been verified successfully. Your
          StayEase tenant dashboard is now fully accessible.
        </div>
      )}

      <div className="tenant-welcome-card">
        <h3>Your Stay, Simplified.</h3>
        <p>
          Track your booking requests, read PG notices,
          and communicate with your PG owner.
        </p>
      </div>

      <section className="tenant-pg-rules">
        <h3>Your PG Rules</h3>

        {booking ? (
          <>
            <h4>{booking.pgId?.name}</h4>

            {booking.pgId?.rules?.length > 0 ? (
              <ul>
                {booking.pgId.rules.map((rule, index) => (
                  <li key={index}>{rule}</li>
                ))}
              </ul>
            ) : (
              <p>No PG rules have been added yet.</p>
            )}
          </>
        ) : (
          <p>
            PG rules will appear here once your booking
            is approved.
          </p>
        )}
      </section>
    </div>
  );
}

export default DashboardHome;
