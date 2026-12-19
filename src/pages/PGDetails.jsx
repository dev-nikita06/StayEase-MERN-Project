
import { useEffect, useState } from "react";
import {
  Link,
  useParams,
  useNavigate,
} from "react-router-dom";

import { getMediaUrl, getPGById } from "../services/pgService";
import { createBooking } from "../services/bookingService";
import { useAuth } from "../context/AuthContext";

import "./PGDetails.css";

function PGDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [pg, setPg] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [selectedImage, setSelectedImage] = useState("");
  const [unavailableImages, setUnavailableImages] = useState({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Booking states
  const [selectedBed, setSelectedBed] = useState(null);
  const [moveInDate, setMoveInDate] = useState("");
  const [bookingMessage, setBookingMessage] = useState("");

  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [showFoodMenu, setShowFoodMenu] = useState(false);

  // Fetch PG details
  useEffect(() => {
    async function fetchPG() {
      try {
        setLoading(true);
        setError("");

        const data = await getPGById(id);
        const pgData = data.pg;

        setPg(pgData);
        setRooms(data.rooms || []);

        const coverImage = getMediaUrl(pgData.image);
        const images = Array.isArray(pgData.images)
          ? pgData.images.filter(Boolean).map(getMediaUrl)
          : [];
        setSelectedImage(coverImage || images[0] || "");
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Unable to load PG details."
        );
      } finally {
        setLoading(false);
      }
    }

    fetchPG();
  }, [id]);

  // Submit booking request
  async function handleBookingSubmit(event) {
    event.preventDefault();

    if (!selectedBed) {
      setBookingError("Please select a bed first.");
      return;
    }

    if (!moveInDate) {
      setBookingError("Please select a move-in date.");
      return;
    }

    if (!user || user.role !== "tenant") {
      navigate("/login");
      return;
    }

    try {
      setBookingLoading(true);
      setBookingError("");
      setBookingSuccess("");

      const bookingData = {
        pgId: pg._id,
        roomId: selectedBed.roomId,
        bedId: selectedBed.bedId,
        moveInDate,
        message: bookingMessage.trim(),
      };
      console.log("Selected bed ID:", selectedBed.bedId);
console.log("Booking data:", bookingData);

      console.log("Submitting booking:", bookingData);

      const result = await createBooking(bookingData);

      console.log("Booking API response:", result);

      setBookingSuccess(
        "Your booking request has been submitted successfully!"
      );

      setSelectedBed(null);
      setMoveInDate("");
      setBookingMessage("");

      // Refresh room availability
      try {
        const updatedData = await getPGById(id);
        setRooms(updatedData.rooms || []);
      } catch (refreshError) {
        console.error(
          "Booking created, but room refresh failed:",
          refreshError
        );
      }
    } catch (err) {
      console.error(
        "Booking submission failed:",
        err.response?.data || err
      );

      setBookingError(
        err.response?.data?.message ||
          "Unable to submit booking request. Please try again."
      );
    } finally {
      setBookingLoading(false);
    }
  }

  // Loading state
  if (loading) {
    return <p className="pg-loading">Loading PG details...</p>;
  }

  // Error state
  if (error || !pg) {
    return (
      <main className="pg-error">
        <p>{error || "PG not found."}</p>
        <Link to="/">Back to Home</Link>
      </main>
    );
  }

  // Prepare PG information
  const images = Array.isArray(pg.images)
    ? pg.images.filter(Boolean).map(getMediaUrl)
    : [];

  const coverImage = getMediaUrl(pg.image);
  const galleryImages = [
    ...new Set(
      [coverImage, ...images].filter(Boolean)
    ),
  ];
  const visibleGalleryImages = galleryImages.filter(
    (image) => !unavailableImages[image]
  );
  const roomPhotos = (room) => {
    const cover = getMediaUrl(room.image);
    const photos = Array.isArray(room.images)
      ? room.images.map(getMediaUrl)
      : [];
    return [...new Set([cover, ...photos].filter(Boolean))];
  };

  const amenities = Array.isArray(pg.amenities)
    ? pg.amenities
    : [];

  const rules = Array.isArray(pg.rules)
    ? pg.rules
    : [];

  return (
    <main className="pg-details">
      <div className="pg-details-container">

        {/* Back Navigation */}
        <Link to="/" className="back-link">
          ← Back to Home
        </Link>

        {/* Image Gallery */}
        <section className="pg-gallery">
          <div className="pg-main-image">
            {selectedImage && !unavailableImages[selectedImage] ? (
              <img
                src={selectedImage}
                alt={`${pg.name} - Main view`}
                onError={() => {
                  setUnavailableImages((previous) => ({
                    ...previous,
                    [selectedImage]: true,
                  }));
                  const fallbackImage = visibleGalleryImages.find(
                    (image) => image !== selectedImage
                  );
                  setSelectedImage(fallbackImage || "");
                }}
              />
            ) : (
              <div className="no-image">
                <span>No PG images available</span>
              </div>
            )}
          </div>

          {visibleGalleryImages.length > 1 && (
            <div className="pg-thumbnails">
              {visibleGalleryImages.map((image, index) => (
                <button
                  type="button"
                  key={`${image}-${index}`}
                  className={
                    selectedImage === image
                      ? "thumbnail active"
                      : "thumbnail"
                  }
                  onClick={() => setSelectedImage(image)}
                  aria-label={`View image ${index + 1}`}
                >
                  <img
                    src={image}
                    alt={`${pg.name} - View ${index + 1}`}
                    onError={() =>
                      setUnavailableImages((previous) => ({
                        ...previous,
                        [image]: true,
                      }))
                    }
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* PG Heading */}
        <section className="pg-heading">
          <div>
            <h1>{pg.name}</h1>

            <p className="pg-location">
              {[
                pg.address?.city,
                pg.address?.state,
              ]
                .filter(Boolean)
                .join(", ") || "Location unavailable"}
            </p>
          </div>

          <h2>
            {pg.rent != null
              ? `₹${Number(pg.rent).toLocaleString("en-IN")} / month`
              : "Rent unavailable"}
          </h2>
        </section>

        {/* Address */}
        <section className="pg-section">
          <h2>PG Address</h2>

          <p>
            <strong>Street:</strong>{" "}
            {pg.address?.street || "Not available"}
          </p>

          <p>
            <strong>City:</strong>{" "}
            {pg.address?.city || "Not available"}
          </p>

          <p>
            <strong>State:</strong>{" "}
            {pg.address?.state || "Not available"}
          </p>

          <p>
            <strong>Pincode:</strong>{" "}
            {pg.address?.pincode || "Not available"}
          </p>
        </section>

        {/* Description */}
        <section className="pg-section">
          <h2>About This PG</h2>
          <p>
            {pg.description?.trim() ||
              "Description unavailable."}
          </p>
        </section>

        {/* Amenities */}
        <section className="pg-section">
          <h2>Amenities</h2>

          {amenities.length > 0 ? (
            <div className="pg-tag-list">
              {amenities.map((item, index) => (
                <span className="pg-tag" key={index}>
                  {item}
                </span>
              ))}
            </div>
          ) : (
            <p>No amenities listed.</p>
          )}
        </section>

        {/* Room Availability and Booking */}
        <section className="pg-section">
          <h2>Available Rooms</h2>

          {bookingSuccess && (
            <p className="booking-success">
              {bookingSuccess}
            </p>
          )}

          {bookingError && (
            <p className="booking-error">
              {bookingError}
            </p>
          )}

          {rooms.length > 0 ? (
            <div className="rooms-grid">
              {rooms.map((room) => {
                const beds = room.beds || [];

                const availableBeds = beds.filter(
                  (bed) => bed.status === "available"
                );

                return (
                  <div className="room-card" key={room._id}>
                    {roomPhotos(room).length > 0 ? (
                      <div className="room-public-gallery">
                        {roomPhotos(room).map((photo, index) =>
                          unavailableImages[photo] ? null : (
                            <img
                              className={index === 0 ? "room-public-cover" : ""}
                              key={`${photo}-${index}`}
                              src={photo}
                              alt={`Room ${room.roomNumber} photo ${index + 1}`}
                              onError={() =>
                                setUnavailableImages((previous) => ({
                                  ...previous,
                                  [photo]: true,
                                }))
                              }
                            />
                          )
                        )}
                        {roomPhotos(room).every(
                          (photo) => unavailableImages[photo]
                        ) && (
                          <div className="room-public-placeholder">
                            No room photos available
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="room-public-placeholder">
                        No room photos available
                      </div>
                    )}
                    <div className="room-card-header">
                      <h3>Room {room.roomNumber}</h3>

                      <span
                        className={
                          availableBeds.length > 0
                            ? "room-status available"
                            : "room-status full"
                        }
                      >
                        {availableBeds.length > 0
                          ? "Available"
                          : "Full"}
                      </span>
                    </div>

                    <p>
                      <strong>Sharing Type:</strong>{" "}
                      {room.roomType || "Not specified"}
                    </p>

                    <p>
                      <strong>Total Beds:</strong>{" "}
                      {beds.length}
                    </p>

                    <p>
                      <strong>Available Beds:</strong>{" "}
                      {availableBeds.length}
                    </p>

                    <h3 className="room-rent">
                      ₹
                      {Number(room.rent || 0).toLocaleString("en-IN")}
                      <span> / month</span>
                    </h3>

                    {/* Individual Beds */}
                    <div className="bed-list">
                      {beds.map((bed) => (
                        <div
                          className="bed-item"
                          key={bed._id}
                        >
                          <div>
                            <strong>
                              Bed {bed.bedNumber}
                            </strong>

                            <span
                              className={`bed-status ${bed.status}`}
                            >
                              {bed.status}
                            </span>
                          </div>

                          {bed.status === "available" && (
                            <button
                              type="button"
                              className="booking-request-btn"
                              onClick={() => {
                                if (
                                  !user ||
                                  user.role !== "tenant"
                                ) {
                                  navigate("/login");
                                  return;
                                }

                                setBookingError("");
                                setBookingSuccess("");

                                setSelectedBed({
                                  roomId: room._id,
                                  bedId: bed._id,
                                  roomNumber: room.roomNumber,
                                  bedNumber: bed.bedNumber,
                                });
                              }}
                            >
                              Request Booking
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Booking Form */}
                    {selectedBed?.roomId === room._id && (
                      <form
                        className="booking-request-form"
                        onSubmit={handleBookingSubmit}
                      >
                        {bookingError && (
  <p className="booking-error">
    {bookingError}
  </p>
)}
                        <h3>
                          Request Bed {selectedBed.bedNumber}
                        </h3>

                        <label htmlFor="moveInDate">
                          Move-in Date
                        </label>

                        <input
                          id="moveInDate"
                          type="date"
                          value={moveInDate}
                          min={new Date().toLocaleDateString("en-CA")}
                          onChange={(e) =>
                            setMoveInDate(e.target.value)
                          }
                          required
                        />

                        <label htmlFor="bookingMessage">
                          Message to PG Owner
                        </label>

                        <textarea
                          id="bookingMessage"
                          value={bookingMessage}
                          onChange={(e) =>
                            setBookingMessage(e.target.value)
                          }
                          placeholder="Hello, I am interested in booking this bed..."
                          rows="4"
                        />

                        <button
                          type="submit"
                          className="booking-submit-btn"
                          disabled={bookingLoading}
                        >
                          {bookingLoading
                            ? "Submitting..."
                            : "Submit Booking Request"}
                        </button>

                        <button
                          type="button"
                          className="booking-cancel-btn"
                          disabled={bookingLoading}
                          onClick={() => {
                            setSelectedBed(null);
                            setBookingError("");
                          }}
                        >
                          Cancel
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p>
              No rooms have been added to this PG yet.
            </p>
          )}
        </section>

        {/* PG Rules */}
        <section className="pg-section">
          <h2>PG Rules</h2>

          {rules.length > 0 ? (
            <ul className="pg-list">
              {rules.map((rule, index) => (
                <li key={index}>{rule}</li>
              ))}
            </ul>
          ) : (
            <p>No rules listed.</p>
          )}
        </section>

        {/* Food Menu Section */}
        <section className="food-menu-section">
  <h2>Food Menu</h2>

  {pg.foodMenu ? (
    <button
      className="receipt-link"
      onClick={() => setShowFoodMenu(true)}
    >
      View Food Menu
    </button>
  ) : (
    <p>Food menu has not been uploaded yet.</p>
  )}

  {showFoodMenu && (
    <div className="receipt-preview">
      <div className="receipt-preview-content">
        <button
          className="receipt-close"
          onClick={() => setShowFoodMenu(false)}
        >
          ✕
        </button>

        <h3>Food Menu</h3>

        <img
          src={getMediaUrl(pg.foodMenu)}
          alt="PG Food Menu"
          className="food-menu-image"
        />
      </div>
    </div>
  )}
</section>

     

      </div>
    </main>
  );
}

export default PGDetails;
