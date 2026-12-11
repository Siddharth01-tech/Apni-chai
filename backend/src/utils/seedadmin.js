const bcrypt = require("bcryptjs");
const User = require("../models/user");

const getAdminCredentials = () => ({
  email: (process.env.ADMIN_EMAIL || "admin@apnichai.com").trim().toLowerCase(),
  password: process.env.ADMIN_PASSWORD || "ApniChai@Admin2026",
  name: process.env.ADMIN_NAME || "Apni Chai Admin",
});

/**
 * Ensures the special Apni Chai admin account exists in MongoDB.
 */
const ensureAdminUser = async () => {
  const { email, password, name } = getAdminCredentials();
  if (!email || !password) return null;

  let admin = await User.findOne({ email }).select("+password");

  if (!admin) {
    const hashedPassword = await bcrypt.hash(password, 12);
    admin = await User.create({
      name,
      email,
      phone: "+91 90000 00000",
      password: hashedPassword,
      role: "admin",
      isActive: true,
    });
    console.log(`[Admin Seed] Created special admin account: ${email}`);
    return admin;
  }

  let updated = false;
  if (admin.role !== "admin") {
    admin.role = "admin";
    updated = true;
  }
  if (!admin.isActive) {
    admin.isActive = true;
    updated = true;
  }

  if (updated) {
    await admin.save();
  }

  return admin;
};

module.exports = {
  getAdminCredentials,
  ensureAdminUser,
};
