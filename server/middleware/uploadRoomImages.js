const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadPath = path.join(__dirname, "../uploads/room-images");
fs.mkdirSync(uploadPath, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadPath),
  filename: (_req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueName}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp"]);

const uploadRoomImages = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.has(file.mimetype) && allowedExtensions.has(extension)) {
      return cb(null, true);
    }
    return cb(new Error("Only JPG, JPEG, PNG and WEBP images are allowed."));
  },
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 10,
  },
});

module.exports = uploadRoomImages;
