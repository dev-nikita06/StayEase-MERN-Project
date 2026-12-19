
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMediaUrl, getPGs } from "../services/pgService";
import "./PGListings.css";

function PGListings() {
  const [pgs, setPgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unavailableImages, setUnavailableImages] = useState({});

  // Search and filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [maxRent, setMaxRent] = useState("");
  const [selectedCity, setSelectedCity] = useState("");

  // Get unique cities from PG listings
  const cities = [
    ...new Set(
      pgs
        .map((pg) =>
          typeof pg.address === "object" && pg.address !== null
            ? pg.address.city
            : ""
        )
        .filter((city) => typeof city === "string" && city.trim())
        .map((city) => city.trim())
    ),
  ];

  // Fetch PG listings
  useEffect(() => {
    async function fetchPGs() {
      try {
        const data = await getPGs();

        const validPGs = Array.isArray(data?.pgs)
          ? data.pgs.filter(
              (pg) =>
                pg &&
                typeof pg === "object" &&
                !Array.isArray(pg)
            )
          : [];

        setPgs(validPGs);
      } catch (err) {
        console.error("Error fetching PG listings:", err);
        setError("Unable to load PG listings. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    fetchPGs();
  }, []);

  // Filter PGs by search, city and maximum rent
  const filteredPGs = pgs.filter((pg) => {
    const address = pg.address;

    const addressText =
      typeof address === "string"
        ? address
        : address &&
            typeof address === "object" &&
            !Array.isArray(address)
          ? [
              address.street,
              address.city,
              address.state,
              address.pincode,
            ]
              .filter(Boolean)
              .join(" ")
          : "";

    const searchableText = [
      pg.name,
      addressText,
      pg.description,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchableText.includes(
      searchTerm.trim().toLowerCase()
    );

    const matchesCity =
      !selectedCity ||
      (typeof address === "object" &&
        address !== null &&
        typeof address.city === "string" &&
        address.city.toLowerCase() === selectedCity.toLowerCase());

    const rent = Number(pg.rent);

    const matchesRent =
      !maxRent ||
      (Number.isFinite(rent) && rent <= Number(maxRent));

    return matchesSearch && matchesCity && matchesRent;
  });

  // Reset all filters
  const clearFilters = () => {
    setSearchTerm("");
    setSelectedCity("");
    setMaxRent("");
  };

  if (loading) {
    return (
      <p className="pg-message">
        Loading PG listings...
      </p>
    );
  }

  if (error) {
    return (
      <p className="pg-message pg-error">
        {error}
      </p>
    );
  }

  return (
    <main id="listings" className="pg-listings">
      <div className="pg-listings-header">
        <span className="pg-eyebrow">FIND YOUR SPACE</span>

        <h1>Find Your Perfect PG</h1>

        <p>
          Explore comfortable and affordable accommodation
          for your next stay.
        </p>
      </div>

      {/* Search and Filter Section */}
      <div className="pg-filter-bar">
        <div className="pg-search-box">
          <span className="search-icon">⌕</span>

          <input
            type="text"
            placeholder="Search PG name or location..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>

        {/* City Filter */}
        <select
          className="pg-rent-select"
          value={selectedCity}
          onChange={(event) => setSelectedCity(event.target.value)}
        >
          <option value="">All Cities</option>

          {cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>

        {/* Maximum Rent Filter */}
        <select
          className="pg-rent-select"
          value={maxRent}
          onChange={(event) => setMaxRent(event.target.value)}
        >
          <option value="">Any Budget</option>
          <option value="5000">Under ₹5,000</option>
          <option value="7000">Under ₹7,000</option>
          <option value="10000">Under ₹10,000</option>
          <option value="15000">Under ₹15,000</option>
        </select>

        <button
          type="button"
          className="pg-clear-btn"
          onClick={clearFilters}
        >
          Clear Filters
        </button>
      </div>

      {/* Results Count */}
      <div className="pg-results-count">
        Showing {filteredPGs.length} of {pgs.length} PG listings
      </div>

      {/* PG Cards */}
      {filteredPGs.length === 0 ? (
        <div className="pg-message">
          <h3>No PGs found!</h3>
          <p>Try changing your search or rent filter.</p>

          <button
            type="button"
            className="pg-clear-btn"
            onClick={clearFilters}
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="pg-grid">
          {filteredPGs.map((pg) => {
            const address = pg.address;

            const addressText =
              typeof address === "string"
                ? address
                : address &&
                    typeof address === "object" &&
                    !Array.isArray(address)
                  ? [
                      address.street,
                      address.city,
                      address.state,
                      address.pincode,
                    ]
                      .filter(Boolean)
                      .join(", ")
                  : "Address not available";

            const name =
              typeof pg.name === "string" && pg.name.trim()
                ? pg.name.trim()
                : "Unnamed PG";

            const rent =
              pg.rent !== null &&
              pg.rent !== undefined &&
              pg.rent !== "" &&
              Number.isFinite(Number(pg.rent))
                ? Number(pg.rent).toLocaleString("en-IN")
                : null;

            const image = getMediaUrl(
              pg.image ||
              (Array.isArray(pg.images) ? pg.images[0] : "")
            );
            const showImage = image && !unavailableImages[pg._id];

            return (
              <article className="pg-card" key={pg._id}>
                <div className="pg-image">
                  {showImage ? (
                    <img
                      src={image}
                      alt={name}
                      onError={() =>
                        setUnavailableImages((previous) => ({
                          ...previous,
                          [pg._id]: true,
                        }))
                      }
                    />
                  ) : (
                    <div className="pg-no-image">
                      No image available
                    </div>
                  )}

                  <div className="pg-badges">
                    {pg.isFeatured && (
                      <span className="pg-badge featured">
                        Featured
                      </span>
                    )}

                    {pg.isVerified && (
                      <span className="pg-badge verified">
                        Verified
                      </span>
                    )}
                  </div>
                </div>

                <div className="pg-info">
                  <h2>{name}</h2>

                  <p className="pg-location">
                    📍 {addressText}
                  </p>

                  <p className="pg-description">
                    {pg.description ||
                      "A comfortable place to stay."}
                  </p>

                  {Array.isArray(pg.amenities) &&
                    pg.amenities.length > 0 && (
                      <div className="pg-amenities">
                        {pg.amenities.slice(0, 3).map((amenity, index) => (
                          <span key={`${amenity}-${index}`}>
                            {amenity}
                          </span>
                        ))}
                      </div>
                    )}

                  <div className="pg-card-footer">
                    <div className="pg-rent">
                      <strong>
                        {rent ? `₹${rent}` : "Rent unavailable"}
                      </strong>
                      {rent && <span>/ month</span>}
                    </div>

                    <Link
                      to={`/pg/${pg._id}`}
                      className="pg-details-btn"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

export default PGListings;
