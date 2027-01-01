const express = require("express");
const router = express.Router();
const adminDashboardController = require("../controllers/adminDashboardController");
const { verifyToken } = require("../middleware/auth");

const requireAdmin = (req, res, next) => {
  const rawRole =
    req.user?.role ??
    req.user?.role_id ??
    req.user?.user_role ??
    req.user?.type;

  const isAdmin =
    rawRole === 1 ||
    Number(rawRole) === 1 ||
    String(rawRole || "").toLowerCase() === "admin" ||
    req.user?.isAdmin === true;

  if (!isAdmin) {
    return res.status(403).json({
      success: false,
      message: "Admin access required.",
    });
  }

  next();
};

router.get(
  "/dashboard/sales-order-summary",
  verifyToken,
  requireAdmin,
  adminDashboardController.getSaleOrderSummary,
);

module.exports = router;
