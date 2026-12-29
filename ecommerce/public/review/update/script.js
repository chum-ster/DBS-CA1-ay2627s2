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

  const form = document.getElementById("updateReviewForm");
  const statusEl = document.getElementById("statusMessage");
  const reviewIdInput = document.getElementById("reviewId");
  const ratingInput = document.getElementById("rating");
  const reviewTextInput = document.getElementById("reviewText");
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
    const rating = Number(ratingInput?.value);
    const reviewText = reviewTextInput?.value.trim() || "";

    if (!Number.isInteger(reviewId) || reviewId <= 0) {
      setStatus("Please enter a valid review ID.", "error");
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setStatus("Rating must be between 1 and 5.", "error");
      return;
    }
    if (!reviewText) {
      setStatus("Review text cannot be empty.", "error");
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    setStatus("Updating review...", "info");

    try {
      const res = await fetch(`/api/review/${reviewId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rating, reviewText }),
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
            `Failed to update review (HTTP ${res.status}).`,
          "error",
        );
        return;
      }

      setStatus(data.message || "Review updated successfully.", "success");
    } catch (err) {
      console.error("Update review error:", err);
      setStatus("Network error while updating review.", "error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
});
