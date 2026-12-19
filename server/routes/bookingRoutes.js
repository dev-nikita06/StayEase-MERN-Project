
const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const Booking = require("../models/Booking");
const PG = require("../models/PG");
const Room = require("../models/Room");

const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");
const TenantDocumentation = require("../models/TenantDocumentation");

// Create booking request
router.post(
  "/",
  authMiddleware,
  authorizeRoles("tenant"),
  async (req, res) => {
    try {
      const { pgId, roomId, bedId, moveInDate, message } = req.body;

      // 1. Validate required fields
      if (!pgId || !roomId || !bedId || !moveInDate) {
        return res.status(400).json({
          message: "PG, room, bed and move-in date are required",
        });
      }

      // 2. Validate MongoDB IDs
      if (
        !mongoose.Types.ObjectId.isValid(pgId) ||
        !mongoose.Types.ObjectId.isValid(roomId) ||
        !mongoose.Types.ObjectId.isValid(bedId)
      ) {
        return res.status(400).json({
          message: "Invalid PG, room or bed ID",
        });
      }

      // 3. Validate move-in date
      const parsedDate = new Date(moveInDate);

      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          message: "Invalid move-in date",
        });
      }

      // 4. Check existing active booking
      const existingBooking = await Booking.findOne({
        tenantId: req.user.userId,
        status: {
          $in: ["pending", "approved"],
        },
      });

      if (existingBooking) {
        return res.status(409).json({
          message:
            "You already have an active booking. Cancel your existing booking before requesting another one.",
        });
      }

      // 5. Check whether PG exists
      const pg = await PG.findById(pgId);

      if (!pg) {
        return res.status(404).json({
          message: "PG not found",
        });
      }

      // 6. Check whether room belongs to this PG
      const room = await Room.findOne({
        _id: roomId,
        pgId,
      });

      if (!room) {
        return res.status(404).json({
          message: "Room not found in this PG",
        });
      }

      // 7. Reserve selected bed atomically
      const updatedRoom = await Room.findOneAndUpdate(
        {
          _id: roomId,
          pgId,
          beds: {
            $elemMatch: {
              _id: bedId,
              status: "available",
            },
          },
        },
        {
          $set: {
            "beds.$.status": "reserved",
          },
          $inc: {
            availableBeds: -1,
          },
        },
        {
          new: true,
        }
      );

      if (!updatedRoom) {
        return res.status(409).json({
          message: "This bed is no longer available",
        });
      }
  
      try {
        // 8. Create booking record
        const booking = await Booking.create({
          tenantId: req.user.userId,
          pgId,
          roomId,
          bedId,
          moveInDate: parsedDate,
          monthlyRent: room.rent,
          message: message || "",
          status: "pending",
        });

        return res.status(201).json({
          message: "Booking request submitted successfully",
          booking,
        });
      } catch (error) {
        // 9. Release bed if booking creation fails
        await Room.updateOne(
          {
            _id: roomId,
            beds: {
              $elemMatch: {
                _id: bedId,
                status: "reserved",
                residentId: null,
              },
            },
          },
          {
            $set: {
              "beds.$.status": "available",
            },
            $inc: {
              availableBeds: 1,
            },
          }
        );

        throw error;
      }
    } catch (error) {
      console.error("Create booking error:", error);

      if (
        error.name === "ValidationError" ||
        error.name === "CastError"
      ) {
        return res.status(400).json({
          message: error.message,
        });
      }

      return res.status(500).json({
        message: "Failed to create booking request",
      });
    }
  }
);




// Owner fetches booking requests for their PGs
router.get(
  "/owner/my-bookings",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const ownerPGs = await PG.find({
        ownerId: req.user.userId,
      }).select("_id");

      const pgIds = ownerPGs.map((pg) => pg._id);

      const bookings = await Booking.find({
        pgId: { $in: pgIds },
      })
        .populate("tenantId", "name email")
        .populate("pgId", "name")
        .populate("roomId", "roomNumber")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        message: "Booking requests fetched successfully",
        totalBookings: bookings.length,
        bookings,
      });
    } catch (error) {
      console.error("Fetch owner bookings error:", error);

      return res.status(500).json({
        message: "Failed to fetch booking requests",
      });
    }
  }
);



// Owner approves or rejects a booking
router.patch(
  "/:bookingId/status",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { status, ownerResponse } = req.body;
      const { bookingId } = req.params;

      // Validate booking ID
      if (!mongoose.Types.ObjectId.isValid(bookingId)) {
        return res.status(400).json({
          message: "Invalid booking ID",
        });
      }

      // Only approve or reject is allowed
      if (!["approved", "rejected"].includes(status)) {
        return res.status(400).json({
          message: "Status must be approved or rejected",
        });
      }

      // Find booking
      const booking = await Booking.findById(bookingId);

      if (!booking) {
        return res.status(404).json({
          message: "Booking not found",
        });
      }

      // Verify that this booking belongs to the logged-in owner's PG
      const pg = await PG.findOne({
        _id: booking.pgId,
        ownerId: req.user.userId,
      });

      if (!pg) {
        return res.status(403).json({
          message: "You cannot manage this booking",
        });
      }

      // Only pending bookings can be processed
      if (booking.status !== "pending") {
        return res.status(400).json({
          message: "This booking has already been processed",
        });
      }

      // Update booking status first
      const updatedBooking = await Booking.findOneAndUpdate(
        {
          _id: bookingId,
          status: "pending",
        },
        {
          $set: {
            status,
            ownerResponse: ownerResponse || "",
          },
        },
        { new: true }
      );

      if (!updatedBooking) {
        return res.status(409).json({
          message: "Booking was already processed",
        });
      }

      // Update the selected bed
      const bedUpdate =
        status === "approved"
          ? {
              $set: {
                "beds.$.status": "occupied",
                "beds.$.residentId": booking.tenantId,
              },
            }
          : {
              $set: {
                "beds.$.status": "available",
                "beds.$.residentId": null,
              },
              $inc: {
                availableBeds: 1,
              },
            };

      const updatedRoom = await Room.findOneAndUpdate(
        {
          _id: booking.roomId,
          pgId: booking.pgId,
          beds: {
            $elemMatch: {
              _id: booking.bedId,
              status: "reserved",
            },
          },
        },
        bedUpdate,
        { new: true }
      );

      // Roll back booking status if bed update fails
      if (!updatedRoom) {
        await Booking.updateOne(
          { _id: bookingId, status },
          {
            $set: {
              status: "pending",
              ownerResponse: "",
            },
          }
        );

        return res.status(409).json({
          message: "Could not update the reserved bed",
        });
      }

      return res.status(200).json({
        message: `Booking ${status} successfully`,
        booking: updatedBooking,
      });
    } catch (error) {
      console.error("Update booking status error:", error);

      return res.status(500).json({
        message: "Failed to update booking status",
      });
    }
  }
);


router.patch(
  "/:bookingId/cancel",
  authMiddleware,
  authorizeRoles("tenant"),
  async (req, res) => {
    try {
      const { bookingId } = req.params;

      // 1. Validate booking ID
      if (!mongoose.Types.ObjectId.isValid(bookingId)) {
        return res.status(400).json({
          message: "Invalid booking ID",
        });
      }

      // 2. Find booking belonging to this tenant
      const booking = await Booking.findOne({
        _id: bookingId,
        tenantId: req.user.userId,
      });

      if (!booking) {
        return res.status(404).json({
          message: "Booking not found",
        });
      }

      // 3. Only pending bookings can be cancelled
      if (booking.status !== "pending") {
        return res.status(400).json({
          message: "Only pending bookings can be cancelled",
        });
      }

      // 4. Update booking status
      const updatedBooking = await Booking.findOneAndUpdate(
        {
          _id: bookingId,
          tenantId: req.user.userId,
          status: "pending",
        },
        {
          $set: {
            status: "cancelled",
          },
        },
        { new: true }
      );

      if (!updatedBooking) {
        return res.status(409).json({
          message: "Booking could not be cancelled",
        });
      }

      // 5. Release the reserved bed
      const updatedRoom = await Room.findOneAndUpdate(
        {
          _id: booking.roomId,
          pgId: booking.pgId,
          beds: {
            $elemMatch: {
              _id: booking.bedId,
              status: "reserved",
              residentId: null,
            },
          },
        },
        {
          $set: {
            "beds.$.status": "available",
          },
          $inc: {
            availableBeds: 1,
          },
        },
        { new: true }
      );

      // 6. Roll back booking if bed update fails
      if (!updatedRoom) {
        await Booking.updateOne(
          {
            _id: bookingId,
            status: "cancelled",
          },
          {
            $set: {
              status: "pending",
            },
          }
        );

        return res.status(409).json({
          message: "Could not release the reserved bed",
        });
      }

      return res.status(200).json({
        message: "Booking cancelled successfully",
        booking: updatedBooking,
      });
    } catch (error) {
      console.error("Cancel booking error:", error);

      return res.status(500).json({
        message: "Failed to cancel booking",
      });
    }
  }
);


// Tenant views their own bookings
router.get(
  "/my-bookings",
  authMiddleware,
  authorizeRoles("tenant"),
  async (req, res) => {
    try {
      const bookings = await Booking.find({
        tenantId: req.user.userId,
      })
        .populate("pgId", "name address rules")
        .populate("roomId", "roomNumber roomType")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        message: "Your bookings fetched successfully",
        totalBookings: bookings.length,
        bookings,
      });
    } catch (error) {
      console.error("Fetch tenant bookings error:", error);

      return res.status(500).json({
        message: "Failed to fetch your bookings",
      });
    }
  }
); 



router.patch(
  "/:bookingId/status",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { status, ownerResponse } = req.body;
      const { bookingId } = req.params;

      // Validate booking ID
      if (!mongoose.Types.ObjectId.isValid(bookingId)) {
        return res.status(400).json({
          message: "Invalid booking ID",
        });
      }

      // Only approve or reject is allowed
      if (!["approved", "rejected"].includes(status)) {
        return res.status(400).json({
          message: "Status must be approved or rejected",
        });
      }

      // Find booking
      const booking = await Booking.findById(bookingId);

      if (!booking) {
        return res.status(404).json({
          message: "Booking not found",
        });
      }

      // Verify booking belongs to logged-in owner's PG
      const pg = await PG.findOne({
        _id: booking.pgId,
        ownerId: req.user.userId,
      });

      if (!pg) {
        return res.status(403).json({
          message: "You cannot manage this booking",
        });
      }

      // Only pending bookings can be processed
      if (booking.status !== "pending") {
        return res.status(400).json({
          message: "This booking has already been processed",
        });
      }

      // Update booking status
      const updatedBooking = await Booking.findOneAndUpdate(
        {
          _id: bookingId,
          status: "pending",
        },
        {
          $set: {
            status,
            ownerResponse: ownerResponse || "",
          },
        },
        { new: true }
      );

      if (!updatedBooking) {
        return res.status(409).json({
          message: "Booking was already processed",
        });
      }

      // Update selected bed
      const bedUpdate =
        status === "approved"
          ? {
              $set: {
                "beds.$.status": "occupied",
                "beds.$.residentId": booking.tenantId,
              },
            }
          : {
              $set: {
                "beds.$.status": "available",
                "beds.$.residentId": null,
              },
              $inc: {
                availableBeds: 1,
              },
            };

      const updatedRoom = await Room.findOneAndUpdate(
        {
          _id: booking.roomId,
          pgId: booking.pgId,
          beds: {
            $elemMatch: {
              _id: booking.bedId,
              status: "reserved",
            },
          },
        },
        bedUpdate,
        { new: true }
      );

      // Roll back booking status if bed update fails
      if (!updatedRoom) {
        await Booking.updateOne(
          { _id: bookingId, status },
          {
            $set: {
              status: "pending",
              ownerResponse: "",
            },
          }
        );

        return res.status(409).json({
          message: "Could not update the reserved bed",
        });
      }

      // Create documentation record after successful approval
      if (status === "approved") {
        try {
          await TenantDocumentation.findOneAndUpdate(
            { bookingId: booking._id },
            {
              $setOnInsert: {
                bookingId: booking._id,
                tenantId: booking.tenantId,
                pgId: booking.pgId,
              },
            },
            {
              upsert: true,
              new: true,
              setDefaultsOnInsert: true,
            }
          );
        } catch (documentationError) {
          // Roll back booking status
          await Booking.updateOne(
            { _id: bookingId, status: "approved" },
            {
              $set: {
                status: "pending",
                ownerResponse: "",
              },
            }
          );

          // Restore bed to reserved state
          await Room.updateOne(
            {
              _id: booking.roomId,
              pgId: booking.pgId,
              "beds._id": booking.bedId,
              "beds.status": "occupied",
            },
            {
              $set: {
                "beds.$.status": "reserved",
                "beds.$.residentId": null,
              },
            }
          );

          throw documentationError;
        }
      }

      return res.status(200).json({
        message: `Booking ${status} successfully`,
        booking: updatedBooking,
      });
    } catch (error) {
      console.error("Update booking status error:", error);

      return res.status(500).json({
        message: "Failed to update booking status",
      });
    }
  }
);




module.exports = router;
 