
const mongoose = require("mongoose");

const tenantDocumentationSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true,
    },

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

    // Owner's physical document verification checklist
    formReceived: {
      type: Boolean,
      default: false,
    },

    identityVerified: {
      type: Boolean,
      default: false,
    },

    photoReceived: {
      type: Boolean,
      default: false,
    },

    parentDetailsVerified: {
      type: Boolean,
      default: false,
    },

    agreementSigned: {
      type: Boolean,
      default: false,
    },

    rulesAccepted: {
      type: Boolean,
      default: false,
    },
    // Tenant's checklist declarations
tenantChecklist: {
  tenantForm: { type: Boolean, default: false },
  identityProof: { type: Boolean, default: false },
  photographs: { type: Boolean, default: false },
  parentDetails: { type: Boolean, default: false },
  rentAgreement: { type: Boolean, default: false },
  rulesAcknowledgement: { type: Boolean, default: false },
},

// Private path of the uploaded signed form
signedForm: {
  type: String,
  default: "",
},

    // Tenant submits request after visiting owner/warden
    requestSubmitted: {
      type: Boolean,
      default: false,
    },

    submittedAt: {
      type: Date,
      default: null,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "submitted",
        "correction_required",
        "verified",
      ],
      default: "pending",
    },

    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    ownerNote: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "TenantDocumentation",
  tenantDocumentationSchema,
  "tenantdocumentations"
);
