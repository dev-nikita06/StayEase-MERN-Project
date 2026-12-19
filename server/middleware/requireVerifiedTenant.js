const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const TenantDocumentation = require("../models/TenantDocumentation");

async function requireVerifiedTenant(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.user?.userId)) {
      return res.status(401).json({
        message: "Invalid tenant account.",
      });
    }

    const documentation = await TenantDocumentation.findOne({
      tenantId: req.user.userId,
      status: "verified",
    }).select("bookingId");

    if (
      !documentation ||
      !(await Booking.exists({
        _id: documentation.bookingId,
        tenantId: req.user.userId,
        status: "approved",
      }))
    ) {
      return res.status(403).json({
        message:
          "Owner verification is required to access this tenant feature.",
      });
    }

    return next();
  } catch (error) {
    console.error("Tenant documentation access check error:", error);

    return res.status(500).json({
      message: "Unable to verify tenant dashboard access.",
    });
  }
}

module.exports = requireVerifiedTenant;
