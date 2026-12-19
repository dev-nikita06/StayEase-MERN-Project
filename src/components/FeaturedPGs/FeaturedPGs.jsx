
import { useEffect, useState } from "react";
import { getPGs, getMediaUrl } from "../../services/pgService";
import "./FeaturedPGs.css";
import { useNavigate } from "react-router-dom";
function FeaturedPGs() {
  const [pgs, setPgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unavailableImages, setUnavailableImages] = useState({});
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchFeaturedPGs() {
      try {
        const data = await getPGs();
        setPgs(
          Array.isArray(data?.pgs)
            ? data.pgs
                .filter(
                  (pg) => pg && typeof pg === "object" && !Array.isArray(pg)
                )
                .slice(0, 4)
            : []
        );
      } catch (err) {
        console.error("Failed to fetch PGs:", err);
        setError("Unable to load PG listings.");
      } finally {
        setLoading(false);
      }
    }

    fetchFeaturedPGs();
  }, []);

  return (
    <section className="featured-section" id="featured-pgs">
      <div className="featured-heading">
        <div>
          <p className="featured-label">HANDPICKED FOR YOU</p>
          <h2>Featured PGs</h2>
          <p>Discover comfortable stays that feel like home.</p>
        </div>
      </div>

      {loading ? (
        <p className="featured-message">Loading PGs...</p>
      ) : error ? (
        <p className="featured-message">{error}</p>
      ) : pgs.length === 0 ? (
        <p className="featured-message">No PG listings available yet.</p>
      ) : (
        <div className="featured-grid">
          {pgs.map((pg, index) => {
            const addr = pg.address;
            const addressParts =
              addr && typeof addr === "object" && !Array.isArray(addr)
                ? [addr.street, addr.city, addr.state, addr.pincode]
                : [];
            const address =
              typeof addr === "string"
                ? addr.trim()
                : addressParts
                    .filter(
                      (part) =>
                        (typeof part === "string" ||
                          typeof part === "number") &&
                        String(part).trim() !== ""
                    )
                    .map((part) => String(part).trim())
                    .join(", ");
            const name =
              typeof pg.name === "string" && pg.name.trim()
                ? pg.name.trim()
                : "Unnamed PG";

            const image = getMediaUrl(
  pg.image ||
  (Array.isArray(pg.images) ? pg.images[0] : "")
);
            const showImage = image && !unavailableImages[pg._id];
         
            return (
              <article
                className="featured-card"
                key={pg._id || `${name}-${index}`}
              >
                <div className="featured-image">
                  {showImage ? (
                    <img
                      src={image}
                      alt={name}
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setUnavailableImages((previous) => ({
                          ...previous,
                          [pg._id]: true,
                        }))
                      }
                    />
                  ) : (
                    <div className="image-placeholder">
                      <span>StayEase</span>
                    </div>
                  )}

                  {pg.isFeatured && (
                    <span className="featured-badge">Featured</span>
                  )}

                  {pg.isVerified && (
                    <span className="verified-badge">
                      ✓ Verified
                    </span>
                  )}
                </div>

                <div className="featured-card-content">
                  <h3>{name}</h3>

                  <p className="featured-location">
                    <span aria-hidden="true">⌖</span>{" "}
                    {address || "Address not available"}
                  </p>

                  <p className="featured-description">
                    {typeof pg.description === "string" &&
                    pg.description.trim()
                      ? pg.description
                      : "Description unavailable."}
                  </p>

                  {Array.isArray(pg.amenities) &&
                    pg.amenities.length > 0 && (
                      <div className="featured-amenities">
                        {pg.amenities
                          .filter((item) => typeof item === "string")
                          .slice(0, 3)
                          .map((amenity, index) => (
                            <span key={`${amenity}-${index}`}>{amenity}</span>
                          ))}
                      </div>
                    )}

                  <div className="featured-card-footer">
                    <p className="featured-rent">
                      {pg.rent != null && pg.rent !== "" &&
                      Number.isFinite(Number(pg.rent)) ? (
                        <>
                          ₹{Number(pg.rent).toLocaleString("en-IN")}
                          <span>/month</span>
                        </>
                      ) : (
                        "Rent unavailable"
                      )}
                    </p>

                    <button
                      type="button"
                      className="featured-details-btn"
                       onClick={() => navigate(`/pg/${pg._id}`)}
                    >
  View Details
</button> 

                  
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="featured-view-all">
        <button
          type="button"
          className="view-all-btn"
          onClick={() => navigate("/listings")}
        >
          View All PGs →
        </button>
      </div>
    </section>
  );
}

export default FeaturedPGs;
