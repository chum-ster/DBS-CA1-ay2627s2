document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  const username = localStorage.getItem("username") || "User";
  const navUsername = document.getElementById("navUsername");
  if (navUsername) navUsername.textContent = username;

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      localStorage.removeItem("token");
      localStorage.removeItem("username");
      window.location.href = "/auth/login";
    });
  }

  const form = document.getElementById("deleteReviewForm");
  const statusEl = document.getElementById("statusMessage");
  const reviewIdInput = document.getElementById("reviewId");
  const submitBtn = document.getElementById("submitBtn");

  // Pre-fill reviewId from query string if navigated from a review card (?reviewId=12 or ?id=12)
  const params = new URLSearchParams(window.location.search);
  const queryReviewId = params.get("reviewId") || params.get("id");
  if (queryReviewId && reviewIdInput) {
    reviewIdInput.value = queryReviewId;
  }

  function setStatus(message, type = "") {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.className = type ? `status-message ${type}` : "status-message";
  }

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const reviewId = Number(reviewIdInput?.value);
    if (!Number.isInteger(reviewId) || reviewId <= 0) {
      setStatus("Please enter a valid review ID.", "error");
      return;
    }

    const confirmed = window.confirm(
      `Delete review #${reviewId} and all of its associated comments? This cannot be undone.`,
    );
    if (!confirmed) return;

    if (submitBtn) submitBtn.disabled = true;
    setStatus("Deleting review and associated comments...", "info");

    try {
      const res = await fetch(`/api/review/${reviewId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem("token");
          window.location.href = "/auth/login";
          return;
        }
        setStatus(
          data.message ||
            data.error ||
            `Failed to delete review (HTTP ${res.status}).`,
          "error",
        );
        return;
      }

      setStatus(
        data.message || "Review and its associated comments were deleted.",
        "success",
      );
      if (reviewIdInput) reviewIdInput.value = "";
    } catch (err) {
      console.error("Delete review error:", err);
      setStatus("Network error while deleting review.", "error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
});
