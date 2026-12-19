const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    // Tenant who submitted the payment
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Related booking
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },

    pgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PG",
      required: true,
    },

    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },

    // Example: "2026-12"
    billingMonth: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },

    // Monthly rent at the time of payment submission
    monthlyRent: {
      type: Number,
      required: true,
      min: 0,
    },

    // Amount submitted by tenant
    amount: {
      type: Number,
      required: true,
      min: 1,
    },

    // Uploaded receipt image path
    receipt: {
      type: String,
      required: true,
    },

    // Owner verification status
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    // Optional response from owner
    ownerResponse: {
      type: String,
      trim: true,
      default: "",
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Helps retrieve a tenant's monthly payment history
paymentSchema.index({
  tenantId: 1,
  bookingId: 1,
  billingMonth: 1,
  createdAt: -1,
});

// Helps owners retrieve payment records by PG and status
paymentSchema.index({
  pgId: 1,
  status: 1,
  createdAt: -1,
});

module.exports = mongoose.model("Payment", paymentSchema);