const crypto = require("crypto");
const Otp = require("../models/otp");
const User = require("../models/user");
const jwt = require("jsonwebtoken");

/**
 * Generate 6-digit numeric OTP.
 */
const generateNumericOtp = () => {
  return crypto.randomInt(100000, 999999).toString();
};

const hashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.COOKIE_SAME_SITE || "lax",
  path: "/api/v1/auth",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

/**
 * Generate JWT access + refresh tokens for OTP-based quick login.
 */
const generateAuthTokens = (user) => {
  if (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET) {
    throw new Error("Server JWT secrets are not configured.");
  }

  const accessToken = jwt.sign(
    { role: user.role },
    process.env.JWT_ACCESS_SECRET,
    {
      subject: user._id.toString(),
      expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || "15m",
    }
  );

  const refreshToken = jwt.sign(
    { tokenVersion: 1 },
    process.env.JWT_REFRESH_SECRET,
    {
      subject: user._id.toString(),
      expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "7d",
    }
  );

  return { accessToken, refreshToken };
};

const sendOtp = async (req, res) => {
  try {
    const { email, phone, purpose = "login" } = req.body;

    if (!email && !phone) {
      return res.status(400).json({
        success: false,
        message: "Email or phone number is required to send OTP.",
      });
    }

    const normalizedEmail = email ? email.trim().toLowerCase() : undefined;
    const normalizedPhone = phone ? phone.trim() : undefined;

    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    if (purpose === "login") {
      const userQuery = normalizedEmail ? { email: normalizedEmail } : { phone: normalizedPhone };
      const existingUser = await User.findOne(userQuery).select("_id isActive");
      if (!existingUser) {
        return res.status(404).json({
          success: false,
          message: "No account found with this email or phone number.",
        });
      }
      if (!existingUser.isActive) {
        return res.status(403).json({
          success: false,
          message: "Your account is inactive. Please contact support.",
        });
      }
    }

    const query = { purpose };
    if (normalizedEmail) query.email = normalizedEmail;
    if (normalizedPhone) query.phone = normalizedPhone;

    // Delete any existing pending OTPs for this recipient & purpose
    await Otp.deleteMany(query);

    const otpCode = generateNumericOtp();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes TTL

    await Otp.create({
      email: normalizedEmail,
      phone: normalizedPhone,
      otp: otpCode,
      purpose,
      expiresAt,
    });

    if (process.env.NODE_ENV !== "production") {
      console.log(`[Apni Chai OTP] Code for ${normalizedEmail || normalizedPhone}: ${otpCode}`);
    }

    return res.status(200).json({
      success: true,
      message: `OTP sent successfully to ${normalizedEmail || normalizedPhone}. Valid for 5 minutes.`,
      ...(process.env.NODE_ENV !== "production" && { devOtp: otpCode }),
    });
  } catch (error) {
    console.error("Send OTP error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to send OTP.",
    });
  }
};

const verifyOtp = async (req, res) => {
  try {
    const { email, phone, otp, purpose = "login" } = req.body;

    if (!otp || (!email && !phone)) {
      return res.status(400).json({
        success: false,
        message: "OTP code and email or phone are required.",
      });
    }

    const normalizedEmail = email ? email.trim().toLowerCase() : undefined;
    const normalizedPhone = phone ? phone.trim() : undefined;

    const query = {
      purpose,
      expiresAt: { $gt: new Date() },
      verified: false,
    };
    if (normalizedEmail) query.email = normalizedEmail;
    if (normalizedPhone) query.phone = normalizedPhone;

    const otpRecord = await Otp.findOne(query);

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired or is invalid. Please request a new one.",
      });
    }

    if (otpRecord.attempts >= 3) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(429).json({
        success: false,
        message: "Too many failed attempts. Please request a new OTP.",
      });
    }

    if (otpRecord.otp !== String(otp).trim()) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP code. Please try again.",
        remainingAttempts: 3 - otpRecord.attempts,
      });
    }

    otpRecord.verified = true;
    await otpRecord.save();

    if (purpose === "login") {
      const userQuery = normalizedEmail ? { email: normalizedEmail } : { phone: normalizedPhone };
      const user = await User.findOne(userQuery).select("+refreshTokenHash");

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "No registered account found for this email or phone.",
        });
      }

      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: "Your account is inactive. Please contact support.",
        });
      }

      const { accessToken, refreshToken } = generateAuthTokens(user);
      user.refreshTokenHash = hashToken(refreshToken);
      await user.save();

      res.cookie("refreshToken", refreshToken, getCookieOptions());

      const userObj = user.toObject();
      delete userObj.password;
      delete userObj.refreshTokenHash;

      return res.status(200).json({
        success: true,
        message: "OTP verified successfully. Login successful.",
        accessToken,
        user: userObj,
      });
    }

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully.",
      verified: true,
    });
  } catch (error) {
    console.error("Verify OTP error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to verify OTP.",
    });
  }
};

const resendOtp = async (req, res) => {
  return await sendOtp(req, res);
};

module.exports = {
  sendOtp,
  verifyOtp,
  resendOtp,
};
