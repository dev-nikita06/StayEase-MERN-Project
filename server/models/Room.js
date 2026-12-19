
const mongoose = require("mongoose");

const bedSchema = new mongoose.Schema({
  bedNumber: {
    type: String,
    required: true,
    trim: true,
  },

  status: {
    type: String,
    enum: ["available", "reserved", "occupied"],
    default: "available",
  },

  residentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
});

const roomSchema = new mongoose.Schema(
  {
    pgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PG",
      required: true,
    },
      roomNumber: {
  type: String,
  required: true,
  trim: true,
},

    floorNumber: {
      type: Number,
      required: true,
      min: 0,
    },
  

    roomType: {
      type: String,
      required: true,
      enum: [
        "Single Sharing",
        "Double Sharing",
        "Triple Sharing",
        "Four Sharing",
        "Five Sharing",
        "Dormitory",
      ],
    },

    beds: {
      type: [bedSchema],
      default: [],
    },

    image: {
      type: String,
      default: "",
      trim: true,
    },

    images: {
      type: [String],
      default: [],
    },

    // Maintained automatically from beds when bed records exist.
    // Retained for compatibility with existing room records.
    availableBeds: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },

    rent: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { timestamps: true }
);

// Keep availableBeds synchronized with individual bed records.
roomSchema.pre("validate", function () {
  if (this.beds && this.beds.length > 0) {
    this.availableBeds = this.beds.filter(
      (bed) => bed.status === "available"
    ).length;
  }
});

module.exports = mongoose.model("Room", roomSchema);
