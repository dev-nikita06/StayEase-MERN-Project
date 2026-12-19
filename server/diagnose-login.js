require("dotenv").config();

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
      reject(new Error("A PowerShell terminal is required for hidden password input."));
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
      const data = Buffer.from(chunk);
      for (const byte of data) {
        if (byte === 3) {
          cleanup();
          process.stdout.write("\n");
          reject(new Error("Password entry cancelled."));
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
  if (!process.env.MONGO_URI) {
    console.log("Database check unavailable: MONGO_URI is not configured.");
    return;
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);
    const email = await ask("Tenant email (not displayed in results): ");
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("password role");

    console.log(`Email match: ${user ? "yes" : "no"}`);
    if (!user) return;

    console.log(`Role: ${user.role}`);
    const password = await askHidden("Password (input hidden): ");
    const isPasswordValid = await bcrypt.compare(password, user.password);
    console.log(`Bcrypt verification: ${isPasswordValid ? "valid" : "invalid"}`);
  } catch (error) {
    if (error.message === "Password entry cancelled.") {
      console.log("Password check cancelled.");
      return;
    }
    if (error.message === "A PowerShell terminal is required for hidden password input.") {
      console.log(error.message);
      return;
    }
    console.log("Diagnostic failed. No connection details or credentials were displayed.");
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

main();
