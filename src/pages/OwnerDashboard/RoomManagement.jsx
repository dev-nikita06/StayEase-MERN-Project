import { useEffect, useMemo, useState } from "react";
import { getMediaUrl, getOwnerPGs } from "../../services/pgService";
import {
  createRoom,
  deleteRoom,
  deleteRoomImage,
  getOwnerRooms,
  setRoomCoverImage,
  updateRoom,
  uploadRoomImages,
} from "../../services/roomService";
import "./DashboardPages.css";
import "./DashboardLayout.css";

const initialForm = {
  pgId: "",
  roomNumber: "",
  floorNumber: "0",
  roomType: "Single Sharing",
  rent: "",
  bedNumbers: "1",
};

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];

function RoomManagement() {
  const [rooms, setRooms] = useState([]);
  const [pgs, setPgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [unavailableRoomCovers, setUnavailableRoomCovers] = useState({});
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [photoAction, setPhotoAction] = useState("");

  const previewUrls = useMemo(
    () => selectedPhotos.map((photo) => URL.createObjectURL(photo)),
    [selectedPhotos]
  );

  useEffect(() => {
    return () => previewUrls.forEach((url) => URL.revokeObjectURL(url));
  }, [previewUrls]);

  const refreshRooms = async () => {
    const data = await getOwnerRooms();
    setRooms(Array.isArray(data.rooms) ? data.rooms : []);
  };

  useEffect(() => {
    let active = true;
    const loadManagementData = async () => {
      try {
        const [pgData, roomData] = await Promise.all([
          getOwnerPGs(),
          getOwnerRooms(),
        ]);
        if (active) {
          setPgs(Array.isArray(pgData.pgs) ? pgData.pgs : []);
          setRooms(Array.isArray(roomData.rooms) ? roomData.rooms : []);
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load your rooms."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadManagementData();
    return () => {
      active = false;
    };
  }, []);

  const openCreateRoom = () => {
    setEditorOpen(true);
    setSelectedRoom(null);
    setForm({ ...initialForm, pgId: pgs[0]?._id || "" });
    setSelectedPhotos([]);
    setMessage("");
    setNotice("");
  };

  const openEditRoom = (room) => {
    setEditorOpen(true);
    setSelectedRoom(room);
    setForm({
      pgId: room.pgId?._id || room.pgId,
      roomNumber: room.roomNumber || "",
      floorNumber: String(room.floorNumber ?? 0),
      roomType: room.roomType || "Single Sharing",
      rent: String(room.rent ?? ""),
      bedNumbers: (room.beds || []).map((bed) => bed.bedNumber).join("\n"),
    });
    setSelectedPhotos([]);
    setMessage("");
    setNotice("");
  };

  const handlePhotoSelection = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length > 10) {
      setMessage("You can select a maximum of 10 photos at a time.");
      event.target.value = "";
      return;
    }

    const invalidFile = files.find((file) => {
      const extension = file.name
        .slice(file.name.lastIndexOf("."))
        .toLowerCase();
      return (
        !allowedExtensions.includes(extension) ||
        (file.type && !allowedTypes.includes(file.type))
      );
    });
    if (invalidFile) {
      setMessage("Only JPG, JPEG, PNG and WEBP photos are allowed.");
      event.target.value = "";
      return;
    }
    if (files.some((file) => file.size > 5 * 1024 * 1024)) {
      setMessage("Each photo must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }
    setSelectedPhotos(files);
    setMessage("");
    event.target.value = "";
  };

  const bedNumbersFromForm = () =>
    form.bedNumbers
      .split(/\r?\n|,/)
      .map((number) => number.trim())
      .filter(Boolean);

  const handleSaveRoom = async (event) => {
    event.preventDefault();
    const bedNumbers = bedNumbersFromForm();
    const duplicateBeds =
      new Set(bedNumbers.map((number) => number.toLowerCase())).size !==
      bedNumbers.length;
    if (bedNumbers.length === 0 || duplicateBeds) {
      setMessage(
        duplicateBeds
          ? "Bed numbers must be unique."
          : "Add at least one bed number."
      );
      return;
    }

    const roomData = {
      pgId: form.pgId,
      roomNumber: form.roomNumber.trim(),
      floorNumber: Number(form.floorNumber),
      roomType: form.roomType,
      rent: Number(form.rent),
      bedNumbers,
    };
    let savedRoom = null;
    try {
      setSaving(true);
      setMessage("");
      if (selectedRoom) {
        const response = await updateRoom(selectedRoom._id, roomData);
        savedRoom = response.room;
        if (selectedPhotos.length > 0) {
          const photosResponse = await uploadRoomImages(
            selectedRoom._id,
            selectedPhotos
          );
          savedRoom = photosResponse.room;
        }
      } else {
        const response = await createRoom(roomData, selectedPhotos);
        savedRoom = response.room;
      }

      setRooms((previousRooms) => {
        const roomWithPG = {
          ...savedRoom,
          pgName:
            pgs.find((pg) => pg._id === roomData.pgId)?.name ||
            selectedRoom?.pgName ||
            "",
        };
        return selectedRoom
          ? previousRooms.map((room) =>
              room._id === selectedRoom._id ? roomWithPG : room
            )
          : [roomWithPG, ...previousRooms];
      });
      setSelectedRoom(null);
      setSelectedPhotos([]);
      setEditorOpen(false);
      setMessage("");
      setNotice("Room saved successfully.");
    } catch (requestError) {
      if (savedRoom) {
        await refreshRooms().catch((refreshError) => {
          console.error("Unable to refresh rooms after saving:", refreshError);
        });
      }
      setMessage(
        requestError.response?.data?.message ||
          "Unable to save the room. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRoom = async (room) => {
    if (
      !window.confirm(
        `Delete room ${room.roomNumber}? Rooms with booking history cannot be deleted.`
      )
    ) {
      return;
    }
    try {
      setPhotoAction(`room-${room._id}`);
      setError("");
      setNotice("");
      await deleteRoom(room._id);
      setRooms((previousRooms) =>
        previousRooms.filter((item) => item._id !== room._id)
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to delete this room."
      );
    } finally {
      setPhotoAction("");
    }
  };

  const updateRoomFromPhotoResponse = (roomId, updatedRoom) => {
    setRooms((previousRooms) =>
      previousRooms.map((room) =>
        room._id === roomId
          ? { ...updatedRoom, pgName: room.pgName }
          : room
      )
    );
    setSelectedRoom((previousRoom) =>
      previousRoom?._id === roomId
        ? { ...updatedRoom, pgName: previousRoom.pgName }
        : previousRoom
    );
  };

  const handleSetCover = async (room, image) => {
    try {
      setPhotoAction(image);
      const response = await setRoomCoverImage(room._id, image);
      updateRoomFromPhotoResponse(room._id, response.room);
      setMessage(response.message);
    } catch (requestError) {
      setMessage(
        requestError.response?.data?.message ||
          "Unable to update the room cover."
      );
    } finally {
      setPhotoAction("");
    }
  };

  const handleDeletePhoto = async (room, image) => {
    if (!window.confirm("Permanently delete this room photo?")) return;
    try {
      setPhotoAction(image);
      const response = await deleteRoomImage(room._id, image);
      updateRoomFromPhotoResponse(room._id, response.room);
      setMessage(response.message);
    } catch (requestError) {
      setMessage(
        requestError.response?.data?.message ||
          "Unable to delete this room photo."
      );
    } finally {
      setPhotoAction("");
    }
  };

  if (loading) {
    return <p className="dashboard-message">Loading all rooms...</p>;
  }

  const totalBeds = rooms.reduce(
    (total, room) => total + (room.beds?.length || 0),
    0
  );
  const occupiedBeds = rooms.reduce(
    (total, room) =>
      total +
      (room.beds || []).filter((bed) => bed.status === "occupied").length,
    0
  );
  const reservedBeds = rooms.reduce(
    (total, room) =>
      total +
      (room.beds || []).filter((bed) => bed.status === "reserved").length,
    0
  );
  const availableBeds = rooms.reduce(
    (total, room) =>
      total +
      (room.beds || []).filter((bed) => bed.status === "available").length,
    0
  );

  return (
    <section className="room-management">
      <div className="page-heading">
        <div>
          <h1>Room Management</h1>
          <p>Manage rooms, photographs and individual bed availability.</p>
        </div>
        <button
          className="primary-button"
          onClick={openCreateRoom}
          disabled={pgs.length === 0}
        >
          + Add Room
        </button>
      </div>

      {error && <p className="dashboard-error">{error}</p>}
      {notice && <p className="rules-message" role="status">{notice}</p>}
      {pgs.length === 0 && (
        <div className="dashboard-empty">
          <h3>Add a PG before creating rooms</h3>
          <p>Rooms must belong to one of your PG listings.</p>
        </div>
      )}

      {rooms.length > 0 && (
        <div className="room-summary">
          <div><span>Total Rooms</span><strong>{rooms.length}</strong></div>
          <div><span>Total Beds</span><strong>{totalBeds}</strong></div>
          <div><span>Occupied</span><strong>{occupiedBeds}</strong></div>
          <div><span>Reserved</span><strong>{reservedBeds}</strong></div>
          <div><span>Available</span><strong>{availableBeds}</strong></div>
        </div>
      )}

      {rooms.length === 0 && pgs.length > 0 ? (
        <div className="dashboard-empty">
          <h3>No rooms found</h3>
          <p>Add your first room to a PG listing.</p>
          <button className="primary-button" onClick={openCreateRoom}>
            Add Room
          </button>
        </div>
      ) : (
        <div className="room-card-grid">
          {rooms.map((room) => {
            const beds = room.beds || [];
            const occupied = beds.filter(
              (bed) => bed.status === "occupied"
            ).length;
            const reserved = beds.filter(
              (bed) => bed.status === "reserved"
            ).length;
            const available = beds.filter(
              (bed) => bed.status === "available"
            ).length;
            const cover = getMediaUrl(room.image || room.images?.[0]);
            const showCover = cover && !unavailableRoomCovers[room._id];
            const unsafeToDelete = beds.some(
              (bed) => bed.status !== "available"
            );
            return (
              <article className="room-card" key={room._id}>
                {showCover ? (
                  <img
                    className="room-management-cover"
                    src={cover}
                    alt={`Room ${room.roomNumber}`}
                    onError={() =>
                      setUnavailableRoomCovers((previous) => ({
                        ...previous,
                        [room._id]: true,
                      }))
                    }
                  />
                ) : (
                  <div className="room-management-placeholder">
                    No room photos
                  </div>
                )}
                <div className="room-card-header">
                  <div>
                    <span className="room-label">ROOM NUMBER</span>
                    <h3>{room.roomNumber}</h3>
                  </div>
                  <span
                    className={`status-badge ${
                      available > 0 ? "status-success" : "status-error"
                    }`}
                  >
                    {available > 0 ? "Available" : "Full"}
                  </span>
                </div>
                <p className="room-pg-name">{room.pgName}</p>
                <div className="room-type">{room.roomType}</div>
                <p className="room-floor">Floor: {room.floorNumber}</p>
                <div className="room-details-grid">
                  <div><span>Total</span><strong>{beds.length}</strong></div>
                  <div><span>Occupied</span><strong>{occupied}</strong></div>
                  <div><span>Reserved</span><strong>{reserved}</strong></div>
                  <div><span>Available</span><strong>{available}</strong></div>
                </div>
                <div className="room-rent">
                  ₹{Number(room.rent || 0).toLocaleString("en-IN")}
                  <span> / month</span>
                </div>
                <div className="bed-list">
                  <h4>Bed Details</h4>
                  {beds.length === 0 ? (
                    <p className="dashboard-message">No beds configured.</p>
                  ) : (
                    beds.map((bed) => (
                      <div
                        className={`bed-item bed-${bed.status || "available"}`}
                        key={bed._id || bed.bedNumber}
                      >
                        <div>
                          <strong>{bed.bedNumber}</strong>
                          {bed.residentId?.name && <p>{bed.residentId.name}</p>}
                        </div>
                        <span>{bed.status || "available"}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="room-management-actions">
                  <button
                    className="outline-button"
                    onClick={() => openEditRoom(room)}
                  >
                    Edit room & photos
                  </button>
                  <button
                    className="photo-delete-button"
                    onClick={() => handleDeleteRoom(room)}
                    disabled={unsafeToDelete || photoAction === `room-${room._id}`}
                    title={
                      unsafeToDelete
                        ? "Reserved or occupied beds prevent deletion."
                        : "Delete this room"
                    }
                  >
                    {photoAction === `room-${room._id}`
                      ? "Deleting..."
                      : "Delete room"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editorOpen && (
        <div className="rules-modal-overlay">
          <div className="rules-modal room-management-modal">
            <div className="rules-modal-header">
              <div>
                <h2>{selectedRoom ? "Edit Room" : "Add Room"}</h2>
                <p>
                  {selectedRoom?.pgName ||
                    pgs.find((pg) => pg._id === form.pgId)?.name ||
                    "Choose a PG"}
                </p>
              </div>
              <button
                type="button"
                className="rules-close-btn"
                onClick={() => {
                  if (!saving && !photoAction) {
                    setSelectedRoom(null);
                    setEditorOpen(false);
                    setMessage("");
                    setSelectedPhotos([]);
                  }
                }}
                disabled={saving || Boolean(photoAction)}
                aria-label="Close room editor"
              >
                ×
              </button>
            </div>

            <form className="room-editor-form" onSubmit={handleSaveRoom}>
              {!selectedRoom && (
                <label>
                  PG Listing
                  <select
                    value={form.pgId}
                    onChange={(event) =>
                      setForm({ ...form, pgId: event.target.value })
                    }
                    required
                  >
                    <option value="">Select a PG</option>
                    {pgs.map((pg) => (
                      <option key={pg._id} value={pg._id}>{pg.name}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="room-editor-fields">
                <label>
                  Room number
                  <input
                    value={form.roomNumber}
                    onChange={(event) =>
                      setForm({ ...form, roomNumber: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Floor number
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.floorNumber}
                    onChange={(event) =>
                      setForm({ ...form, floorNumber: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Room type
                  <select
                    value={form.roomType}
                    onChange={(event) =>
                      setForm({ ...form, roomType: event.target.value })
                    }
                  >
                    {[
                      "Single Sharing",
                      "Double Sharing",
                      "Triple Sharing",
                      "Four Sharing",
                      "Five Sharing",
                      "Dormitory",
                    ].map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                <label>
                  Monthly rent (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.rent}
                    onChange={(event) =>
                      setForm({ ...form, rent: event.target.value })
                    }
                    required
                  />
                </label>
              </div>
              <label>
                Bed numbers (one per line)
                <textarea
                  rows="4"
                  value={form.bedNumbers}
                  onChange={(event) =>
                    setForm({ ...form, bedNumbers: event.target.value })
                  }
                  required
                />
              </label>

              {selectedRoom && (
                <div className="rules-list">
                  <h3>Room photos ({selectedRoom.images?.length || 0})</h3>
                  {selectedRoom.images?.length ? (
                    <div className="pg-photo-grid">
                      {selectedRoom.images.map((image, index) => (
                        <div className="pg-photo-item" key={`${image}-${index}`}>
                          <img
                            src={getMediaUrl(image)}
                            alt={`Room ${selectedRoom.roomNumber}, photo ${index + 1}`}
                          />
                          {selectedRoom.image === image && (
                            <span className="pg-cover-label">Cover photo</span>
                          )}
                          <div className="pg-photo-actions">
                            {selectedRoom.image !== image && (
                              <button
                                type="button"
                                className="outline-button"
                                onClick={() => handleSetCover(selectedRoom, image)}
                                disabled={Boolean(photoAction) || saving}
                              >
                                {photoAction === image ? "Saving..." : "Set cover"}
                              </button>
                            )}
                            <button
                              type="button"
                              className="photo-delete-button"
                              onClick={() => handleDeletePhoto(selectedRoom, image)}
                              disabled={Boolean(photoAction) || saving}
                            >
                              {photoAction === image ? "Working..." : "Delete"}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rules-empty">No photos uploaded yet.</p>
                  )}
                </div>
              )}

              <label className="room-photo-input">
                {selectedRoom ? "Add room photos" : "Room photos"}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handlePhotoSelection}
                  disabled={saving || Boolean(photoAction)}
                />
              </label>
              {selectedPhotos.length > 0 && (
                <div className="pg-photo-grid">
                  {selectedPhotos.map((photo, index) => (
                    <div className="pg-photo-item" key={`${photo.name}-${index}`}>
                      <img src={previewUrls[index]} alt={photo.name} />
                    </div>
                  ))}
                </div>
              )}

              {message && (
                <p className="rules-message" role="status">{message}</p>
              )}
              <div className="rules-modal-actions">
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => {
                    setSelectedRoom(null);
                    setEditorOpen(false);
                    setMessage("");
                    setSelectedPhotos([]);
                  }}
                  disabled={saving || Boolean(photoAction)}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving || Boolean(photoAction)}
                >
                  {saving ? "Saving..." : "Save Room"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default RoomManagement;
