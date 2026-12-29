let allProducts = [];

document.addEventListener("DOMContentLoaded", () => {
  const username = localStorage.getItem("username") || "User";
  const navUsername = document.getElementById("navUsername");
  if (navUsername) navUsername.textContent = username;

  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  const searchInput = document.getElementById("searchInput");
  const categoryFilter = document.getElementById("categoryFilter");
  const sortFilter = document.getElementById("sortFilter");
  searchInput?.addEventListener("input", filterProducts);
  categoryFilter?.addEventListener("change", filterProducts);
  sortFilter?.addEventListener("change", filterProducts);

  loadProducts();
});

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getCurrentMemberId() {
  const stored =
    localStorage.getItem("memberId") || localStorage.getItem("userId");
  if (stored) return String(stored);

  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    const id = payload?.id ?? payload?.memberId ?? payload?.userId;
    return id != null ? String(id) : null;
  } catch (_) {
    return null;
  }
}

function handleAuthFailure(res) {
  if (res.status === 401) {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    localStorage.removeItem("memberId");
    localStorage.removeItem("userId");
    window.location.href = "/auth/login";
    return true;
  }
  return false;
}

// =============================================================
// Create a comment or nested reply on a review
// =============================================================
async function submitCommentRequest(
  reviewId,
  commentText,
  parentCommentId = null,
  productId = null,
) {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return false;
  }

  try {
    const res = await fetch(
      `/api/review/${encodeURIComponent(reviewId)}/comments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          commentText,
          parentCommentId: parentCommentId ?? null,
        }),
      },
    );

    if (handleAuthFailure(res)) return false;

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      showError(data.message || "Failed to post comment.");
      return false;
    }

    showMessage(
      parentCommentId ? "Reply posted." : "Comment posted.",
      "success",
    );

    const targetProductId =
      productId || localStorage.getItem("selectedProductId");
    if (targetProductId) {
      await loadProductReviews(targetProductId);
    }
    return true;
  } catch (err) {
    console.error(err);
    showError("Network error while posting comment.");
    return false;
  }
}

async function createComment(reviewId, parentCommentId = null) {
  const input =
    document.getElementById(`commentInput-${reviewId}`) ||
    document.querySelector(`[data-comment-input="${reviewId}"]`);
  const commentText = input ? input.value.trim() : "";

  const resolvedReviewId = Number(
    reviewId ?? document.getElementById("commentReviewId")?.value,
  );

  if (!Number.isInteger(resolvedReviewId) || resolvedReviewId <= 0) {
    showError("Invalid review ID.");
    return;
  }
  if (!commentText) {
    showError("Please enter a comment before posting.");
    return;
  }

  const productId =
    input?.dataset.productId || localStorage.getItem("selectedProductId");

  const ok = await submitCommentRequest(
    resolvedReviewId,
    commentText,
    parentCommentId,
    productId,
  );
  if (ok && input) input.value = "";
}

// =============================================================
// Delete a comment owned by the logged-in member
// =============================================================
async function deleteComment(commentId, productId = null) {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  const resolvedCommentId = Number(
    commentId ?? document.getElementById("deleteCommentId")?.value,
  );
  if (!Number.isInteger(resolvedCommentId) || resolvedCommentId <= 0) {
    showError("Invalid comment ID.");
    return;
  }

  try {
    const res = await fetch(
      `/api/review/comments/${encodeURIComponent(resolvedCommentId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    if (handleAuthFailure(res)) return;

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      showError(data.message || "Failed to delete comment.");
      return;
    }

    showMessage("Comment deleted.", "success");
    const targetProductId =
      productId || localStorage.getItem("selectedProductId");
    if (targetProductId) {
      await loadProductReviews(targetProductId);
    }
  } catch (err) {
    console.error(err);
    showError("Network error while deleting comment.");
  }
}

async function loadProducts() {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch("/api/product/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (handleAuthFailure(res)) return;

    const data = await res.json();
    if (data.success) {
      allProducts = data.products || [];
      renderProducts(allProducts);
    } else {
      showError(data.message || "Failed to load products.");
    }
  } catch (err) {
    showError("Failed to load products. Please try again.");
  }
}

function renderProducts(products) {
  const grid = document.getElementById("productGrid");
  const countEl = document.getElementById("productCount");

  if (countEl) {
    countEl.textContent = `Showing ${products.length} product${products.length !== 1 ? "s" : ""}`;
  }

  if (!grid) return;

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="no-results-icon">🔍</div>
        <h3>No products found</h3>
        <p>Try adjusting your search or filter.</p>
      </div>`;
    return;
  }

  grid.innerHTML = products
    .map((p) => {
      const stockClass =
        p.stockQuantity === 0 ? "out" : p.stockQuantity < 20 ? "low" : "";
      const stockLabel =
        p.stockQuantity === 0 ? "Out of Stock" : `${p.stockQuantity} in stock`;
      const encodedName = encodeURIComponent(p.name || "");
      return `
      <div class="product-card">
        <div class="product-image-wrapper">
          <div class="product-image-placeholder">🍶</div>
          <span class="product-type-badge">${escapeHtml(p.productType || "Bottle")}</span>
        </div>
        <div class="product-body">
          <div class="product-name">${escapeHtml(p.name)}</div>
          <div class="product-description">${escapeHtml(p.description || "No description available.")}</div>
          <div class="product-country">🌏 Made in ${escapeHtml(p.country || "N/A")}</div>
          <div class="product-meta">
            <span class="product-price">S$${parseFloat(p.unitPrice).toFixed(2)}</span>
            <span class="product-stock ${stockClass}">${escapeHtml(stockLabel)}</span>
          </div>
          <button class="btn-review" type="button" onclick="goToReview(${Number(p.id)}, '${encodedName}')">
            ✍️ Write a Review
          </button>
          <button class="btn-reviews" type="button" onclick="loadProductReviews(${Number(p.id)})">
            💬 View Reviews
          </button>
        </div>
      </div>`;
    })
    .join("");
}

function filterProducts() {
  const search = (
    document.getElementById("searchInput")?.value || ""
  ).toLowerCase();
  const category = document.getElementById("categoryFilter")?.value || "";
  const sort = document.getElementById("sortFilter")?.value || "";

  let filtered = allProducts.filter((p) => {
    const matchSearch =
      (p.name || "").toLowerCase().includes(search) ||
      (p.description && p.description.toLowerCase().includes(search));
    const matchCategory = !category || p.productType === category;
    return matchSearch && matchCategory;
  });

  if (sort === "price-asc") filtered.sort((a, b) => a.unitPrice - b.unitPrice);
  else if (sort === "price-desc")
    filtered.sort((a, b) => b.unitPrice - a.unitPrice);
  else if (sort === "name-asc")
    filtered.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  renderProducts(filtered);
}

async function loadProductReviews(productId) {
  const token = localStorage.getItem("token");
  const container = document.getElementById("productReviewsPanel");
  if (!container) return;

  localStorage.setItem("selectedProductId", productId);

  try {
    const res = await fetch(
      `/api/product/retrieve/${encodeURIComponent(productId)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (handleAuthFailure(res)) return;

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      showError(data.message || "Failed to load product reviews.");
      return;
    }

    const reviews = data.reviews || data.product?.reviews || [];
    renderReviewsPanel(container, productId, reviews);
  } catch (err) {
    console.error(err);
    showError("Network error while loading reviews.");
  }
}

function buildCommentTree(comments) {
  const map = new Map();
  const roots = [];

  comments.forEach((c) => {
    const id = c.commentId ?? c.id;
    map.set(id, {
      id,
      memberId: c.memberId ?? c.member_id,
      username: c.memberUsername ?? c.username ?? "Member",
      parentCommentId: c.parentCommentId ?? c.parent_comment_id ?? null,
      text: c.commentText ?? c.comment_text ?? "",
      createdAt: c.createdAt ?? c.created_at ?? null,
      replies: [],
    });
  });

  map.forEach((node) => {
    if (node.parentCommentId && map.has(node.parentCommentId)) {
      map.get(node.parentCommentId).replies.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
}

function renderCommentThread(
  nodes,
  reviewId,
  productId,
  currentMemberId,
  depth = 0,
) {
  const list = document.createElement("ul");
  list.className = "comment-thread";
  if (depth > 0) {
    list.style.marginLeft = "18px";
    list.style.paddingLeft = "10px";
    list.style.borderLeft = "2px solid var(--matcha-300, #b8cfb0)";
  }

  nodes.forEach((c) => {
    const li = document.createElement("li");
    li.className = "comment-item";

    const header = document.createElement("div");
    header.className = "comment-meta";
    const stamp = c.createdAt
      ? ` • ${new Date(c.createdAt).toLocaleString()}`
      : "";
    header.textContent = `${c.username}${stamp}`;

    const body = document.createElement("p");
    body.className = "comment-text";
    body.textContent = c.text;

    const actions = document.createElement("div");
    actions.className = "comment-actions";

    const replyBtn = document.createElement("button");
    replyBtn.type = "button";
    replyBtn.className = "btn-reply";
    replyBtn.textContent = "Reply";
    replyBtn.addEventListener("click", () => {
      const replyText = window.prompt(`Reply to ${c.username}:`);
      if (!replyText || !replyText.trim()) return;
      submitCommentRequest(reviewId, replyText.trim(), c.id, productId);
    });
    actions.appendChild(replyBtn);

    if (currentMemberId && String(c.memberId) === currentMemberId) {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-delete-comment";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => deleteComment(c.id, productId));
      actions.appendChild(delBtn);
    }

    li.append(header, body, actions);

    if (c.replies.length > 0) {
      li.appendChild(
        renderCommentThread(
          c.replies,
          reviewId,
          productId,
          currentMemberId,
          depth + 1,
        ),
      );
    }

    list.appendChild(li);
  });

  return list;
}

function renderReviewsPanel(container, productId, reviews) {
  const currentMemberId = getCurrentMemberId();
  container.innerHTML = "";

  if (!reviews.length) {
    const empty = document.createElement("p");
    empty.textContent = "No reviews yet for this product.";
    container.appendChild(empty);
    return;
  }

  reviews.forEach((rev) => {
    const reviewId = rev.reviewId ?? rev.id;
    const card = document.createElement("div");
    card.className = "review-card";

    const author = document.createElement("p");
    author.textContent = `Member: ${rev.memberUsername || rev.username || "Member"}`;

    const ratingVal = Number(rev.rating) || 0;
    const rating = document.createElement("p");
    rating.textContent = `Rating: ${"★".repeat(ratingVal)}${"☆".repeat(Math.max(0, 5 - ratingVal))}`;

    const text = document.createElement("p");
    text.textContent = `Review Text: ${rev.reviewText ?? rev.review_text ?? ""}`;

    const updatedRaw = rev.updatedAt ?? rev.lastUpdated ?? rev.updated_at;
    const updated = document.createElement("p");
    updated.textContent = `Last Updated: ${updatedRaw ? new Date(updatedRaw).toLocaleString() : "N/A"}`;

    const commentBox = document.createElement("div");
    commentBox.className = "comments-section";

    const commentInput = document.createElement("input");
    commentInput.type = "text";
    commentInput.id = `commentInput-${reviewId}`;
    commentInput.dataset.productId = String(productId);
    commentInput.placeholder = "Write a comment...";

    const postBtn = document.createElement("button");
    postBtn.type = "button";
    postBtn.textContent = "Post Comment";
    postBtn.addEventListener("click", () => createComment(reviewId));

    commentBox.append(commentInput, postBtn);

    const flatComments = Array.isArray(rev.comments) ? rev.comments : [];
    if (flatComments.length > 0) {
      const tree = buildCommentTree(flatComments);
      commentBox.appendChild(
        renderCommentThread(tree, reviewId, productId, currentMemberId, 0),
      );
    }

    card.append(author, rating, text, updated, commentBox);
    container.appendChild(card);
  });
}

function goToReview(productId, productName) {
  const decodedName = decodeURIComponent(productName);
  localStorage.setItem("selectedProductId", productId);
  localStorage.setItem("selectedProductName", decodedName);
  const params = new URLSearchParams({
    productId: String(productId),
    productName: decodedName,
  });
  window.location.href = `/review/create?${params.toString()}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}

function showMessage(msg, type = "") {
  const el = document.getElementById("message");
  if (!el) return;
  el.textContent = msg;
  el.className = type ? `message ${type}` : "message";
}

function showError(msg) {
  showMessage(msg, "error");
}
