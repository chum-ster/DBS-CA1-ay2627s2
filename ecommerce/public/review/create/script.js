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
      localStorage.removeItem("memberId");
      localStorage.removeItem("userId");
      window.location.href = "/auth/login";
    });
  }

  const form = document.getElementById("createReviewForm");
  const productIdInput = document.getElementById("productId");
  const ratingInput = document.getElementById("rating");
  const reviewTextInput = document.getElementById("reviewText");
  const headingEl = document.getElementById("pageHeading");
  const statusEl = document.getElementById("statusMessage");
  const submitBtn = document.getElementById("submitBtn");

  const setStatus = (message, type = "") => {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.className = `status-message ${type}`.trim();
  };

  // Optional query-string prefill (e.g. /review/create?productId=10&productName=...)
  const params = new URLSearchParams(window.location.search);
  const initialProductId = params.get("productId") || params.get("id");
  const initialProductName = params.get("productName");

  if (initialProductId && productIdInput) {
    productIdInput.value = initialProductId;
  }
  if (initialProductName && headingEl) {
    headingEl.textContent = `Create Review for ${initialProductName}`;
  }

  // TODO: Optionally fetch product name by ID to update headingEl when productId changes

  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const productId = Number(productIdInput?.value);
    const rating = Number(ratingInput?.value);
    const reviewText = reviewTextInput?.value.trim() || "";

    // TODO: Add client-side validation (productId > 0, rating 1..5, non-empty reviewText)

    if (submitBtn) submitBtn.disabled = true;
    setStatus("Submitting review...");

    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId, rating, reviewText }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem("token");
        window.location.href = "/auth/login";
        return;
      }

      if (!res.ok || !data.success) {
        setStatus(data.message || "Failed to create review.", "error");
        return;
      }

      setStatus("Review created.", "success");
      // TODO: Redirect to /review/retrieve/all or reset the form
    } catch (err) {
      console.error(err);
      setStatus("Network error while creating review.", "error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
});
