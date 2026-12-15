const express = require("express");
const { sendOtp, verifyOtp, resendOtp } = require("../controllers/otpcontroller");
const { createRateLimiter } = require("../middleware/ratelimitmiddleware");

const router = express.Router();

const otpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Too many OTP requests. Please wait before requesting another code.",
});

router.post("/send", otpLimiter, sendOtp);
router.post("/verify", otpLimiter, verifyOtp);
router.post("/resend", otpLimiter, resendOtp);

module.exports = router;
