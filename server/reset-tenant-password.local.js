const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const readline = require("readline");
const User = require("./models/user");

function ask(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

function askHidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
      reject(new Error("A terminal is required for hidden password input."));
      return;
    }

    const chunks = [];
    process.stdout.write(question);
    process.stdin.setRawMode(true);
    process.stdin.resume();

    function cleanup() {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener("data", onData);
    }

    function onData(chunk) {
      for (const byte of Buffer.from(chunk)) {
        if (byte === 3 || byte === 4) {
          cleanup();
          process.stdout.write("\n");
          reject(new Error("Input cancelled."));
          return;
        }

        if (byte === 13 || byte === 10) {
          cleanup();
          process.stdout.write("\n");
          resolve(Buffer.concat(chunks).toString("utf8"));
          return;
        }

        if (byte === 8 || byte === 127) {
          if (chunks.length) chunks.pop();
          continue;
        }

        chunks.push(Buffer.from([byte]));
      }
    }

    process.stdin.on("data", onData);
  });
}

async function main() {
  try {
    if (!process.env.MONGO_URI) {
      console.log("Password reset unavailable: database configuration is missing.");
      process.exitCode = 1;
      return;
    }

    await mongoose.connect(process.env.MONGO_URI);

    const email = (await ask("Tenant email: ")).trim().toLowerCase();
    const user = await User.findOne({ email }).select("_id role");

    if (!user || user.role !== "tenant") {
      console.log("No matching tenant account found.");
      process.exitCode = 1;
      return;
    }

    const password = await askHidden("New password (input hidden): ");
    const confirmation = await askHidden("Confirm new password (input hidden): ");

    if (password.length < 8) {
      console.log("Password must be at least 8 characters long.");
      process.exitCode = 1;
      return;
    }

    if (password !== confirmation) {
      console.log("The passwords did not match.");
      process.exitCode = 1;
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await User.updateOne(
      { _id: user._id },
      { $set: { password: passwordHash } },
      { runValidators: true, timestamps: false }
    );

    if (result.matchedCount !== 1) {
      console.log("Tenant account was not updated.");
      process.exitCode = 1;
      return;
    }

    console.log("Tenant password updated successfully.");
  } catch {
    console.error(
      "Password reset failed. No credential or database details were displayed."
    );
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {
      console.error("Database disconnect failed.");
      process.exitCode = 1;
    });
  }
}

main();
