
const mongoose = require("mongoose");

const pgSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    accommodationType: {
  type: String,
  enum: [
    "boys_pg",
    "girls_pg",
    "co_ed_pg",
    "university_hostel",
    "boys_hostel",
    "girls_hostel"
  ],
},
    address: {
  street: {
    type: String,
    required: true,
    trim: true
  },
  city: {
    type: String,
    required: true,
    trim: true
  },
  state: {
    type: String,
    required: true,
    trim: true
  },
  pincode: {
    type: String,
    required: true,
    trim: true
  }
},
       description: {
      type: String,
      trim: true,
      default: "",
    },
    rent: {
      type: Number,
      required: true,
      min: 0,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Used to select PGs for the homepage
    isFeatured: {
      type: Boolean,
      default: false,
    },

    // Only mark true after an authorized verification process
    isVerified: {
      type: Boolean,
      default: false,
    },

    // Optional cover image URL
    image: {
      type: String,
      default: "",
      trim: true,
    },

    images:{
      type:[String],
      default:[],
    },


    // Optional list of amenities
    amenities: {
      type: [String],
      default: [],
    },


  
     
    // PG rules
    rules: {
      type: [String],
      default: [],
    },

    // Weekly food menu
    foodMenu: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);
        
  

module.exports = mongoose.model("PG", pgSchema);
