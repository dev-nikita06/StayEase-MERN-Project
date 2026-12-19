const express = require ('express');
const bcrypt = require ('bcrypt');
const User = require ('../models/user');
const jwt = require("jsonwebtoken");
const authMiddleware = require("../middleware/authMiddleware")
const authorizeRoles = require("../middleware/authorizeRoles");

const router = express.Router();

router.use(express.json());

router.post('/register', async(req, res) =>{
    try{
        const { name, email, password, role } = req.body;

        if(!name || !email || !password){
            return res.status(400).json({ message: 'Please provide all required fields' });
        }

        if(password.length < 8){
            return res.status(400).json({ message: 'Password must be at least 8 characters long' });
        }

        if(role && !['tenant', 'owner'].includes(role)){
            return res.status(400).json({ message: 'Role must be tenant or owner' });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({
      email: normalizedEmail,
       });

      if (existingUser) {
      return res.status(409).json({
        message: "Email is already registered",
      });
      }

    // 5. Hash the password
    const hashedPassword = await bcrypt.hash(password, 12);

    // 6. Create and save the user
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: role || "tenant",
    });

    // 7. Return safe user information
    return res.status(201).json({
      message: "Registration successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    // Handle duplicate-email index errors too
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email is already registered",
      });
    }

    console.error("Registration error:", error.message);

    return res.status(500).json({
      message: "Internal server error",
    });
  }

  

});
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Validate input
    if (!email?.trim() || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    // 2. Find user by email
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password",
      }); 
    }

    // 3. Compare entered password with stored hash
    const isPasswordValid = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        userId: user._id.toString(),
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    return res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
});


router.get("/me", authMiddleware, async (req, res) => {
  try {
    // Find the user using the verified token's user ID
    const user = await User.findById(req.user.userId)
      .select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    return res.status(200).json({
      message: "Profile fetched successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Profile error:", error.message);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
});

router.get(
  "/owner-test",
  authMiddleware,
  authorizeRoles("owner"),
  (req, res) => {
    return res.status(200).json({
      message: "Welcome, PG owner!",
      user: req.user,
    });
  }
);



module.exports = router;
