const express = require("express");
const mongoose = require("mongoose");

const Payment = require("../models/payment");
const Booking = require("../models/Booking");

const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");
const requireVerifiedTenant = require("../middleware/requireVerifiedTenant");

const uploadReceipt = require("../middleware/uploadReceipt");
const fs = require("fs/promises");
const path = require("path");
const PG = require("../models/PG");


const router = express.Router();

// Tenant submits a payment receipt
router.post(
  "/",
  authMiddleware,
  authorizeRoles("tenant"),
  requireVerifiedTenant,
  uploadReceipt.single("receipt"),
  async (req, res) => {
    try {
      const { bookingId, billingMonth, amount } = req.body;

      // Check receipt
      if (!req.file) {
        return res.status(400).json({
          message: "Payment receipt is required.",
        });
      }

      // Validate booking ID
      if (!mongoose.Types.ObjectId.isValid(bookingId)) {
        await fs.unlink(req.file.path).catch(() => {});

        return res.status(400).json({
          message: "Invalid booking ID.",
        });
      }

      // Validate billing month
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(billingMonth || "")) {
        await fs.unlink(req.file.path).catch(() => {});

        return res.status(400).json({
          message: "Invalid billing month. Use YYYY-MM format.",
        });
      }

      // Validate payment amount
      const paymentAmount = Number(amount);

      if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
        await fs.unlink(req.file.path).catch(() => {});

        return res.status(400).json({
          message: "Enter a valid payment amount.",
        });
      }

      // Find tenant's booking
      const booking = await Booking.findOne({
        _id: bookingId,
        tenantId: req.user.userId,
      });

      if (!booking) {
        await fs.unlink(req.file.path).catch(() => {});

        return res.status(404).json({
          message: "Booking not found.",
        });
      }

      // Only approved bookings can submit rent payments
      if (booking.status !== "approved") {
        await fs.unlink(req.file.path).catch(() => {});

        return res.status(403).json({
          message: "Payment is allowed only for approved bookings.",
        });
      }

      // Calculate already submitted amounts for this month
      const existingPayments = await Payment.aggregate([
        {
          $match: {
            bookingId: booking._id,
            billingMonth,
            status: { $in: ["approved", "pending"] },
          },
        },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: "$amount" },
          },
        },
      ]);

      const alreadySubmitted = existingPayments[0]?.totalAmount || 0;

      // Prevent submitting more than the monthly rent
      if (alreadySubmitted + paymentAmount > booking.monthlyRent) {
        await fs.unlink(req.file.path).catch(() => {});

        return res.status(400).json({
          message: "Payment amount exceeds the remaining monthly rent.",
          remainingAmount: booking.monthlyRent - alreadySubmitted,
        });
      }

      // Create payment record
      const payment = await Payment.create({
        tenantId: booking.tenantId,
        bookingId: booking._id,
        pgId: booking.pgId,
        roomId: booking.roomId,
        billingMonth,
        monthlyRent: booking.monthlyRent,
        amount: paymentAmount,
        receipt: `uploads/receipts/${req.file.filename}`,
      });

      return res.status(201).json({
        message: "Payment submitted successfully. Waiting for owner verification.",
        payment,
      });
    } catch (error) {
      if (req.file) {
        await fs.unlink(req.file.path).catch(() => {});
      }

      console.error("Payment submission error:", error);

      return res.status(500).json({
        message: "Failed to submit payment.",
      });
    }
  }
);


// GET all payment records for the logged-in owner's PGs
router.get(
  "/owner",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      // Find all PGs belonging to this owner
      const PG = require("../models/PG");

      const ownerPGs = await PG.find({
        ownerId: req.user.userId,
      }).select("_id");

      const pgIds = ownerPGs.map((pg) => pg._id);

      // Fetch payments belonging to those PGs
      const payments = await Payment.find({
        pgId: { $in: pgIds },
      })
        .populate("tenantId", "name email")
        .populate("pgId", "name")
        .populate("roomId", "roomNumber")
        .populate("bookingId", "monthlyRent")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        message: "Payment records fetched successfully.",
        totalPayments: payments.length,
        payments,
      });
    } catch (error) {
      console.error("Fetch owner payments error:", error);

      return res.status(500).json({
        message: "Failed to fetch payment records.",
      });
    }
  }
);



// GET receipt image - owner only
router.get(
  "/:paymentId/receipt",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { paymentId } = req.params;

      if (!mongoose.Types.ObjectId.isValid(paymentId)) {
        return res.status(400).json({
          message: "Invalid payment ID.",
        });
      }

      // Find payment
      const payment = await Payment.findById(paymentId);

      if (!payment) {
        return res.status(404).json({
          message: "Payment record not found.",
        });
      }

      // Verify that this PG belongs to the logged-in owner
      const ownerPG = await PG.findOne({
        _id: payment.pgId,
        ownerId: req.user.userId,
      });

      if (!ownerPG) {
        return res.status(403).json({
          message: "You are not authorized to view this receipt.",
        });
      }

      // Build the actual file path on the server
      const filename = path.basename(payment.receipt);

      const receiptPath = path.join(
        __dirname,
        "../uploads/receipts",
        filename
      );

      // Check whether the image exists
      await fs.access(receiptPath);

      // Send image to browser
      return res.sendFile(receiptPath);

    } catch (error) {
      if (error.code === "ENOENT") {
        return res.status(404).json({
          message: "Receipt image not found.",
        });
      }

      console.error("Receipt viewing error:", error);

      return res.status(500).json({
        message: "Failed to open receipt.",
      });
    }
  }
);


// Owner approves or rejects a payment
router.patch(
  "/:paymentId/status",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { paymentId } = req.params;
      const { status, ownerResponse = "" } = req.body;

      // Validate payment ID
      if (!mongoose.Types.ObjectId.isValid(paymentId)) {
        return res.status(400).json({
          message: "Invalid payment ID.",
        });
      }

      // Validate status
      if (!["approved", "rejected"].includes(status)) {
        return res.status(400).json({
          message: "Status must be approved or rejected.",
        });
      }

      // Find payment
      const payment = await Payment.findById(paymentId);

      if (!payment) {
        return res.status(404).json({
          message: "Payment record not found.",
        });
      }

      // Check whether this PG belongs to the logged-in owner
      const ownerPG = await PG.findOne({
        _id: payment.pgId,
        ownerId: req.user.userId,
      });

      if (!ownerPG) {
        return res.status(403).json({
          message: "You are not authorized to update this payment.",
        });
      }

      // Only pending payments can be reviewed
      if (payment.status !== "pending") {
        return res.status(400).json({
          message: "This payment has already been reviewed.",
        });
      }

      payment.status = status;
      payment.ownerResponse = ownerResponse.trim();
      payment.reviewedBy = req.user.userId;
      payment.reviewedAt = new Date();

      await payment.save();

      return res.status(200).json({
        message: `Payment ${status} successfully.`,
        payment,
      });
    } catch (error) {
      console.error("Update payment status error:", error);

      return res.status(500).json({
        message: "Failed to update payment status.",
      });
    }
  }
);

// Get payment history of logged-in tenant
router.get(
  "/my",
  authMiddleware,
  authorizeRoles("tenant"),
  requireVerifiedTenant,
  async (req, res) => {
    try {
      const payments = await Payment.find({
        tenantId: req.user.userId,
      })
        .populate("pgId", "name")
        .populate("roomId", "roomNumber")
        .sort({ createdAt: -1 });

      const monthlySummary = {};

      payments.forEach((payment) => {
        const key = `${payment.bookingId}-${payment.billingMonth}`;

        if (!monthlySummary[key]) {
          monthlySummary[key] = {
            bookingId: payment.bookingId,
            billingMonth: payment.billingMonth,
            monthlyRent: payment.monthlyRent,
            approvedAmount: 0,
            pendingAmount: 0,
            remainingAmount: payment.monthlyRent,
          };
        }

        if (payment.status === "approved") {
          monthlySummary[key].approvedAmount += payment.amount;
        }

        if (payment.status === "pending") {
          monthlySummary[key].pendingAmount += payment.amount;
        }
      });

      Object.values(monthlySummary).forEach((summary) => {
        summary.remainingAmount = Math.max(
          0,
          summary.monthlyRent - summary.approvedAmount
        );

        summary.accountStatus =
          summary.remainingAmount === 0
            ? "paid"
            : summary.approvedAmount > 0
            ? "partially_paid"
            : "unpaid";
      });

      return res.status(200).json({
        message: "Payment history fetched successfully.",
        payments,
        monthlySummary: Object.values(monthlySummary),
      });
    } catch (error) {
      console.error("Tenant payment history error:", error);

      return res.status(500).json({
        message: "Failed to fetch payment history.",
      });
    }
  }
);



module.exports = router;