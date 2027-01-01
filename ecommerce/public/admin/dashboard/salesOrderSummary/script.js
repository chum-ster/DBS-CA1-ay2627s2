// Basic instructions are provided to guide students.
// Students are required to implement any additional code deem necessary
// for their app to work.
document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  // Redirect non-admins away
  if (!token || parseInt(role, 10) !== 1) {
    window.location.href = "/auth/login";
    return;
  }

  const username = localStorage.getItem("username") || "Admin";
  document.getElementById("adminBadge").textContent = username;

  // Set default date range: last 6 months to today
  const today = new Date();
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(today.getMonth() - 6);

  document.getElementById("endDate").value = formatDate(today);
  document.getElementById("startDate").value = formatDate(sixMonthsAgo);

  const filterForm = document.getElementById("filterForm");
  if (filterForm) {
    filterForm.addEventListener("submit", (e) => {
      e.preventDefault();
      loadSummary();
    });
  }

  const resetBtn = document.getElementById("resetBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", resetFilters);
  }

  const exportBtn = document.getElementById("exportCsvBtn");
  if (exportBtn) {
    exportBtn.addEventListener("click", exportCSV);
  }

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", logout);
  }

  loadSummary();
});

function formatDate(date) {
  return date.toISOString().split("T")[0];
}

function formatDisplayDate(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-SG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function mapSortValue(sortBy) {
  if (sortBy === "order_date") return "order_date_desc";
  return sortBy || "order_date_desc";
}

// =============================================================
// TODO: Implement this function to load the sales order summary
// This function should:
// 1. Read the filter values from the form
// 2. Send a GET request to the API endpoint with the filters
// 3. Display the results in the table
// 4. Update the stat cards with the summary data
// =============================================================
async function loadSummary() {
  const bannerEl = document.getElementById("statusBanner");
  const token = localStorage.getItem("token");

  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  const startDate = document.getElementById("startDate").value;
  const endDate = document.getElementById("endDate").value;
  const productType = document.getElementById("productType").value;
  const sortBy = mapSortValue(document.getElementById("sortBy").value);
  const ageGroup = document.getElementById("ageGroup").value;
  const orderStatus = document.getElementById("orderStatus").value;

  const params = new URLSearchParams({
    startDate,
    endDate,
    productType,
    ageGroup,
    orderStatus,
    sortBy,
  });

  try {
    bannerEl.hidden = true;
    bannerEl.textContent = "";

    const res = await fetch(
      `/api/admin/dashboard/sales-order-summary?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    if (res.status === 401) {
      localStorage.clear();
      window.location.href = "/auth/login";
      return;
    }

    if (res.status === 403) {
      showMessage(
        bannerEl,
        "Access denied: Admin privileges required.",
        "error",
      );
      clearTable();
      return;
    }

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || "Failed to load sales order summary.");
    }

    const rows = Array.isArray(data.rows) ? data.rows : [];
    renderTable(rows);
    updateStatCards(rows, data.kpis);

    if (rows.length === 0) {
      showMessage(
        bannerEl,
        "No records found for the selected filters.",
        "info",
      );
    }
  } catch (err) {
    console.error(err);
    showMessage(
      bannerEl,
      err.message || "Error loading summary data.",
      "error",
    );
    clearTable();
  }
}

// =============================================================
// TODO: Implement this function to render the table
// This function should:
// 1. Accept an array of rows as a parameter
// 2. Loop through the rows and generate HTML table rows
// 3. Dispaly the rows in the table body
// =============================================================
function renderTable(rows) {
  const tbody = document.getElementById("summaryBody");
  const countEl = document.getElementById("recordCount");

  countEl.textContent = `${rows.length} ${rows.length === 1 ? "record" : "records"} found`;

  if (!rows.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="empty-cell">
          No sales order records match the selected filters.
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map((r) => {
      const orderId = r.order_id ?? r.orderId ?? "";
      const orderDate = r.order_datetime ?? r.orderDatetime ?? r.order_date;
      const customerName = r.customer_name ?? r.customerName ?? "-";
      const ageGroup = r.age_group ?? r.ageGroup ?? "Unknown";
      const productName = r.product_name ?? r.productName ?? "-";
      const productType = r.product_type ?? r.productType ?? "-";
      const qty = Number(r.qty ?? 0);
      const unitPrice = Number(r.unit_price ?? r.unitPrice ?? 0);
      const totalAmount = Number(
        r.total_amount ?? r.totalAmount ?? qty * unitPrice,
      );
      const status = r.order_status ?? r.orderStatus ?? "-";
      const statusClass = `status-${String(status).toLowerCase()}`;

      return `
        <tr>
          <td>#${escapeHtml(orderId)}</td>
          <td>${escapeHtml(formatDisplayDate(orderDate))}</td>
          <td>${escapeHtml(customerName)}</td>
          <td><span class="pill">${escapeHtml(ageGroup)}</span></td>
          <td>${escapeHtml(productName)}</td>
          <td><span class="pill pill-soft">${escapeHtml(productType)}</span></td>
          <td>${escapeHtml(qty)}</td>
          <td>S$${unitPrice.toFixed(2)}</td>
          <td class="amount-bold">S$${totalAmount.toFixed(2)}</td>
          <td><span class="status-tag ${escapeHtml(statusClass)}">${escapeHtml(status)}</span></td>
        </tr>`;
    })
    .join("");
}

// =============================================================
// TODO: Implement this function to update the stat cards
// This function should:
// 1. Accept an array of rows as a parameter
// 2. Calculate the total orders, total revenue, total customers
//    and average order value
// 3. Display the values in the stat cards
// =============================================================
function updateStatCards(rows, kpis = null) {
  if (!rows.length && !kpis) {
    document.getElementById("kpiOrders").textContent = "0";
    document.getElementById("kpiRevenue").textContent = "S$0.00";
    document.getElementById("kpiCustomers").textContent = "0";
    document.getElementById("kpiAvg").textContent = "S$0.00";
    return;
  }

  const totalOrders =
    kpis?.totalOrders ?? new Set(rows.map((r) => r.order_id ?? r.orderId)).size;
  const totalCustomers =
    kpis?.customers ??
    new Set(rows.map((r) => r.customer_name ?? r.customerName)).size;
  const totalRevenue =
    kpis?.totalRevenue ??
    rows.reduce(
      (sum, r) => sum + Number(r.total_amount ?? r.totalAmount ?? 0),
      0,
    );
  const avgOrderValue =
    kpis?.avgOrderValue ?? (totalOrders > 0 ? totalRevenue / totalOrders : 0);

  document.getElementById("kpiOrders").textContent = String(totalOrders);
  document.getElementById("kpiRevenue").textContent =
    `S$${Number(totalRevenue).toFixed(2)}`;
  document.getElementById("kpiCustomers").textContent = String(totalCustomers);
  document.getElementById("kpiAvg").textContent =
    `S$${Number(avgOrderValue).toFixed(2)}`;
}

function clearTable() {
  const tbody = document.getElementById("summaryBody");
  const countEl = document.getElementById("recordCount");
  countEl.textContent = "0 records found";
  tbody.innerHTML = `
    <tr>
      <td colspan="10" class="empty-cell">
        Use the filters above and click <strong>Search</strong> to load data.
      </td>
    </tr>`;

  document.getElementById("kpiOrders").textContent = "0";
  document.getElementById("kpiRevenue").textContent = "S$0.00";
  document.getElementById("kpiCustomers").textContent = "0";
  document.getElementById("kpiAvg").textContent = "S$0.00";
}

function resetFilters() {
  const today = new Date();
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(today.getMonth() - 6);

  document.getElementById("startDate").value = formatDate(sixMonthsAgo);
  document.getElementById("endDate").value = formatDate(today);
  document.getElementById("productType").value = "";
  document.getElementById("sortBy").value = "order_date_desc";
  document.getElementById("ageGroup").value = "";
  document.getElementById("orderStatus").value = "";

  clearTable();
  const bannerEl = document.getElementById("statusBanner");
  bannerEl.hidden = true;
  bannerEl.textContent = "";
}

// =============================================================
// TODO: Implement this function to export the table as CSV
// This function should:
// 1. Read the table rows from the HTML table
// 2. Convert the rows to CSV format
// 3. Trigger a file download
// =============================================================
function exportCSV() {
  // Optional: Students to implement this function
  const bannerEl = document.getElementById("statusBanner");
  const table = document.querySelector("table");
  if (!table) return;

  const rows = Array.from(table.querySelectorAll("tr"));
  const dataRows = rows.filter((tr) => !tr.querySelector(".empty-cell"));

  if (dataRows.length <= 1) {
    showMessage(bannerEl, "No table rows available to export.", "info");
    return;
  }

  const csvLines = dataRows.map((tr) => {
    const cells = Array.from(tr.querySelectorAll("th, td"));
    return cells
      .map((cell) => {
        const text = cell.textContent.trim().replaceAll('"', '""');
        return `"${text}"`;
      })
      .join(",");
  });

  const blob = new Blob([csvLines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `sales_order_summary_${formatDate(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `status-banner status-${type}`;
  el.hidden = false;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
