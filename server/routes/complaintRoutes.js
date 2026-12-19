
const express = require("express");
const mongoose = require("mongoose");
const Complaint = require("../models/Complaints");
const PG = require("../models/PG");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");
const Booking = require("../models/Booking");
const requireVerifiedTenant = require("../middleware/requireVerifiedTenant");

const router = express.Router();

// POST /api/complaints
// Tenant submits a complaint
router.post(
  "/",
  authMiddleware,
  authorizeRoles("tenant"),
  requireVerifiedTenant,
  async (req, res) => {
    try {
      const { pgId, title, description } = req.body;

      if (!pgId || !title?.trim() || !description?.trim()) {
        return res.status(400).json({
          message: "PG ID, title, and description are required",
        });
      }

      if (!mongoose.isValidObjectId(pgId)) {
        return res.status(400).json({
          message: "Invalid PG ID",
        });
      }

      const pg = await PG.findById(pgId);

      if (!pg) {
        return res.status(404).json({
          message: "PG not found",
        });
      }

      // Check whether the tenant has an approved booking for this PG
const approvedBooking = await Booking.findOne({
  tenantId: req.user.userId,
  pgId: pgId,
  status: "approved",
});

if (!approvedBooking) {
  return res.status(403).json({
    message: "You can only submit complaints for a PG where you have an approved booking.",
  });
}

      const complaint = await Complaint.create({
        tenantId: req.user.userId,
        pgId,
        title: title.trim(),
        description: description.trim(),
      });

      return res.status(201).json({
        message: "Complaint submitted successfully",
        complaint,
      });
    } catch (error) {
      console.error("Complaint creation error:", error.message);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);


/* GET /api/complaints
   Owner views complaints for their own PGs
*/
router.get(
  "/",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      // Find PGs owned by the logged-in owner
      const ownerPGs = await PG.find({
        ownerId: req.user.userId,
      }).select("_id");

      const pgIds = ownerPGs.map((pg) => pg._id);

      // Find complaints only for those PGs
      const complaints = await Complaint.find({
        pgId: { $in: pgIds },
      })
        .populate("tenantId", "name")
        .populate("pgId", "name address")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        totalComplaints: complaints.length,
        complaints,
      });
    } catch (error) {
      console.error("Fetch complaints error:", error.message);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);


/* PATCH /api/complaints/:id/status
   Owner updates a complaint's status
*/
router.patch(
  "/:id/status",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status, ownerResponse } = req.body;

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          message: "Invalid complaint ID",
        });
      }

      const allowedStatuses = [
        "pending",
        "in-progress",
        "resolved",
      ];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          message: "Status must be pending, in-progress, or resolved",
        });
      }

      const complaint = await Complaint.findById(id);

      if (!complaint) {
        return res.status(404).json({
          message: "Complaint not found",
        });
      }

      // Verify that the complaint belongs to this owner's PG
      const pg = await PG.findOne({
        _id: complaint.pgId,
        ownerId: req.user.userId,
      });

      if (!pg) {
        return res.status(403).json({
          message: "You cannot update complaints for this PG",
        });
      }

      complaint.status = status;
      if (ownerResponse !== undefined) {
        if(typeof ownerResponse !== "string") {
          return res.status(400).json({
            message: "Owner response must be a string",
          });
        }
  complaint.ownerResponse = ownerResponse.trim();
}
      await complaint.save();

      return res.status(200).json({
        message: "Complaint status updated successfully",
        complaint,
      });
    } catch (error) {
      console.error("Update complaint status error:", error.message);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);


/* GET /api/complaints/my
   Tenant views their own complaints
*/
router.get(
  "/my",
  authMiddleware,
  authorizeRoles("tenant"),
  requireVerifiedTenant,
  async (req, res) => {
    try {
      const complaints = await Complaint.find({
        tenantId: req.user.userId,
      })
        .populate("pgId", "name address") 
        .sort({ createdAt: -1 });

      return res.status(200).json({
        totalComplaints: complaints.length,
        complaints,
      });
    } catch (error) {
      console.error("Fetch tenant complaints error:", error.message);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);





module.exports = router;
