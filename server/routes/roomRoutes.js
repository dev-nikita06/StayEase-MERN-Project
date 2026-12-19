const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Room = require("../models/Room");
const PG = require("../models/PG");
const Booking = require("../models/Booking");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");
const uploadImages = require("../middleware/uploadRoomImages");
const handleImageUploadError = require("../middleware/handleImageUploadError");
const {
  findDuplicateImagePaths,
  getManagedImagePath,
  removeFiles,
  removeManagedImages,
} = require("../utils/imageFiles");

const roomTypes = [
  "Single Sharing",
  "Double Sharing",
  "Triple Sharing",
  "Four Sharing",
  "Five Sharing",
  "Dormitory",
];

function parseBedNumbers(value) {
  let bedList = value;
  if (typeof bedList === "string") {
    try {
      bedList = JSON.parse(bedList);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(bedList)) {
    return null;
  }

  const bedNumbers = bedList.map((bed) =>
    typeof bed === "string"
      ? bed.trim()
      : typeof bed?.bedNumber === "string"
        ? bed.bedNumber.trim()
        : ""
  );
  return bedNumbers.every(Boolean) ? bedNumbers : null;
}

function validateRoomFields({ roomNumber, floorNumber, roomType, rent }) {
  if (typeof roomNumber !== "string" || !roomNumber.trim()) {
    return "Room number is required.";
  }
  if (
    floorNumber === undefined ||
    floorNumber === "" ||
    !Number.isInteger(Number(floorNumber)) ||
    Number(floorNumber) < 0
  ) {
    return "Floor number must be a non-negative whole number.";
  }
  if (!roomTypes.includes(roomType)) {
    return "Select a valid room type.";
  }
  if (
    rent === undefined ||
    rent === "" ||
    !Number.isFinite(Number(rent)) ||
    Number(rent) < 0
  ) {
    return "Rent must be a non-negative number.";
  }
  return "";
}

async function findOwnedRoom(roomId, ownerId) {
  if (!mongoose.Types.ObjectId.isValid(roomId)) {
    return { error: "Invalid room ID.", status: 400 };
  }
  const room = await Room.findById(roomId);
  if (!room) {
    return { error: "Room not found.", status: 404 };
  }
  const pg = await PG.findOne({ _id: room.pgId, ownerId });
  if (!pg) {
    return { error: "Room not found or you are not authorized.", status: 404 };
  }
  return { room, pg };
}

router.get(
  "/owner/my-rooms",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const ownerPGs = await PG.find(
        { ownerId: req.user.userId },
        { _id: 1, name: 1 }
      );
      const pgNames = new Map(
        ownerPGs.map((pg) => [pg._id.toString(), pg.name])
      );
      const rooms = await Room.find({
        pgId: { $in: ownerPGs.map((pg) => pg._id) },
      }).populate("beds.residentId", "name email");

      return res.status(200).json({
        rooms: rooms.map((room) => ({
          ...room.toObject(),
          pgName: pgNames.get(room.pgId.toString()),
        })),
      });
    } catch (error) {
      console.error("Fetch owner rooms error:", error);
      return res.status(500).json({ message: "Unable to fetch your rooms." });
    }
  }
);

router.post(
  "/",
  authMiddleware,
  authorizeRoles("owner"),
  uploadImages.array("images", 10),
  handleImageUploadError,
  async (req, res) => {
    try {
      const {
        pgId,
        roomNumber,
        floorNumber,
        roomType,
        rent,
      } = req.body;
      const validationMessage = validateRoomFields({
        roomNumber,
        floorNumber,
        roomType,
        rent,
      });
      if (validationMessage) {
        await removeFiles(req.files);
        return res.status(400).json({ message: validationMessage });
      }
      if (!mongoose.Types.ObjectId.isValid(pgId)) {
        await removeFiles(req.files);
        return res.status(400).json({ message: "Invalid PG ID." });
      }

      const pg = await PG.findOne({
        _id: pgId,
        ownerId: req.user.userId,
      });
      if (!pg) {
        await removeFiles(req.files);
        return res.status(404).json({
          message: "PG not found or you are not authorized.",
        });
      }

      const bedNumbers = parseBedNumbers(req.body.bedNumbers ?? req.body.beds);
      if (!bedNumbers || bedNumbers.length === 0) {
        await removeFiles(req.files);
        return res.status(400).json({
          message: "Add at least one valid bed number.",
        });
      }
      const normalizedBeds = bedNumbers.map((bed) => bed.toLowerCase());
      if (new Set(normalizedBeds).size !== normalizedBeds.length) {
        await removeFiles(req.files);
        return res.status(400).json({
          message: "Duplicate bed numbers are not allowed.",
        });
      }

      const existingRooms = await Room.find({ pgId: pg._id });
      if (
        existingRooms.some(
          (room) =>
            room.roomNumber.toLowerCase() === roomNumber.trim().toLowerCase()
        )
      ) {
        await removeFiles(req.files);
        return res.status(409).json({
          message: "Room number already exists in this PG.",
        });
      }

      const { acceptedFiles, duplicatePaths } =
        await findDuplicateImagePaths([], req.files);
      await removeFiles(duplicatePaths.map((filePath) => ({ path: filePath })));
      const images = acceptedFiles.map(
        (file) => `/uploads/room-images/${file.filename}`
      );
      const room = await Room.create({
        pgId: pg._id,
        roomNumber: roomNumber.trim(),
        floorNumber: Number(floorNumber),
        roomType,
        rent: Number(rent),
        beds: bedNumbers.map((bedNumber) => ({
          bedNumber,
          status: "available",
          residentId: null,
        })),
        availableBeds: bedNumbers.length,
        images,
        image: images[0] || "",
      });

      return res.status(201).json({
        message: "Room added successfully.",
        room,
      });
    } catch (error) {
      console.error("Create room error:", error);
      await removeFiles(req.files);
      if (error.name === "ValidationError") {
        return res.status(400).json({ message: error.message });
      }
      return res.status(500).json({ message: "Failed to add room." });
    }
  }
);

router.put(
  "/:roomId",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const ownership = await findOwnedRoom(req.params.roomId, req.user.userId);
      if (ownership.error) {
        return res.status(ownership.status).json({ message: ownership.error });
      }
      const { room, pg } = ownership;
      const fields = {
        roomNumber: req.body.roomNumber ?? room.roomNumber,
        floorNumber: req.body.floorNumber ?? room.floorNumber,
        roomType: req.body.roomType ?? room.roomType,
        rent: req.body.rent ?? room.rent,
      };
      const validationMessage = validateRoomFields(fields);
      if (validationMessage) {
        return res.status(400).json({ message: validationMessage });
      }

      const duplicateRoom = await Room.findOne({
        pgId: pg._id,
        _id: { $ne: room._id },
      });
      if (
        duplicateRoom &&
        duplicateRoom.roomNumber.toLowerCase() ===
          fields.roomNumber.trim().toLowerCase()
      ) {
        return res.status(409).json({
          message: "Room number already exists in this PG.",
        });
      }

      if (req.body.bedNumbers !== undefined || req.body.beds !== undefined) {
        const bedNumbers = parseBedNumbers(
          req.body.bedNumbers ?? req.body.beds
        );
        if (!bedNumbers || bedNumbers.length === 0) {
          return res.status(400).json({
            message: "Keep at least one valid bed number.",
          });
        }
        const normalizedBeds = bedNumbers.map((bed) => bed.toLowerCase());
        if (new Set(normalizedBeds).size !== normalizedBeds.length) {
          return res.status(400).json({
            message: "Duplicate bed numbers are not allowed.",
          });
        }

        const existingByNumber = new Map(
          room.beds.map((bed) => [bed.bedNumber.toLowerCase(), bed])
        );
        const retainedIds = new Set(
          bedNumbers
            .map((number) => existingByNumber.get(number.toLowerCase()))
            .filter(Boolean)
            .map((bed) => bed._id.toString())
        );
        const removedBeds = room.beds.filter(
          (bed) => !retainedIds.has(bed._id.toString())
        );
        if (removedBeds.some((bed) => bed.status !== "available")) {
          return res.status(409).json({
            message: "Reserved or occupied beds cannot be removed.",
          });
        }

        const removedBedIds = removedBeds.map((bed) => bed._id);
        if (
          removedBedIds.length > 0 &&
          (await Booking.exists({
            roomId: room._id,
            bedId: { $in: removedBedIds },
          }))
        ) {
          return res.status(409).json({
            message: "Beds with booking history cannot be removed.",
          });
        }

        room.beds = bedNumbers.map((bedNumber) => {
          const existing = existingByNumber.get(bedNumber.toLowerCase());
          return existing
            ? {
                _id: existing._id,
                bedNumber,
                status: existing.status,
                residentId: existing.residentId,
              }
            : {
                bedNumber,
                status: "available",
                residentId: null,
              };
        });
      }

      room.roomNumber = fields.roomNumber.trim();
      room.floorNumber = Number(fields.floorNumber);
      room.roomType = fields.roomType;
      room.rent = Number(fields.rent);
      await room.save();
      return res.status(200).json({
        message: "Room updated successfully.",
        room,
      });
    } catch (error) {
      console.error("Update room error:", error);
      if (error.name === "ValidationError") {
        return res.status(400).json({ message: error.message });
      }
      return res.status(500).json({ message: "Failed to update room." });
    }
  }
);

router.delete(
  "/:roomId",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const ownership = await findOwnedRoom(req.params.roomId, req.user.userId);
      if (ownership.error) {
        return res.status(ownership.status).json({ message: ownership.error });
      }
      const { room } = ownership;
      if (room.beds.some((bed) => bed.status !== "available")) {
        return res.status(409).json({
          message: "Rooms with reserved or occupied beds cannot be deleted.",
        });
      }
      if (await Booking.exists({ roomId: room._id })) {
        return res.status(409).json({
          message: "Rooms with booking history cannot be deleted.",
        });
      }

      await room.deleteOne();
      await removeManagedImages([...(room.images || []), room.image]);
      return res.status(200).json({ message: "Room deleted successfully." });
    } catch (error) {
      console.error("Delete room error:", error);
      return res.status(500).json({ message: "Failed to delete room." });
    }
  }
);

router.post(
  "/:roomId/images",
  authMiddleware,
  authorizeRoles("owner"),
  uploadImages.array("images", 10),
  handleImageUploadError,
  async (req, res) => {
    try {
      const ownership = await findOwnedRoom(req.params.roomId, req.user.userId);
      if (ownership.error) {
        await removeFiles(req.files);
        return res.status(ownership.status).json({ message: ownership.error });
      }
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ message: "Select at least one image." });
      }

      const { room } = ownership;
      const { acceptedFiles, duplicatePaths } =
        await findDuplicateImagePaths(room.images, req.files);
      await removeFiles(duplicatePaths.map((filePath) => ({ path: filePath })));
      if (acceptedFiles.length === 0) {
        return res.status(200).json({
          message: "These photos are already uploaded.",
          room,
        });
      }

      const newImages = acceptedFiles.map(
        (file) => `/uploads/room-images/${file.filename}`
      );
      room.images = [...(room.images || []), ...newImages];
      if (!room.image) {
        room.image = newImages[0];
      }
      await room.save();
      const acceptedPaths = new Set(acceptedFiles.map((file) => file.path));
      await removeFiles(
        req.files.filter((file) => !acceptedPaths.has(file.path))
      );
      return res.status(200).json({
        message: "Room photos uploaded successfully.",
        room,
      });
    } catch (error) {
      console.error("Upload room photos error:", error);
      await removeFiles(req.files);
      return res.status(500).json({ message: "Failed to upload room photos." });
    }
  }
);

router.patch(
  "/:roomId/images/cover",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const ownership = await findOwnedRoom(req.params.roomId, req.user.userId);
      if (ownership.error) {
        return res.status(ownership.status).json({ message: ownership.error });
      }
      const { image } = req.body;
      const { room } = ownership;
      if (typeof image !== "string" || !(room.images || []).includes(image)) {
        return res.status(400).json({
          message: "Select an image uploaded to this room.",
        });
      }
      room.image = image;
      await room.save();
      return res.status(200).json({
        message: "Room cover image updated successfully.",
        room,
      });
    } catch (error) {
      console.error("Set room cover image error:", error);
      return res.status(500).json({ message: "Failed to set room cover image." });
    }
  }
);

router.delete(
  "/:roomId/images",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const ownership = await findOwnedRoom(req.params.roomId, req.user.userId);
      if (ownership.error) {
        return res.status(ownership.status).json({ message: ownership.error });
      }
      const { image } = req.body;
      const { room } = ownership;
      if (typeof image !== "string" || !(room.images || []).includes(image)) {
        return res.status(404).json({ message: "Room image not found." });
      }

      room.images = room.images.filter((imagePath) => imagePath !== image);
      if (room.image === image) {
        room.image = room.images[0] || "";
      }
      await room.save();

      const stillReferenced = await Room.exists({
        _id: { $ne: room._id },
        $or: [{ image }, { images: image }],
      });
      if (!stillReferenced && getManagedImagePath(image)) {
        await removeManagedImages([image]);
      }
      return res.status(200).json({
        message: "Room photo deleted successfully.",
        room,
      });
    } catch (error) {
      console.error("Delete room image error:", error);
      return res.status(500).json({ message: "Failed to delete room image." });
    }
  }
);

module.exports = router;
