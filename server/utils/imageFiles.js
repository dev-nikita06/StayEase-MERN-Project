const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const serverRoot = path.join(__dirname, "..");

function getManagedImagePath(imagePath) {
  if (typeof imagePath !== "string") {
    return null;
  }

  const normalizedPath = imagePath.replace(/^\/+/, "");
  if (!/^uploads\/(?:pg-images|room-images)\/[A-Za-z0-9._-]+$/.test(normalizedPath)) {
    return null;
  }

  const resolvedPath = path.resolve(serverRoot, normalizedPath);
  const relativePath = path.relative(serverRoot, resolvedPath);
  return relativePath.startsWith(`uploads${path.sep}`) ? resolvedPath : null;
}

async function removeFiles(files) {
  for (const file of files || []) {
    if (!file || !file.path) {
      continue;
    }

    try {
      await fs.unlink(file.path);
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.error("Unable to remove uploaded image:", error);
      }
    }
  }
}

async function removeManagedImages(imagePaths) {
  for (const imagePath of imagePaths || []) {
    const filePath = getManagedImagePath(imagePath);
    if (!filePath) {
      continue;
    }

    try {
      await fs.unlink(filePath);
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.error("Unable to remove managed image:", error);
      }
    }
  }
}

async function getFileHash(filePath) {
  const contents = await fs.readFile(filePath);
  return crypto.createHash("sha256").update(contents).digest("hex");
}

async function findDuplicateImagePaths(existingPaths, newFiles) {
  const hashes = new Set();

  for (const imagePath of existingPaths || []) {
    const existingFile = getManagedImagePath(imagePath);
    if (!existingFile) {
      continue;
    }

    try {
      hashes.add(await getFileHash(existingFile));
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }
  }

  const duplicatePaths = [];
  const acceptedFiles = [];
  for (const file of newFiles || []) {
    const hash = await getFileHash(file.path);
    if (hashes.has(hash)) {
      duplicatePaths.push(file.path);
      continue;
    }
    hashes.add(hash);
    acceptedFiles.push(file);
  }

  return { acceptedFiles, duplicatePaths };
}

module.exports = {
  findDuplicateImagePaths,
  getManagedImagePath,
  removeFiles,
  removeManagedImages,
};
