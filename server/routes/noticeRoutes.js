
const express = require("express");
const router = express.Router();

const Notice = require("../models/Notice");
const PG = require("../models/PG");
const Booking = require("../models/Booking");

const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");
const requireVerifiedTenant = require("../middleware/requireVerifiedTenant");



// Get notices for PGs where the tenant has an approved booking
router.get(
  "/tenant/my-notices",
  authMiddleware,
  authorizeRoles("tenant"),
  requireVerifiedTenant,
  async (req, res) => {
    try {
      // Find PGs where this tenant has an approved booking
      const approvedPGs = await Booking.distinct("pgId", {
        tenantId: req.user.userId,
        status: "approved",
      });

      // Fetch notices only from those PGs
      const notices = await Notice.find({
        pgId: { $in: approvedPGs },
        $or: [
          { expiryDate: null },
          { expiryDate: { $gte: new Date() } },
        ],
      })
        .populate("pgId", "name")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        count: notices.length,
        notices,
      });
    } catch (error) {
      console.error("Get tenant notices error:", error);

      return res.status(500).json({
        message: "Unable to fetch tenant notices",
      });
    }
  }
);

// Create a notice
router.post(
  "/",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const {
        pgId,
        title,
        description,
        category,
        expiryDate,
      } = req.body;

      if (!pgId || !title?.trim() || !description?.trim()) {
        return res.status(400).json({
          message: "PG, title and description are required",
        });
      }

      const pg = await PG.findById(pgId);

      if (!pg) {
        return res.status(404).json({
          message: "PG not found",
        });
      }

      if (pg.ownerId.toString() !== req.user.userId) {
        return res.status(403).json({
          message: "You are not authorized to create notices for this PG",
        });
      }

      const notice = await Notice.create({
        pgId,
        ownerId: req.user.userId,
        title,
        description,
        category,
        expiryDate: expiryDate || null,
      });

      return res.status(201).json({
        message: "Notice created successfully",
        notice,
      });
    } catch (error) {
      console.error("Create notice error:", error);

      if (error.name === "ValidationError" || error.name === "CastError") {
        return res.status(400).json({
          message: error.message,
        });
      }

      return res.status(500).json({
        message: "Failed to create notice",
      });
    }
  }
);

// Get notices created by the logged-in owner
router.get(
  "/owner/my-notices",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const filter = {
        ownerId: req.user.userId,
      };

      if (req.query.pgId) {
        filter.pgId = req.query.pgId;
      }

      const notices = await Notice.find(filter)
        .populate("pgId", "name")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        count: notices.length,
        notices,
      });
    } catch (error) {
      console.error("Get notices error:", error);

      return res.status(500).json({
        message: "Unable to fetch notices",
      });
    }
  }
);

// Update a notice
router.put(
  "/:id",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const notice = await Notice.findOne({
        _id: req.params.id,
        ownerId: req.user.userId,
      });

      if (!notice) {
        return res.status(404).json({
          message: "Notice not found",
        });
      }

      const allowedFields = [
        "title",
        "description",
        "category",
        "expiryDate",
      ];

      allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) {
          notice[field] = req.body[field];
        }
      });

      await notice.save();

      return res.status(200).json({
        message: "Notice updated successfully",
        notice,
      });
    } catch (error) {
      console.error("Update notice error:", error);

      if (error.name === "ValidationError" || error.name === "CastError") {
        return res.status(400).json({
          message: error.message,
        });
      }

      return res.status(500).json({
        message: "Failed to update notice",
      });
    }
  }
);

// Delete a notice
router.delete(
  "/:id",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const notice = await Notice.findOneAndDelete({
        _id: req.params.id,
        ownerId: req.user.userId,
      });

      if (!notice) {
        return res.status(404).json({
          message: "Notice not found",
        });
      }

      return res.status(200).json({
        message: "Notice deleted successfully",
      });
    } catch (error) {
      console.error("Delete notice error:", error);

      return res.status(500).json({
        message: "Failed to delete notice",
      });
    }
  }
);

module.exports = router;
