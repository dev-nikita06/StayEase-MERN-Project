const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Absolute path to receipt storage folder
const uploadPath = path.join(__dirname, "../uploads/receipts");

// Create folder automatically if it doesn't exist
fs.mkdirSync(uploadPath, { recursive: true });

// Configure where uploaded receipts will be stored
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadPath);
  },

  filename: (req, file, cb) => {
    const uniqueName =
      Date.now() + "-" + Math.round(Math.random() * 1e9);

    cb(
      null,
      uniqueName + path.extname(file.originalname).toLowerCase()
    );
  },
});

// Allow only image files
const fileFilter = (req, file, cb) => {
  const allowedTypes = ["image/jpeg", "image/png"];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPG and PNG images are allowed."));
  }
};

// Configure Multer
const uploadReceipt = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB
  },
});

module.exports = uploadReceipt;