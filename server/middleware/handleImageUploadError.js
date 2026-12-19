const multer = require("multer");
const { removeFiles } = require("../utils/imageFiles");

async function handleImageUploadError(error, req, res, next) {
  if (!error) {
    return next();
  }

  await removeFiles(req.files);
  const message =
    error instanceof multer.MulterError
      ? error.code === "LIMIT_FILE_SIZE"
        ? "Each image must be 5 MB or smaller."
        : error.code === "LIMIT_FILE_COUNT"
          ? "You can upload a maximum of 10 images at a time."
          : error.message
      : error.message || "Image upload failed.";

  return res.status(400).json({ message });
}

module.exports = handleImageUploadError;
