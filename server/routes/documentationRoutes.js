const express = require("express");
const mongoose = require("mongoose");
const fs = require("fs/promises");
const path = require("path");

const TenantDocumentation = require("../models/TenantDocumentation");
const Booking = require("../models/Booking");
const PG = require("../models/PG");
const uploadDocumentation = require("../middleware/uploadDocumentation");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");

const router = express.Router();
const ownerChecklistFields = [
  "formReceived",
  "identityVerified",
  "photoReceived",
  "parentDetailsVerified",
  "agreementSigned",
  "rulesAccepted",
];
const tenantChecklistFields = [
  "tenantForm",
  "identityProof",
  "photographs",
  "parentDetails",
  "rentAgreement",
  "rulesAcknowledgement",
];

const uploadSignedForm = (req, res, next) => {
  uploadDocumentation.single("signedForm")(req, res, (error) => {
    if (!error) {
      return next();
    }

    const isFileTooLarge = error.code === "LIMIT_FILE_SIZE";
    return res.status(isFileTooLarge ? 413 : 400).json({
      message: isFileTooLarge
        ? "Signed form image must be no larger than 2 MB."
        : error.message || "Unable to upload signed form image.",
    });
  });
};

async function findOwnedDocumentation(documentationId, ownerId) {
  const documentation = await TenantDocumentation.findById(documentationId);

  if (!documentation) {
    return { documentation: null, notFound: true };
  }

  const pg = await PG.findOne({
    _id: documentation.pgId,
    ownerId,
  }).select("_id");

  if (!pg) {
    return { documentation: null, forbidden: true };
  }

  return { documentation };
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// Get logged-in tenant's documentation status.
router.get(
  "/my-status",
  authMiddleware,
  authorizeRoles("tenant"),
  async (req, res) => {
    try {
      const booking = await Booking.findOne({
        tenantId: req.user.userId,
        status: "approved",
      }).sort({ createdAt: -1 });

      if (!booking) {
        return res.status(200).json({
          verified: false,
          status: "pending",
          bookingId: null,
          ownerNote: "",
          message: "Your booking must be approved first.",
        });
      }

      const documentation = await TenantDocumentation.findOneAndUpdate(
        {
          bookingId: booking._id,
          tenantId: req.user.userId,
        },
        {
          $setOnInsert: {
            bookingId: booking._id,
            tenantId: req.user.userId,
            pgId: booking.pgId,
          },
        },
        {
          new: true,
          upsert: true,
          setDefaultsOnInsert: true,
        }
      );

      return res.status(200).json({
        verified: documentation.status === "verified",
        status: documentation.status,
        bookingId: booking._id,
        ownerNote: documentation.ownerNote,
        message:
          documentation.status === "verified"
            ? "Your documentation is verified."
            : "Your documentation verification is pending.",
      });
    } catch (error) {
      console.error("Fetch documentation status error:", error);

      return res.status(500).json({
        message: "Failed to fetch documentation status.",
      });
    }
  }
);

router.get(
  "/owner/submissions",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const ownerPGs = await PG.find({
        ownerId: req.user.userId,
      }).select("_id");
      const pgIds = ownerPGs.map((pg) => pg._id);

      const submissions = await TenantDocumentation.find({
        pgId: { $in: pgIds },
        status: { $in: ["submitted", "correction_required", "verified"] },
      })
        .populate("tenantId", "name email")
        .populate("pgId", "name address")
        .populate({
          path: "bookingId",
          select: "moveInDate monthlyRent status createdAt roomId",
          populate: {
            path: "roomId",
            select: "roomNumber",
          },
        })
        .sort({ submittedAt: -1 });

      const totalTenants = await Booking.countDocuments({
        pgId: { $in: pgIds },
        status: "approved",
      });

      return res.status(200).json({
        message: "Document submissions fetched successfully.",
        totalSubmissions: submissions.length,
        totalTenants,
        submissions,
      });
    } catch (error) {
      console.error("Fetch owner documentation error:", error);

      return res.status(500).json({
        message: "Failed to fetch document submissions.",
      });
    }
  }
);

router.post(
  "/:bookingId/submit",
  authMiddleware,
  authorizeRoles("tenant"),
  uploadSignedForm,
  async (req, res) => {
    let uploadedFilePath;

    try {
      const { bookingId } = req.params;

      if (!isValidObjectId(bookingId)) {
        return res.status(400).json({
          message: "Invalid booking ID.",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: "Please upload your signed form.",
        });
      }

      uploadedFilePath = req.file.path;
      const fileBytes = await fs.readFile(uploadedFilePath);
      const isJpeg =
        fileBytes[0] === 0xff &&
        fileBytes[1] === 0xd8 &&
        fileBytes[2] === 0xff;
      const isPng =
        fileBytes.length >= 8 &&
        fileBytes.subarray(0, 8).equals(
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
        );

      if (!isJpeg && !isPng) {
        await fs.unlink(uploadedFilePath);
        uploadedFilePath = null;
        return res.status(400).json({
          message: "The uploaded file is not a valid JPG or PNG image.",
        });
      }

      let requirements;
      try {
        requirements = JSON.parse(req.body.requirements);
      } catch {
        await fs.unlink(uploadedFilePath);
        uploadedFilePath = null;
        return res.status(400).json({
          message: "Invalid checklist data.",
        });
      }

      const allCompleted =
        requirements &&
        typeof requirements === "object" &&
        !Array.isArray(requirements) &&
        tenantChecklistFields.every(
          (field) => requirements[field] === true
        );

      if (!allCompleted) {
        await fs.unlink(uploadedFilePath);
        uploadedFilePath = null;
        return res.status(400).json({
          message: "Please complete all documentation requirements.",
        });
      }

      const booking = await Booking.findOne({
        _id: bookingId,
        tenantId: req.user.userId,
        status: "approved",
      });

      if (!booking) {
        await fs.unlink(uploadedFilePath);
        uploadedFilePath = null;
        return res.status(403).json({
          message: "Your booking must be approved before submission.",
        });
      }

      const documentation = await TenantDocumentation.findOne({
        bookingId: booking._id,
        tenantId: req.user.userId,
      });

      if (!documentation) {
        await fs.unlink(uploadedFilePath);
        uploadedFilePath = null;
        return res.status(404).json({
          message: "Documentation record not found.",
        });
      }

      if (!["pending", "correction_required"].includes(documentation.status)) {
        await fs.unlink(uploadedFilePath);
        uploadedFilePath = null;
        return res.status(400).json({
          message:
            "Your documentation cannot be submitted again at this stage.",
        });
      }

      const oldSignedForm = documentation.signedForm;
      documentation.tenantChecklist = Object.fromEntries(
        tenantChecklistFields.map((field) => [field, true])
      );
      documentation.signedForm = req.file.filename;
      documentation.requestSubmitted = true;
      documentation.submittedAt = new Date();
      documentation.status = "submitted";
      documentation.ownerNote = "";

      ownerChecklistFields.forEach((field) => {
        documentation[field] = false;
      });

      await documentation.save();
      uploadedFilePath = null;

      if (oldSignedForm) {
        const oldPath = path.resolve(
          __dirname,
          "..",
          "private-uploads",
          "documentation",
          path.basename(oldSignedForm)
        );
        await fs.unlink(oldPath).catch((error) => {
          if (error.code !== "ENOENT") {
            console.error("Unable to remove previous signed form:", error);
          }
        });
      }

      return res.status(200).json({
        message: "Documents submitted successfully for verification.",
        status: documentation.status,
      });
    } catch (error) {
      if (uploadedFilePath) {
        await fs.unlink(uploadedFilePath).catch(() => {});
      }

      console.error("Documentation submission error:", error);

      return res.status(500).json({
        message: "Failed to submit documents.",
      });
    }
  }
);

router.patch(
  "/owner/:documentationId/checklist",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { documentationId } = req.params;
      const updates = req.body;

      if (!isValidObjectId(documentationId)) {
        return res.status(400).json({
          message: "Invalid documentation ID.",
        });
      }

      if (
        !updates ||
        typeof updates !== "object" ||
        Array.isArray(updates) ||
        Object.keys(updates).length === 0 ||
        Object.keys(updates).some(
          (field) =>
            !ownerChecklistFields.includes(field) ||
            typeof updates[field] !== "boolean"
        )
      ) {
        return res.status(400).json({
          message: "Provide valid owner verification checklist values.",
        });
      }

      const owned = await findOwnedDocumentation(
        documentationId,
        req.user.userId
      );
      if (owned.notFound) {
        return res.status(404).json({
          message: "Documentation record not found.",
        });
      }
      if (owned.forbidden) {
        return res.status(403).json({
          message: "You are not authorized to review this documentation.",
        });
      }
      if (owned.documentation.status !== "submitted") {
        return res.status(409).json({
          message: "Only submitted documentation can be reviewed.",
        });
      }

      const documentation = await TenantDocumentation.findOneAndUpdate(
        { _id: documentationId, status: "submitted" },
        { $set: updates },
        { new: true, runValidators: true }
      );

      if (!documentation) {
        return res.status(409).json({
          message: "Documentation status changed. Refresh and try again.",
        });
      }

      return res.status(200).json({
        message: "Verification checklist updated.",
        documentation,
      });
    } catch (error) {
      console.error("Update owner verification checklist error:", error);

      return res.status(500).json({
        message: "Failed to update the verification checklist.",
      });
    }
  }
);

router.patch(
  "/owner/:documentationId/approve",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { documentationId } = req.params;

      if (!isValidObjectId(documentationId)) {
        return res.status(400).json({
          message: "Invalid documentation ID.",
        });
      }

      const owned = await findOwnedDocumentation(
        documentationId,
        req.user.userId
      );
      if (owned.notFound) {
        return res.status(404).json({
          message: "Documentation record not found.",
        });
      }
      if (owned.forbidden) {
        return res.status(403).json({
          message: "You are not authorized to review this documentation.",
        });
      }
      if (owned.documentation.status !== "submitted") {
        return res.status(409).json({
          message: "Only submitted documentation can be approved.",
        });
      }

      if (
        !ownerChecklistFields.every(
          (field) => owned.documentation[field] === true
        )
      ) {
        return res.status(400).json({
          message:
            "Complete all six owner verification checklist items before approving.",
        });
      }

      const checklistFilter = Object.fromEntries(
        ownerChecklistFields.map((field) => [field, true])
      );
      const documentation = await TenantDocumentation.findOneAndUpdate(
        {
          _id: documentationId,
          status: "submitted",
          ...checklistFilter,
        },
        {
          $set: {
            status: "verified",
            verifiedBy: req.user.userId,
            verifiedAt: new Date(),
          },
        },
        { new: true, runValidators: true }
      );

      if (!documentation) {
        return res.status(409).json({
          message:
            "Documentation changed during review. Refresh and try again.",
        });
      }

      return res.status(200).json({
        message: "Documentation approved and verified successfully.",
        documentation,
      });
    } catch (error) {
      console.error("Approve documentation error:", error);

      return res.status(500).json({
        message: "Failed to approve documentation.",
      });
    }
  }
);

router.patch(
  "/owner/:documentationId/correction",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { documentationId } = req.params;
      const { ownerNote } = req.body || {};

      if (!isValidObjectId(documentationId)) {
        return res.status(400).json({
          message: "Invalid documentation ID.",
        });
      }
      if (
        typeof ownerNote !== "string" ||
        !ownerNote.trim() ||
        ownerNote.trim().length > 1000
      ) {
        return res.status(400).json({
          message: "Enter a correction message of up to 1000 characters.",
        });
      }

      const owned = await findOwnedDocumentation(
        documentationId,
        req.user.userId
      );
      if (owned.notFound) {
        return res.status(404).json({
          message: "Documentation record not found.",
        });
      }
      if (owned.forbidden) {
        return res.status(403).json({
          message: "You are not authorized to review this documentation.",
        });
      }
      if (owned.documentation.status !== "submitted") {
        return res.status(409).json({
          message: "Only submitted documentation can be sent for correction.",
        });
      }

      const documentation = await TenantDocumentation.findOneAndUpdate(
        { _id: documentationId, status: "submitted" },
        {
          $set: {
            status: "correction_required",
            ownerNote: ownerNote.trim(),
          },
        },
        { new: true, runValidators: true }
      );

      if (!documentation) {
        return res.status(409).json({
          message:
            "Documentation status changed. Refresh and try again.",
        });
      }

      return res.status(200).json({
        message: "Correction request sent to the tenant.",
        documentation,
      });
    } catch (error) {
      console.error("Request documentation correction error:", error);

      return res.status(500).json({
        message: "Failed to request documentation corrections.",
      });
    }
  }
);

router.get(
  "/owner/:documentationId/signed-form",
  authMiddleware,
  authorizeRoles("owner"),
  async (req, res) => {
    try {
      const { documentationId } = req.params;

      if (!isValidObjectId(documentationId)) {
        return res.status(400).json({
          message: "Invalid documentation ID.",
        });
      }

      const owned = await findOwnedDocumentation(
        documentationId,
        req.user.userId
      );
      if (owned.notFound) {
        return res.status(404).json({
          message: "Documentation record not found.",
        });
      }
      if (owned.forbidden) {
        return res.status(403).json({
          message: "You are not authorized to view this form.",
        });
      }

      const signedForm = owned.documentation.signedForm;
      if (typeof signedForm !== "string" || !signedForm.trim()) {
        return res.status(404).json({
          message: "This documentation record has no signed form filename.",
        });
      }

      const storageDirectory = path.resolve(
        __dirname,
        "..",
        "private-uploads",
        "documentation"
      );
      const filename = path.basename(signedForm);
      const filePath = path.resolve(storageDirectory, filename);

      if (!filename || !filePath.startsWith(`${storageDirectory}${path.sep}`)) {
        return res.status(400).json({
          message: "Invalid signed form filename.",
        });
      }

      let fileStat;
      try {
        fileStat = await fs.stat(filePath);
      } catch (error) {
        if (error.code === "ENOENT") {
          return res.status(404).json({
            message: "Signed form file is missing from private storage.",
          });
        }
        throw error;
      }

      if (!fileStat.isFile()) {
        return res.status(404).json({
          message: "Signed form file is unavailable.",
        });
      }

      return res.sendFile(filePath, (error) => {
        if (!error || res.headersSent) {
          return;
        }

        console.error("Signed form viewing error:", error);
        res.status(500).json({
          message: "Unable to send the signed form image.",
        });
      });
    } catch (error) {
      console.error("Signed form API error:", error);

      return res.status(500).json({
        message: "Failed to retrieve signed form.",
      });
    }
  }
);

module.exports = router;
