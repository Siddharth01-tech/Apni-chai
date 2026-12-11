const express = require("express");
const {
  getDashboardStats,
  getAllOrders,
  getAdminOrderDetail,
  updateOrderPaymentStatus,
  getAllUsers,
  toggleUserStatus,
  updateUserRole,
  deleteUser,
} = require("../controllers/admincontroller");
const { protect } = require("../middleware/authmiddleware");
const { adminOnly } = require("../middleware/adminmiddleware");

const router = express.Router();

router.use(protect);
router.use(adminOnly);

router.get("/dashboard", getDashboardStats);
router.get("/orders", getAllOrders);
router.get("/orders/:id", getAdminOrderDetail);
router.patch("/orders/:id/payment", updateOrderPaymentStatus);
router.get("/users", getAllUsers);
router.patch("/users/:id/status", toggleUserStatus);
router.patch("/users/:id/role", updateUserRole);
router.delete("/users/:id", deleteUser);

module.exports = router;
