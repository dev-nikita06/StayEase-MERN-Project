
const express = require("express");
const PG = require("../models/PG");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");
const { pgValidator } = require("../validators/pgValidators");
const validationMiddleware = require("../middleware/validationMiddleware");
const Room = require("../models/Room");
const User = require("../models/user");
const mongoose = require("mongoose");
const uploadFoodMenu = require("../middleware/uploadFoodMenu");
const uploadImages = require("../middleware/uploadImageMiddleware");
const handleImageUploadError = require("../middleware/handleImageUploadError");
const {
  findDuplicateImagePaths,
  getManagedImagePath,
  removeFiles,
  removeManagedImages,
} = require("../utils/imageFiles");
const fs = require("fs/promises");
const path = require("path");

const router = express.Router();

const isValidAddress = (address) =>
  address &&
  typeof address === "object" &&
  !Array.isArray(address) &&
  ["street", "city", "state", "pincode"].every(
    (field) =>
      typeof address[field] === "string" && address[field].trim() !== ""
  );

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

router.post(
  "/",
  authMiddleware,
  authorizeRoles("owner"),
  pgValidator,
  validationMiddleware,
  async (req, res) => {
    try {
      const {
        name,
        address,
        description,
        rent,
        amenities,
        images,
        isFeatured,
        isVerified,
        rules,
        foodMenu,
      } = req.body;

      if (
        typeof name !== "string" ||
        !name.trim() ||
        !isValidAddress(address) ||
        rent === undefined ||
        rent === null ||
        (typeof rent === "string" && !rent.trim())
      ) {
        return res.status(400).json({
          message: "Name, complete address, and rent are required",
        });
      }

      if (!Number.isFinite(Number(rent)) || Number(rent) < 0) {
        return res.status(400).json({
          message: "Rent must be a valid non-negative number",
        });
      }

      for (const [field, value] of [
        ["amenities", amenities],
        ["images", images],
        ["rules", rules],
      ]) {
        if (value !== undefined && !Array.isArray(value)) {
          return res.status(400).json({
            message: `${field[0].toUpperCase()}${field.slice(1)} must be an array`,
          });
        }
      }

      if (
        (isFeatured !== undefined && typeof isFeatured !== "boolean") ||
        (isVerified !== undefined && typeof isVerified !== "boolean")
      ) {
        return res.status(400).json({
          message: "isFeatured and isVerified must be booleans",
        });
      }

      const pg = await PG.create({
        name: name.trim(),
        address: {
          street: address.street.trim(),
          city: address.city.trim(),
          state: address.state.trim(),
          pincode: address.pincode.trim(),
        },
        description,
        rent: Number(rent),
        ownerId: req.user.userId,
        amenities: amenities ?? [],
        images: images ?? [],
        isFeatured: isFeatured ?? false,
        isVerified: isVerified ?? false,
        rules: rules ?? [],
        foodMenu: foodMenu ?? [],
      });

      return res.status(201).json({
        message: "PG listing created successfully",
        pg,
      });
    } catch (error) {
      console.error("Create PG error:", error.message);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);


router.get("/", async (req, res) => {
  try {
    const { search, minRent, maxRent } = req.query;
    const filter = {};

    // Search by PG name or address
    if (typeof search === "string" && search.trim()) {
      const searchPattern = escapeRegex(search.trim());
      filter.$or = [
        { name: { $regex: searchPattern, $options: "i" } },
        { "address.street": { $regex: searchPattern, $options: "i" } },
        { "address.city": { $regex: searchPattern, $options: "i" } },
        { "address.state": { $regex: searchPattern, $options: "i" } },
        { "address.pincode": { $regex: searchPattern, $options: "i" } },
      ];
    }

    // Validate minimum rent
    if (minRent !== undefined) {
      if (
        typeof minRent !== "string" ||
        minRent.trim() === "" ||
        !Number.isFinite(Number(minRent)) ||
        Number(minRent) < 0
      ) {
        return res.status(400).json({
          message: "minRent must be a valid non-negative number",
        });
      }

      filter.rent = {
        ...filter.rent,
        $gte: Number(minRent),
      };
    }

    // Validate maximum rent
    if (maxRent !== undefined) {
      if (
        typeof maxRent !== "string" ||
        maxRent.trim() === "" ||
        !Number.isFinite(Number(maxRent)) ||
        Number(maxRent) < 0
      ) {
        return res.status(400).json({
          message: "maxRent must be a valid non-negative number",
        });
      }

      filter.rent = {
        ...filter.rent,
        $lte: Number(maxRent),
      };
    }

    // Validate rent range
    if (
      minRent !== undefined &&
      maxRent !== undefined &&
      Number(minRent) > Number(maxRent)
    ) {
      return res.status(400).json({
        message: "minRent cannot be greater than maxRent",
      });
    }

    // Pagination
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 5);

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 50
    ) {
      return res.status(400).json({
        message: "Page must be positive, and limit must be between 1 and 50",
      });
    }

    const skip = (page - 1) * limit;

    // Fetch listings and total matching count
    const [pgs, totalPGs] = await Promise.all([
      PG.find(filter)
        .populate("ownerId", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      PG.countDocuments(filter),
    ]);

    return res.status(200).json({
      count: pgs.length,
      totalPGs,
      currentPage: page,
      totalPages: Math.ceil(totalPGs / limit),
      pgs,
    });
  } catch (error) {
    console.error("Get PG listings error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
});


// Upload multiple images for a PG
router.post(
  "/:id/images",
  authMiddleware,
  authorizeRoles("owner"),
  uploadImages.array("images", 10),
  handleImageUploadError,
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        await removeFiles(req.files);
        return res.status(400).json({ message: "Invalid PG ID." });
      }

      const pg = await PG.findOne({
        _id: req.params.id,
        ownerId: req.user.userId,
      });

      if (!pg) {
        await removeFiles(req.files);

        return res.status(404).json({
          message: "PG not found or you are not authorized.",
        });
      }

      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          message: "Please select at least one image.",
        });
      }

      const { acceptedFiles, duplicatePaths } =
        await findDuplicateImagePaths(
          [...(pg.images || []), pg.image],
          req.files
        );
      await removeFiles(duplicatePaths.map((filePath) => ({ path: filePath })));

      if (acceptedFiles.length === 0) {
        return res.status(200).json({
          message: "These photos are already uploaded.",
          image: pg.image,
          images: pg.images,
        });
      }

      const imagePaths = acceptedFiles.map(
        (file) => `/uploads/pg-images/${file.filename}`
      );

      pg.images = [...(pg.images || []), ...imagePaths];

      // Set the first uploaded image as cover if no cover exists
      if (!pg.image && imagePaths.length > 0) {
        pg.image = imagePaths[0];
      }

      await pg.save();

      const acceptedPaths = new Set(acceptedFiles.map((file) => file.path));
      await removeFiles(
        req.files.filter((file) => !acceptedPaths.has(file.path))
      );

      return res.status(200).json({
        message: "PG images uploaded successfully!",
        image: pg.image,
        images: pg.images,
      });
    } catch (error) {
      console.error("PG image upload error:", error);
      await removeFiles(req.files);

      return res.status(500).json({
        message: "Failed to upload PG images.",
      });
    }
  }
);

router.patch(
  "/:id/images/cover",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { image } = req.body;
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: "Invalid PG ID." });
      }
      if (typeof image !== "string" || !image.trim()) {
        return res.status(400).json({ message: "Select an uploaded image." });
      }

      const pg = await PG.findOne({
        _id: req.params.id,
        ownerId: req.user.userId,
      });
      if (!pg) {
        return res.status(404).json({
          message: "PG not found or you are not authorized.",
        });
      }
      if (!(pg.images || []).includes(image)) {
        return res.status(400).json({
          message: "The selected image does not belong to this PG.",
        });
      }

      pg.image = image;
      await pg.save();
      return res.status(200).json({
        message: "PG cover image updated successfully.",
        image: pg.image,
        images: pg.images,
      });
    } catch (error) {
      console.error("Set PG cover image error:", error);
      return res.status(500).json({ message: "Failed to set PG cover image." });
    }
  }
);

router.delete(
  "/:id/images",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { image } = req.body;
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: "Invalid PG ID." });
      }
      if (typeof image !== "string" || !image.trim()) {
        return res.status(400).json({ message: "Select an image to delete." });
      }

      const pg = await PG.findOne({
        _id: req.params.id,
        ownerId: req.user.userId,
      });
      if (!pg) {
        return res.status(404).json({
          message: "PG not found or you are not authorized.",
        });
      }
      if (!(pg.images || []).includes(image)) {
        return res.status(404).json({ message: "PG image not found." });
      }

      pg.images = pg.images.filter((imagePath) => imagePath !== image);
      if (pg.image === image) {
        pg.image = pg.images[0] || "";
      }
      await pg.save();

      const stillReferenced = await PG.exists({
        _id: { $ne: pg._id },
        $or: [{ image }, { images: image }],
      });
      if (!stillReferenced && getManagedImagePath(image)) {
        await removeManagedImages([image]);
      }

      return res.status(200).json({
        message: "PG photo deleted successfully.",
        image: pg.image,
        images: pg.images,
      });
    } catch (error) {
      console.error("Delete PG image error:", error);
      return res.status(500).json({ message: "Failed to delete PG image." });
    }
  }
);


// Get PG listings belonging to the logged-in owner
router.get(
  "/owner/my-pgs",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const pgs = await PG.find({
        ownerId: req.user.userId,
      }).sort({ createdAt: -1 });

      return res.status(200).json({
        count: pgs.length,
        pgs,
      });
    } catch (error) {
      console.error("Get owner PGs error:", error);

      return res.status(500).json({
        message: "Unable to fetch your PG listings",
      });
    }
  }
);


router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid PG ID" });
    }

    // Find PG details
    const pg = await PG.findById(req.params.id)
      .populate("ownerId", "name email");

    if (!pg) {
      return res.status(404).json({
        message: "PG listing not found",
      });
    }

    // Find all rooms belonging to this PG
    const rooms = await Room.find({
      pgId: pg._id,
      beds:{
        $elemMatch:{
          status:"available",
        },
      }
    });

    return res.status(200).json({
      pg,
      rooms,
    });

  } catch (error) {
    console.error("Get PG by ID error:", error);

    return res.status(500).json({
      message: "Invalid PG ID or server error",
    });
  }
});




router.put(
  "/:id",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { name, address, description, rent } = req.body;

      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: "Invalid PG ID" });
      }

      const pg = await PG.findById(req.params.id);

      if (!pg) {
        return res.status(404).json({
          message: "PG listing not found",
        });
      }

      if (pg.ownerId.toString() !== req.user.userId) {
        return res.status(403).json({
          message: "You cannot update another owner's PG",
        });
      }

      if (name !== undefined) {
        if (typeof name !== "string" || !name.trim()) {
          return res.status(400).json({
            message: "Name cannot be empty",
          });
        }
        pg.name = name.trim();
      }

      if (address !== undefined) {
        if (!isValidAddress(address)) {
          return res.status(400).json({
            message: "Address must include street, city, state, and pincode",
          });
        }
        pg.address = {
          street: address.street.trim(),
          city: address.city.trim(),
          state: address.state.trim(),
          pincode: address.pincode.trim(),
        };
      }

      if (description !== undefined) {
        if (typeof description !== "string") {
          return res.status(400).json({
            message: "Description must be text",
          });
        }
        pg.description = description.trim();
      }

      if (rent !== undefined) {
        if (
          rent === "" ||
          !Number.isFinite(Number(rent)) ||
          Number(rent) < 0
        ) {
          return res.status(400).json({
            message: "Rent must be a valid non-negative number",
          });
        }
        pg.rent = Number(rent);
      }

      for (const [field, value] of [
        ["amenities", req.body.amenities],
        ["images", req.body.images],
        ["rules", req.body.rules],
      ]) {
        if (value !== undefined) {
          if (!Array.isArray(value)) {
            return res.status(400).json({
              message: `${field[0].toUpperCase()}${field.slice(1)} must be an array`,
            });
          }
          pg[field] = value;
        }
      }

      if (
        req.body.isFeatured !== undefined &&
        typeof req.body.isFeatured !== "boolean"
      ) {
        return res.status(400).json({
          message: "isFeatured must be a boolean",
        });
      }

      if (
        req.body.isVerified !== undefined &&
        typeof req.body.isVerified !== "boolean"
      ) {
        return res.status(400).json({
          message: "isVerified must be a boolean",
        });
      }

      if (req.body.isFeatured !== undefined) {
        pg.isFeatured = req.body.isFeatured;
      }
      if (req.body.isVerified !== undefined) {
        pg.isVerified = req.body.isVerified;
      }
      if (req.body.foodMenu !== undefined) {
        if (!Array.isArray(req.body.foodMenu)) {
          return res.status(400).json({
            message: "Food menu must be an array",
          });
        }
        pg.foodMenu = req.body.foodMenu;
      }

      await pg.save();

      return res.status(200).json({
        message: "PG listing updated successfully",
        pg,
      });
    } catch (error) {
      console.error("Update PG error:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);


router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: "Invalid PG ID" });
      }

      const pg = await PG.findById(req.params.id);

      if (!pg) {
        return res.status(404).json({
          message: "PG listing not found",
        });
      }

      if (pg.ownerId.toString() !== req.user.userId) {
        return res.status(403).json({
          message: "You cannot delete another owner's PG",
        });
      }

      await Room.deleteMany({ pgId: pg._id });
      await pg.deleteOne();

      return res.status(200).json({
        message: "PG listing deleted successfully",
      });
    } catch (error) {
      console.error("Delete PG error:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);

// Add a room option to an existing PG
// Add a room to an existing PG
// Add a room with individual beds to an existing PG
router.post(
  "/:id/rooms",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const {
        roomNumber,
        roomType,
        floorNumber,
        bedNumbers,
        rent,
      } = req.body;

      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: "Invalid PG ID" });
      }

      // 1. Find the PG
      const pg = await PG.findById(req.params.id);

      if (!pg) {
        return res.status(404).json({
          message: "PG not found",
        });
      }

      // 2. Verify PG ownership
      if (pg.ownerId.toString() !== req.user.userId) {
        return res.status(403).json({
          message: "You are not authorized to add rooms to this PG",
        });
      }

      // 3. Validate required fields
      if (
        typeof roomNumber !== "string" ||
        !roomNumber.trim() ||
        typeof roomType !== "string" ||
        floorNumber === undefined ||
        rent === undefined ||
        !Array.isArray(bedNumbers) ||
        bedNumbers.length === 0
      ) {
        return res.status(400).json({
          message: "Room number, room type, floor, rent, and bed numbers are required",
        });
      }

      // 4. Validate numeric fields
      if (
        !Number.isInteger(Number(floorNumber)) ||
        Number(floorNumber) < 0 ||
        !Number.isFinite(Number(rent)) ||
        Number(rent) < 0
      ) {
        return res.status(400).json({
          message: "Invalid floor number or rent",
        });
      }

      // 5. Validate bed numbers
      const cleanedBedNumbers = bedNumbers.map((bed) =>
        typeof bed === "string" ? bed.trim() : ""
      );

      if (cleanedBedNumbers.some((bed) => !bed)) {
        return res.status(400).json({
          message: "Every bed must have a valid bed number",
        });
      }

      const uniqueBedNumbers = new Set(
        cleanedBedNumbers.map((bed) => bed.toLowerCase())
      );

      if (uniqueBedNumbers.size !== cleanedBedNumbers.length) {
        return res.status(400).json({
          message: "Duplicate bed numbers are not allowed",
        });
      }

      // 6. Check whether room number already exists in this PG
      const existingRoom = await Room.findOne({
        pgId: pg._id,
        roomNumber: roomNumber.trim(),
      });

      if (existingRoom) {
        return res.status(409).json({
          message: "This room number already exists in this PG",
        });
      }

      // 7. Create individual beds
      const beds = cleanedBedNumbers.map((bedNumber) => ({
        bedNumber,
        status: "available",
        residentId: null,
      }));

      // 8. Create room
      const room = await Room.create({
        pgId: pg._id,
        roomNumber: roomNumber.trim(),
        roomType,
        floorNumber: Number(floorNumber),
        beds,
        availableBeds: beds.length,
        rent: Number(rent),
      });

      return res.status(201).json({
        message: "Room added successfully",
        room,
      });

    } catch (error) {
      console.error("Add room error:", error);

      if (error.name === "ValidationError") {
        return res.status(400).json({
          message: error.message,
        });
      }

      return res.status(500).json({
        message: "Failed to add room",
      });
    }
  }
); 

// Assign an available bed to a tenant
router.put(
  "/:id/rooms/:roomId/beds/assign",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { tenantId, bedNumber } = req.body;
      const { id, roomId } = req.params;

      // Validate IDs
      if (
        !mongoose.Types.ObjectId.isValid(id) ||
        !mongoose.Types.ObjectId.isValid(roomId) ||
        !mongoose.Types.ObjectId.isValid(tenantId)
      ) {
        return res.status(400).json({
          message: "Invalid PG, room, or tenant ID",
        });
      }

      if (typeof bedNumber !== "string" || !bedNumber.trim()) {
        return res.status(400).json({
          message: "Bed number is required",
        });
      }

      // Find PG and verify ownership
      const pg = await PG.findById(id);

      if (!pg) {
        return res.status(404).json({ message: "PG not found" });
      }

      if (pg.ownerId.toString() !== req.user.userId) {
        return res.status(403).json({
          message: "You cannot manage beds in another owner's PG",
        });
      }

      // Verify tenant account
      const tenant = await User.findOne({
        _id: tenantId,
        role: "tenant",
      });

      if (!tenant) {
        return res.status(404).json({
          message: "Tenant not found",
        });
      }

      // Atomically assign only an available bed
      const room = await Room.findOneAndUpdate(
        {
          _id: roomId,
          pgId: pg._id,
          beds: {
            $elemMatch: {
              bedNumber: bedNumber.trim(),
              status: "available",
            },
          },
        },
        {
          $set: {
            "beds.$.status": "occupied",
            "beds.$.residentId": tenant._id,
          },
          $inc: { availableBeds: -1 },
        },
        { new: true, runValidators: true }
      );

      if (!room) {
        return res.status(409).json({
          message: "Bed is unavailable or does not exist in this room",
        });
      }

      return res.status(200).json({
        message: "Bed assigned successfully",
        room,
      });

    } catch (error) {
      console.error("Assign bed error:", error);
      return res.status(500).json({
        message: "Failed to assign bed",
      });
    }
  }
);

router.patch(
  "/:pgId/food-menu",
  authMiddleware,
  authorizeRoles("owner"),
  uploadFoodMenu.single("foodMenu"),
  async (req, res) => {
    let uploadedFilePath;

    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.pgId)) {
        return res.status(400).json({
          message: "Invalid PG ID.",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: "Please upload a food menu image.",
        });
      }

      uploadedFilePath = req.file.path;

      const pg = await PG.findOne({
        _id: req.params.pgId,
        ownerId: req.user.userId,
      });

      if (!pg) {
        await fs.unlink(uploadedFilePath).catch(() => {});

        return res.status(404).json({
          message: "PG not found or you are not authorized.",
        });
      }

      const oldMenu = pg.foodMenu;

      pg.foodMenu = `uploads/food-menus/${req.file.filename}`;

      await pg.save();

      // Delete the previous menu image after successful replacement.
      if (oldMenu) {
        const oldPath = path.join(__dirname, "..", oldMenu);
        await fs.unlink(oldPath).catch(() => {});
      }

      return res.status(200).json({
        message: "Food menu uploaded successfully.",
        foodMenu: pg.foodMenu,
      });
    } catch (error) {
      if (uploadedFilePath) {
        await fs.unlink(uploadedFilePath).catch(() => {});
      }

      console.error("Food menu upload error:", error);

      return res.status(500).json({
        message: "Failed to upload food menu.",
      });
    }
  }
);


router.patch(
  "/:pgId/rules",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { pgId } = req.params;
      const { rules } = req.body;

      if (!mongoose.Types.ObjectId.isValid(pgId)) {
        return res.status(400).json({
          message: "Invalid PG ID.",
        });
      }

      if (!Array.isArray(rules)) {
        return res.status(400).json({
          message: "Rules must be an array.",
        });
      }

      const cleanedRules = rules
        .map((rule) => String(rule).trim())
        .filter(Boolean);

      if (cleanedRules.length > 30) {
        return res.status(400).json({
          message: "You can add a maximum of 30 rules.",
        });
      }

      const pg = await PG.findOneAndUpdate(
        {
          _id: pgId,
          ownerId: req.user.userId,
        },
        { $set: { rules: cleanedRules } },
        { new: true, runValidators: true }
      );

      if (!pg) {
        return res.status(404).json({
          message: "PG not found or you are not authorized.",
        });
      }

      return res.status(200).json({
        message: "PG rules updated successfully.",
        rules: pg.rules,
      });
    } catch (error) {
      console.error("Update PG rules error:", error);

      return res.status(500).json({
        message: "Failed to update PG rules.",
      });
    }
  }
);


module.exports = router;
