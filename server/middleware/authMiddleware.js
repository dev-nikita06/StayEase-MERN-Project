const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {
  try {
    // 1. Read the Authorization header
    const authHeader = req.headers.authorization;

    // 2. Check whether the token was provided
    if (!authHeader || !authHeader.startsWith("Bearer")) {
      return res.status(401).json({
        message: "Access denied. Token required.",
      });
    }

    // 3. Extract the token
    const token = authHeader.split(" ")[1];

    // 4. Verify the token's signature and expiry
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 5. Make the verified user details available to the route
    req.user = decoded;

    // 6. Continue to the next middleware or route
    next();
  } catch {
    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }
} 

module.exports = authMiddleware;
