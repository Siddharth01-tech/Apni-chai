
const express = require("express");

const {
  register,
  login,
  logout,
  refreshAccessToken,
  getMe,
} = require("../controllers/authcontroller");

const { protect } = require("../middleware/authmiddleware");
const { createRateLimiter } = require("../middleware/ratelimitmiddleware");

const router = express.Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many authentication attempts. Please wait a few minutes and try again.",
});

// Public routes
router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);

// Refresh token is read from the HTTP-only cookie.
// It does not require the access-token middleware.
router.post("/refresh", refreshAccessToken);

// Protected routes
router.post("/logout", protect, logout);
router.get("/me", protect, getMe);

module.exports = router;
