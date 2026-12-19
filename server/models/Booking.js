
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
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

    bedId: {
  type: mongoose.Schema.Types.ObjectId,
  required: true,
},

    

    moveInDate: {
      type: Date,
      required: true,
    },

    monthlyRent: {
      type: Number,
      required: true,
      min: 0,
    },

    message: {
      type: String,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled"],
      default: "pending",
    },

    ownerResponse: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

bookingSchema.index({ tenantId: 1, createdAt: -1 });
bookingSchema.index({ pgId: 1, status: 1 });


module.exports = mongoose.model("Booking", bookingSchema);
