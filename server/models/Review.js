
const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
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

    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },

    comment: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
);

// One review per tenant for each PG
reviewSchema.index(
  { tenantId: 1, pgId: 1 },
  { unique: true }
);

module.exports = mongoose.model("Review", reviewSchema);
