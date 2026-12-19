
const express = require("express");
const mongoose = require("mongoose");
const Review = require("../models/Review");
const PG = require("../models/PG");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");

const router = express.Router();

// POST /api/reviews/:pgId
router.post(
  "/:pgId",
  authMiddleware,
  authorizeRoles("tenant"),
  async (req, res) => {
    try {
      const { pgId } = req.params;
      const { rating, comment } = req.body;

      // Validate the PG ID
      if (!mongoose.isValidObjectId(pgId)) {
        return res.status(400).json({
          message: "Invalid PG ID",
        });
      }

      // Check whether the PG exists
      const pg = await PG.findById(pgId);

      if (!pg) {
        return res.status(404).json({
          message: "PG listing not found",
        });
      }

      // Validate rating
      if (
        !Number.isInteger(rating) ||
        rating < 1 ||
        rating > 5
      ) {
        return res.status(400).json({
          message: "Rating must be an integer between 1 and 5",
        });
      }

      // Validate comment
      if (typeof comment !== "string" || !comment.trim()) {
        return res.status(400).json({
          message: "Comment is required",
        });
      }

      const review = await Review.create({
        tenantId: req.user.userId,
        pgId,
        rating,
        comment: comment.trim(),
      });

      return res.status(201).json({
        message: "Review created successfully",
        review,
      });
    } catch (error) {
      // Duplicate review: unique index violation
      if (error.code === 11000) {
        return res.status(409).json({
          message: "You have already reviewed this PG",
        });
      }

      console.error("Create review error:", error);

      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);


 // GET /api/reviews/:pgId
router.get("/:pgId", async (req, res) => {
  try {
    const { pgId } = req.params;

    // Validate the PG ID
    if (!mongoose.isValidObjectId(pgId)) {
      return res.status(400).json({
        message: "Invalid PG ID",
      });
    }

    // Check whether the PG exists
    const pg = await PG.findById(pgId);

    if (!pg) {
      return res.status(404).json({
        message: "PG listing not found",
      });
    }

    // Fetch reviews for this PG
    const reviews = await Review.find({ pgId })
      .populate("tenantId", "name")
      .sort({ createdAt: -1 });

    // Calculate average rating
    const totalReviews = reviews.length;

    const averageRating =
      totalReviews === 0
        ? 0
        : Number(
            (
              reviews.reduce((sum, review) => sum + review.rating, 0) /
              totalReviews
            ).toFixed(1)
          );

    return res.status(200).json({
      pgId,
      totalReviews,
      averageRating,
      reviews,
    });
  } catch (error) {
    console.error("Get reviews error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
});

module.exports = router;
