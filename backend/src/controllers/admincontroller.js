const mongoose = require("mongoose");
const Order = require("../models/order");
const User = require("../models/user");
const Product = require("../models/product");
const Payment = require("../models/payment");

const getDashboardStats = async (req, res) => {
  try {
    const [
      totalOrders,
      totalCustomers,
      totalDeliveryPartners,
      totalUsers,
      totalProducts,
      pendingOrders,
      outForDeliveryOrders,
      deliveredOrders,
      cancelledOrders,
      revenueStats,
      codPendingStats,
      statusAggregation,
    ] = await Promise.all([
      Order.countDocuments(),
      User.countDocuments({ role: "customer" }),
      User.countDocuments({ role: { $in: ["delivery", "delivery_partner"] } }),
      User.countDocuments(),
      Product.countDocuments({ isAvailable: true }),
      Order.countDocuments({ orderStatus: { $in: ["placed", "confirmed", "preparing"] } }),
      Order.countDocuments({ orderStatus: "out_for_delivery" }),
      Order.countDocuments({ orderStatus: "delivered" }),
      Order.countDocuments({ orderStatus: "cancelled" }),
      Order.aggregate([
        { $match: { paymentStatus: "paid" } },
        { $group: { _id: null, totalRevenue: { $sum: "$totalAmount" } } },
      ]),
      Order.aggregate([
        { $match: { paymentMethod: "cod", paymentStatus: "pending", orderStatus: { $ne: "cancelled" } } },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),
      Order.aggregate([
        { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
      ]),
    ]);

    const ordersByStatus = {};
    for (const row of statusAggregation) {
      ordersByStatus[row._id] = row.count;
    }

    return res.status(200).json({
      success: true,
      stats: {
        totalOrders,
        totalCustomers,
        totalDeliveryPartners,
        totalUsers,
        totalProducts,
        pendingOrders,
        outForDeliveryOrders,
        deliveredOrders,
        cancelledOrders,
        totalRevenue: revenueStats[0]?.totalRevenue || 0,
        codPendingAmount: codPendingStats[0]?.total || 0,
        ordersByStatus,
      },
    });
  } catch (error) {
    console.error("Dashboard stats error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve dashboard statistics.",
    });
  }
};

const getAllOrders = async (req, res) => {
  try {
    const { status, paymentStatus, search, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 20);
    const skip = (pageNum - 1) * limitNum;

    const filter = {};
    if (status) filter.orderStatus = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { orderNumber: { $regex: q, $options: "i" } },
        { "deliveryAddress.fullName": { $regex: q, $options: "i" } },
        { "deliveryAddress.phone": { $regex: q, $options: "i" } },
        { "deliveryAddress.city": { $regex: q, $options: "i" } },
      ];
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate("user", "name email phone")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Order.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: orders.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      orders,
    });
  } catch (error) {
    console.error("Admin get all orders error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve orders.",
    });
  }
};

const getAdminOrderDetail = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const [order, payment] = await Promise.all([
      Order.findById(id).populate("user", "name email phone role"),
      Payment.findOne({ order: id }),
    ]);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      order,
      payment: payment || null,
    });
  } catch (error) {
    console.error("Admin order detail error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve order details.",
    });
  }
};

const updateOrderPaymentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentStatus } = req.body;
    const allowed = ["pending", "paid", "failed", "refunded"];

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    if (!paymentStatus || !allowed.includes(paymentStatus)) {
      return res.status(400).json({
        success: false,
        message: `paymentStatus must be one of: ${allowed.join(", ")}`,
      });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    order.paymentStatus = paymentStatus;
    await order.save();

    await Payment.findOneAndUpdate(
      { order: order._id },
      { status: paymentStatus === "paid" ? "completed" : paymentStatus === "refunded" ? "refunded" : paymentStatus === "failed" ? "failed" : "pending" }
    );

    return res.status(200).json({
      success: true,
      message: `Payment status updated to '${paymentStatus}'.`,
      order,
    });
  } catch (error) {
    console.error("Update payment status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update payment status.",
    });
  }
};

const getAllUsers = async (req, res) => {
  try {
    const { role, isActive, search, page = 1, limit = 50 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 50);
    const skip = (pageNum - 1) * limitNum;

    const filter = {};
    if (role) filter.role = role;
    if (isActive === "true") filter.isActive = true;
    if (isActive === "false") filter.isActive = false;
    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { email: { $regex: q, $options: "i" } },
        { phone: { $regex: q, $options: "i" } },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("-password -refreshTokenHash")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: users.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      users,
    });
  } catch (error) {
    console.error("Admin get all users error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve users.",
    });
  }
};

const toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const currentAdminId = req.user?.id || req.user?._id;

    if (id === currentAdminId) {
      return res.status(400).json({
        success: false,
        message: "You cannot deactivate your own active admin account.",
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    user.isActive = !user.isActive;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `User account is now ${user.isActive ? "active" : "inactive"}.`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error("Toggle user status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update user status.",
    });
  }
};

const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    const currentAdminId = req.user?.id || req.user?._id;
    const allowedRoles = ["customer", "admin", "delivery", "delivery_partner"];

    if (!role || !allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Role must be one of: ${allowedRoles.join(", ")}`,
      });
    }

    if (id === currentAdminId && role !== "admin") {
      return res.status(400).json({
        success: false,
        message: "You cannot remove your own admin role.",
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    user.role = role;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `${user.name}'s role updated to '${role}'.`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error("Update user role error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update user role.",
    });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const currentAdminId = req.user?.id || req.user?._id;

    if (id === currentAdminId) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own admin account.",
      });
    }

    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `User '${deleted.email}' deleted successfully.`,
    });
  } catch (error) {
    console.error("Delete user error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete user.",
    });
  }
};

module.exports = {
  getDashboardStats,
  getAllOrders,
  getAdminOrderDetail,
  updateOrderPaymentStatus,
  getAllUsers,
  toggleUserStatus,
  updateUserRole,
  deleteUser,
};
