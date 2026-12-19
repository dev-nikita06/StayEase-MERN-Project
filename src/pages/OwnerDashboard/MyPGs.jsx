
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";

import {
  getOwnerPGs,
  getMediaUrl,
  updatePGRules,
  uploadPGImages,
  setPGCoverImage,
  deletePGImage,
} from "../../services/pgService";

import "./DashboardLayout.css";

function MyPGs() {
  const navigate = useNavigate();

  // =====================================
  // PG Listings States
  // =====================================
  const [pgs, setPgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // =====================================
  // Rules Editor States
  // =====================================
  const [selectedPG, setSelectedPG] = useState(null);
  const [rules, setRules] = useState([]);
  const [newRule, setNewRule] = useState("");
  const [savingRules, setSavingRules] = useState(false);
  const [rulesMessage, setRulesMessage] = useState("");

  // =====================================
  // PG Photo Manager States
  // =====================================
  const [selectedPhotoPG, setSelectedPhotoPG] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [photoMessage, setPhotoMessage] = useState("");
  const [photoAction, setPhotoAction] = useState("");

  // =====================================
  // Fetch Owner's PG Listings
  // =====================================
  useEffect(() => {
    const fetchPGs = async () => {
      try {
        const data = await getOwnerPGs();

        setPgs(Array.isArray(data.pgs) ? data.pgs : []);
      } catch (error) {
        setError(
          error.response?.data?.message ||
            "Unable to load PG listings."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchPGs();
  }, []);

  // =====================================
  // Generate Selected Photo Previews
  // =====================================
 
  // =====================================
  // RULES MANAGEMENT
  // =====================================

  // Open Rules Editor
  const openRulesEditor = (pg) => {
    setSelectedPG(pg);
    setRules(Array.isArray(pg.rules) ? pg.rules : []);
    setNewRule("");
    setRulesMessage("");
  };

  // Add Rule
  const addRule = () => {
    const trimmedRule = newRule.trim();

    if (!trimmedRule) return;

    if (rules.length >= 30) {
      setRulesMessage("Maximum 30 rules are allowed.");
      return;
    }

    setRules([...rules, trimmedRule]);
    setNewRule("");
    setRulesMessage("");
  };

  // Delete Rule
  const deleteRule = (index) => {
    setRules(rules.filter((_, i) => i !== index));
  };

  // Edit Rule
  const editRule = (index, updatedRule) => {
    setRules(
      rules.map((rule, i) =>
        i === index ? updatedRule : rule
      )
    );
  };

  // Save Rules
  const saveRules = async () => {
    if (!selectedPG) return;

    try {
      setSavingRules(true);
      setRulesMessage("");

      const response = await updatePGRules(selectedPG._id, rules);
      const savedRules = Array.isArray(response.rules)
        ? response.rules
        : rules;

      setPgs((previousPGs) =>
        previousPGs.map((pg) =>
          pg._id === selectedPG._id
            ? { ...pg, rules: savedRules }
            : pg
        )
      );

      setRules(savedRules);
      setSelectedPG((previousPG) =>
        previousPG
          ? { ...previousPG, rules: savedRules }
          : previousPG
      );
      setRulesMessage(
        response.message || "Rules updated successfully!"
      );
    } catch (error) {
      setRulesMessage(
        error.response?.data?.message ||
          "Failed to update rules."
      );
    } finally {
      setSavingRules(false);
    }
  };
  const previewUrls = useMemo(
  () => selectedFiles.map((file) => URL.createObjectURL(file)),
  [selectedFiles]
);

useEffect(() => {
  return () => {
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
  };
}, [previewUrls]);

  // =====================================
  // PG PHOTO MANAGEMENT
  // =====================================

  // Open Photo Manager
  const openPhotoManager = (pg) => {
    setSelectedPhotoPG(pg);
    setSelectedFiles([]);
    setPhotoMessage("");
  };

  // Select Photos
  const handlePhotoSelection = (e) => {
    const files = Array.from(e.target.files || []);

    if (files.length > 10) {
      setPhotoMessage(
        "You can select a maximum of 10 photos at a time."
      );
      e.target.value = "";
      return;
    }

    const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];
    const invalidFile = files.find((file) => {
      const extension = file.name
        .slice(file.name.lastIndexOf("."))
        .toLowerCase();
      return (
        !allowedExtensions.includes(extension) ||
        (file.type &&
          !["image/jpeg", "image/png", "image/webp"].includes(file.type))
      );
    });

    if (invalidFile) {
      setPhotoMessage(
        "Only JPG, JPEG, PNG and WEBP images are allowed."
      );
      e.target.value = "";
      return;
    }

    const oversizedFile = files.find(
      (file) => file.size > 5 * 1024 * 1024
    );

    if (oversizedFile) {
      setPhotoMessage(
        "Each image must be 5 MB or smaller."
      );
      e.target.value = "";
      return;
    }

    setSelectedFiles(files);
    setPhotoMessage("");
    e.target.value = "";
  };

  // Upload Photos
  const handleUploadPhotos = async () => {
    if (!selectedPhotoPG || selectedFiles.length === 0) {
      setPhotoMessage("Please select at least one photo.");
      return;
    }

    try {
      setUploadingPhotos(true);
      setPhotoMessage("");

      const response = await uploadPGImages(
        selectedPhotoPG._id,
        selectedFiles
      );

      // Update PG listing state
      setPgs((previousPGs) =>
        previousPGs.map((pg) =>
          pg._id === selectedPhotoPG._id
            ? {
                ...pg,
                image: response.image,
                images: response.images,
              }
            : pg
        )
      );

      // Update selected PG state
      setSelectedPhotoPG((previousPG) => ({
        ...previousPG,
        image: response.image,
        images: response.images,
      }));

      setSelectedFiles([]);
      setPhotoMessage(response.message || "Photos uploaded successfully!");
    } catch (error) {
      setPhotoMessage(
        error.response?.data?.message ||
          "Unable to upload photos."
      );
    } finally {
      setUploadingPhotos(false);
    }
  };

  const updatePhotoState = (pgId, image, images) => {
    setPgs((previousPGs) =>
      previousPGs.map((pg) =>
        pg._id === pgId ? { ...pg, image, images } : pg
      )
    );
    setSelectedPhotoPG((previousPG) =>
      previousPG?._id === pgId
        ? { ...previousPG, image, images }
        : previousPG
    );
  };

  const handleSetCover = async (image) => {
    if (!selectedPhotoPG) return;
    try {
      setPhotoAction(image);
      setPhotoMessage("");
      const response = await setPGCoverImage(selectedPhotoPG._id, image);
      updatePhotoState(selectedPhotoPG._id, response.image, response.images);
      setPhotoMessage(response.message || "Cover photo updated.");
    } catch (error) {
      setPhotoMessage(
        error.response?.data?.message || "Unable to update cover photo."
      );
    } finally {
      setPhotoAction("");
    }
  };

  const handleDeletePhoto = async (image) => {
    if (!selectedPhotoPG) return;
    if (!window.confirm("Permanently delete this PG photo?")) return;
    try {
      setPhotoAction(image);
      setPhotoMessage("");
      const response = await deletePGImage(selectedPhotoPG._id, image);
      updatePhotoState(selectedPhotoPG._id, response.image, response.images);
      setPhotoMessage(response.message || "Photo deleted successfully.");
    } catch (error) {
      setPhotoMessage(
        error.response?.data?.message || "Unable to delete this photo."
      );
    } finally {
      setPhotoAction("");
    }
  };

  // =====================================
  // LOADING AND ERROR STATES
  // =====================================

  if (loading) {
    return (
      <p className="dashboard-message">
        Loading your PG listings...
      </p>
    );
  }

  if (error) {
    return (
      <p className="dashboard-error">
        {error}
      </p>
    );
  }

  // =====================================
  // MAIN JSX
  // =====================================

  return (
    <section>
      {/* Page Heading */}
      <div className="page-heading">
        <div>
          <h1>My PG Listings</h1>
          <p>View and manage your registered properties.</p>
        </div>

        <button
          className="primary-button"
          onClick={() => navigate("/owner/add-pg")}
        >
          + Add New PG
        </button>
      </div>

      {/* PG Cards */}
      {pgs.length === 0 ? (
        <div className="dashboard-empty">
          <h3>No PG listings yet</h3>
          <p>Add your first property to manage it here.</p>

          <button
            className="primary-button"
            onClick={() => navigate("/owner/add-pg")}
          >
            Add Your PG
          </button>
        </div>
      ) : (
        <div className="pg-card-grid">
          {pgs.map((pg) => (
            <article className="property-card" key={pg._id}>
              <div className="property-card-content">
                <div className="property-card-top">
                  <h2>{pg.name}</h2>

                  <span className="status-badge status-success">
                    {pg.status || "Listed"}
                  </span>
                </div>

                <p className="property-location">
                  <span>⌖</span>
                  {[
                    pg.address?.street,
                    pg.address?.city,
                    pg.address?.state,
                    pg.address?.pincode,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>

                <div className="property-rent">
                  ₹{Number(pg.rent).toLocaleString("en-IN")}
                  <span> / month</span>
                </div>

                {pg.description && (
                  <p className="property-description">
                    {pg.description}
                  </p>
                )}

                <div className="property-amenities">
                  {pg.amenities?.length > 0 ? (
                    pg.amenities.map((amenity) => (
                      <span key={amenity}>{amenity}</span>
                    ))
                  ) : (
                    <span>No amenities added</span>
                  )}
                </div>

                {/* PG Actions */}
                <div className="property-actions">
                  <button
                    className="outline-button"
                    onClick={() => navigate(`/pg/${pg._id}`)}
                  >
                    View Details
                  </button>

                  <button
                    className="primary-button"
                    onClick={() =>
                      navigate("/owner/dashboard/rooms")
                    }
                  >
                    Manage Rooms
                  </button>

                  <button
                    className="outline-button"
                    onClick={() => openRulesEditor(pg)}
                  >
                    Manage Rules
                  </button>

                  <button
                    className="outline-button"
                    onClick={() => openPhotoManager(pg)}
                  >
                    Manage Photos
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* =====================================
          RULES EDITOR MODAL
      ===================================== */}
      {selectedPG && (
        <div className="rules-modal-overlay">
          <div className="rules-modal">
            <div className="rules-modal-header">
              <div>
                <h2>Manage PG Rules</h2>
                <p>{selectedPG.name}</p>
              </div>

              <button
                className="rules-close-btn"
                onClick={() => setSelectedPG(null)}
                disabled={savingRules}
              >
                ✕
              </button>
            </div>

            <div className="rules-add-section">
              <input
                type="text"
                placeholder="Enter a new PG rule..."
                value={newRule}
                onChange={(e) => setNewRule(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addRule();
                }}
              />

              <button
                className="primary-button"
                onClick={addRule}
              >
                + Add Rule
              </button>
            </div>

            <div className="rules-list">
              <h3>Current Rules ({rules.length})</h3>

              {rules.length === 0 ? (
                <p className="rules-empty">
                  No rules added yet. Add your first rule.
                </p>
              ) : (
                rules.map((rule, index) => (
                  <div className="rules-item" key={index}>
                    <span>{index + 1}.</span>

                    <input
                      type="text"
                      value={rule}
                      onChange={(e) =>
                        editRule(index, e.target.value)
                      }
                    />

                    <button
                      className="rules-delete-btn"
                      onClick={() => deleteRule(index)}
                      title="Delete rule"
                    >
                      <span>🗑</span>
                    </button>
                  </div>
                ))
              )}
            </div>

            {rulesMessage && (
              <p className="rules-message">
                {rulesMessage}
              </p>
            )}

            <div className="rules-modal-actions">
              <button
                className="outline-button"
                onClick={() => setSelectedPG(null)}
                disabled={savingRules}
              >
                Cancel
              </button>

              <button
                className="primary-button"
                onClick={saveRules}
                disabled={savingRules}
              >
                {savingRules ? "Saving..." : "Save Rules"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================
          PG PHOTO MANAGER MODAL
      ===================================== */}
      {selectedPhotoPG && (
        <div className="rules-modal-overlay">
          <div className="rules-modal">
            <div className="rules-modal-header">
              <div>
                <h2>Manage PG Photos</h2>
                <p>{selectedPhotoPG.name}</p>
              </div>

              <button
                className="rules-close-btn"
                onClick={() => {
                  if (!uploadingPhotos && !photoAction) {
                    setSelectedPhotoPG(null);
                    setSelectedFiles([]);
                  }
                }}
                disabled={uploadingPhotos || Boolean(photoAction)}
              >
                ✕
              </button>
            </div>

            {/* Uploaded Photos */}
            <div className="rules-list">
              <h3>
                Uploaded Photos (
                {selectedPhotoPG.images?.length || 0})
              </h3>

              {selectedPhotoPG.images?.length > 0 ? (
                <div className="pg-photo-grid">
                  {selectedPhotoPG.images.map((photo, index) => (
                    <div
                      className="pg-photo-item"
                      key={`${photo}-${index}`}
                    >
                      <img
                        src={getMediaUrl(photo)}
                        alt={`${selectedPhotoPG.name} ${index + 1}`}
                      />

                      {selectedPhotoPG.image === photo && (
                        <span className="pg-cover-label">
                          Cover Photo
                        </span>
                      )}

                      <div className="pg-photo-actions">
                        {selectedPhotoPG.image !== photo && (
                          <button
                            type="button"
                            className="outline-button"
                            onClick={() => handleSetCover(photo)}
                            disabled={Boolean(photoAction) || uploadingPhotos}
                          >
                            {photoAction === photo ? "Saving..." : "Set cover"}
                          </button>
                        )}
                        <button
                          type="button"
                          className="photo-delete-button"
                          onClick={() => handleDeletePhoto(photo)}
                          disabled={Boolean(photoAction) || uploadingPhotos}
                        >
                          {photoAction === photo ? "Working..." : "Delete"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rules-empty">
                  No photos uploaded yet.
                </p>
              )}
            </div>

            {/* Select Photos */}
            <div className="rules-add-section">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handlePhotoSelection}
                disabled={uploadingPhotos || Boolean(photoAction)}
              />
            </div>

            {/* Photo Previews */}
            {selectedFiles.length > 0 && (
              <div className="rules-list">
                <h3>
                  Selected Photos ({selectedFiles.length})
                </h3>

                <div className="pg-photo-grid">
                  {selectedFiles.map((file, index) => (
                    <div
                      className="pg-photo-item"
                      key={`${file.name}-${index}`}
                    >
                      <img
                        src={previewUrls[index]}
                        alt={file.name}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {photoMessage && (
              <p className="rules-message">
                {photoMessage}
              </p>
            )}

            {/* Modal Actions */}
            <div className="rules-modal-actions">
              <button
                className="outline-button"
                onClick={() => {
                  setSelectedPhotoPG(null);
                  setSelectedFiles([]);
                }}
                disabled={uploadingPhotos || Boolean(photoAction)}
              >
                Close
              </button>

              <button
                className="primary-button"
                onClick={handleUploadPhotos}
                disabled={
                  uploadingPhotos ||
                  Boolean(photoAction) ||
                  selectedFiles.length === 0
                }
              >
                {uploadingPhotos
                  ? "Uploading..."
                  : "Upload Photos"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default MyPGs;
