const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");

const authRoutes = require("./routes/authroutes");
const userRoutes = require("./routes/userroutes");
const productRoutes = require("./routes/productroutes");
const categoryRoutes = require("./routes/categoryroutes");
const cartRoutes = require("./routes/cartroutes");
const orderRoutes = require("./routes/orderroutes");
const paymentRoutes = require("./routes/paymentroutes");
const reviewRoutes = require("./routes/reviewroutes");
const deliveryRoutes = require("./routes/deliveryroutes");
const adminRoutes = require("./routes/adminroutes");
const recommendationRoutes = require("./routes/recommendationroutes");
const otpRoutes = require("./routes/otproutes");
const uploadRoutes = require("./routes/uploadroutes");

const app = express();

// Security headers.
app.use(helmet());

// CORS configuration (supports configured CLIENT_URL and local Vite dev origins).
const configuredOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (configuredOrigins.includes(origin)) return callback(null, true);
      if (
        process.env.NODE_ENV !== "production" &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// Parse incoming JSON requests.
app.use(express.json({ limit: "10kb" }));

// Parse URL-encoded requests.
app.use(
  express.urlencoded({
    extended: true,
    limit: "10kb",
  })
);

// Read HTTP-only cookies.
app.use(cookieParser());

// Health check route.
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Apni Chai API is running.",
  });
});

// API routes.
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/cart", cartRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/delivery", deliveryRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/recommendations", recommendationRoutes);
app.use("/api/v1/otp", otpRoutes);
app.use("/api/v1/upload", uploadRoutes);

// Handle unknown routes.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global error handler.
app.use((err, req, res, next) => {
  console.error("Global error:", err.message);

  if (res.headersSent) {
    return next(err);
  }

  res.status(err.status || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? "Something went wrong."
        : err.message,
  });
});

module.exports = app;