const adminDashboardModel = require("../models/adminDashboardModel");

const getSaleOrderSummary = async (req, res) => {
  try {
    const { startDate, endDate, productType, ageGroup, orderStatus, sortBy } =
      req.query;

    const rows = await adminDashboardModel.getSaleOrderSummary({
      startDate: startDate || null,
      endDate: endDate || null,
      productType: productType || null,
      ageGroup: ageGroup || null,
      orderStatus: orderStatus || null,
      sortBy: sortBy || "order_date_desc",
    });

    const uniqueOrders = new Set(rows.map((r) => r.order_id ?? r.orderId)).size;
    const uniqueCustomers = new Set(
      rows.map((r) => r.customer_name ?? r.customerName),
    ).size;
    const totalRevenue = rows.reduce(
      (sum, r) => sum + Number(r.total_amount ?? r.totalAmount ?? 0),
      0,
    );
    const avgOrderValue = uniqueOrders ? totalRevenue / uniqueOrders : 0;

    res.json({
      success: true,
      kpis: {
        totalOrders: uniqueOrders,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        customers: uniqueCustomers,
        avgOrderValue: Number(avgOrderValue.toFixed(2)),
      },
      rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      success: false,
      message: "Failed to load sales order summary.",
    });
  }
};

module.exports = { getSaleOrderSummary };
