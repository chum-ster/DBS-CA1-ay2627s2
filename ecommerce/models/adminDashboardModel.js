const { query } = require("../config/database");

const getSaleOrderSummary = async ({
  startDate = null,
  endDate = null,
  productType = null,
  ageGroup = null,
  orderStatus = null,
  sortBy = "order_date_desc",
}) => {
  const result = await query(
    `SELECT * FROM public.get_sale_order_summary($1, $2, $3, $4, $5, $6)`,
    [startDate, endDate, productType, ageGroup, orderStatus, sortBy],
  );
  return result.rows;
};

module.exports = { getSaleOrderSummary };
