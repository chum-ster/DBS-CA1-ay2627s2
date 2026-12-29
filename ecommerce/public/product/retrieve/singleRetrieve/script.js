document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  const username = localStorage.getItem("username") || "User";
  const navUsername = document.getElementById("navUsername");
  if (navUsername) navUsername.textContent = username;

  const params = new URLSearchParams(window.location.search);
  const productId =
    params.get("id") ||
    params.get("productId") ||
    localStorage.getItem("selectedProductId");

  if (!productId || !/^\d+$/.test(String(productId))) {
    showError("Missing or invalid product ID.");
    return;
  }

  localStorage.setItem("selectedProductId", String(productId));
  loadProductDetail(Number(productId));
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
    localStorage.clear();
    window.location.href = "/auth/login";
    return true;
  }
  return false;
}

function formatDateTime(value) {
  if (!value) return "N/A";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
}

async function loadProductDetail(productId) {
  const token = localStorage.getItem("token");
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
      showError(data.message || "Failed to load product details.");
      return;
    }

    const product = data.product || data;
    renderProductSummary(product);

    const reviews = data.reviews || product?.reviews || [];
    renderReviewsPanel(
      document.getElementById("productReviewsPanel"),
      productId,
      reviews,
    );
  } catch (err) {
    console.error(err);
    showError("Network error while loading product details.");
  }
}

function renderProductSummary(product) {
  const tbody = document.getElementById("productDetailBody");
  if (!tbody || !product) return;

  const price = Number(product.unitPrice ?? product.unit_price ?? 0);
  const manufacturedOn =
    product.manufacturedOn ?? product.manufactured_on ?? null;
  const productType = product.productType ?? product.product_type ?? "N/A";
  const imageUrl = product.imageUrl ?? product.image_url ?? "";

  const imageCell = imageUrl
    ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(product.name || "Product")}" class="product-thumb" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'product-thumb-fallback',textContent:'🍶'}))" />`
    : `<div class="product-thumb-fallback">🍶</div>`;

  tbody.innerHTML = `
    <tr>
      <td><strong>${escapeHtml(product.name || "N/A")}</strong></td>
      <td>${escapeHtml(product.description || "No description available.")}</td>
      <td>S$${price.toFixed(2)}</td>
      <td>${escapeHtml(product.country || "N/A")}</td>
      <td>${escapeHtml(productType)}</td>
      <td>${imageCell}</td>
      <td>${escapeHtml(formatDateTime(manufacturedOn))}</td>
    </tr>
  `;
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
    list.style.marginTop = "0.55rem";
    list.style.marginLeft = "18px";
    list.style.paddingLeft = "10px";
    list.style.borderLeft = "2px solid var(--matcha-300)";
  }

  nodes.forEach((c) => {
    const li = document.createElement("li");
    li.className = "comment-item";

    const meta = document.createElement("div");
    meta.className = "comment-meta";
    meta.textContent = `${c.username} • ${formatDateTime(c.createdAt)}`;

    const body = document.createElement("p");
    body.textContent = c.text;

    const actions = document.createElement("div");
    actions.className = "comment-actions";

    const replyBtn = document.createElement("button");
    replyBtn.type = "button";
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

    li.append(meta, body, actions);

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
  if (!container) return;
  const currentMemberId = getCurrentMemberId();
  container.innerHTML = "";

  if (!reviews.length) {
    container.innerHTML = "<p>No reviews yet for this product.</p>";
    return;
  }

  reviews.forEach((rev) => {
    const reviewId = rev.reviewId ?? rev.id;
    const card = document.createElement("div");
    card.className = "review-card";

    const ratingVal = Number(rev.rating) || 0;
    const updatedRaw = rev.updatedAt ?? rev.lastUpdated ?? rev.updated_at;

    card.innerHTML = `
      <div class="review-meta">Member Username: ${escapeHtml(rev.memberUsername || rev.username || "Member")}</div>
      <p>Rating: ${"★".repeat(ratingVal)}${"☆".repeat(Math.max(0, 5 - ratingVal))}</p>
      <p>Review Text: ${escapeHtml(rev.reviewText ?? rev.review_text ?? "")}</p>
      <p>Last Updated: ${escapeHtml(formatDateTime(updatedRaw))}</p>
    `;

    const commentBox = document.createElement("div");
    commentBox.className = "comments-section";

    const composer = document.createElement("div");
    composer.className = "comment-composer";

    const input = document.createElement("input");
    input.type = "text";
    input.id = `commentInput-${reviewId}`;
    input.placeholder = "Write a top-level comment...";

    const postBtn = document.createElement("button");
    postBtn.type = "button";
    postBtn.textContent = "Post Comment";
    postBtn.addEventListener("click", () => createComment(reviewId, productId));

    composer.append(input, postBtn);
    commentBox.appendChild(composer);

    const flatComments = Array.isArray(rev.comments) ? rev.comments : [];
    if (flatComments.length > 0) {
      const tree = buildCommentTree(flatComments);
      commentBox.appendChild(
        renderCommentThread(tree, reviewId, productId, currentMemberId, 0),
      );
    }

    card.appendChild(commentBox);
    container.appendChild(card);
  });
}

async function createComment(reviewId, productId) {
  const input = document.getElementById(`commentInput-${reviewId}`);
  const text = input ? input.value.trim() : "";
  if (!text) {
    showError("Please enter a comment before posting.");
    return;
  }
  const ok = await submitCommentRequest(reviewId, text, null, productId);
  if (ok && input) input.value = "";
}

async function submitCommentRequest(
  reviewId,
  commentText,
  parentCommentId,
  productId,
) {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch(
      `/api/review/${encodeURIComponent(reviewId)}/comments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ commentText, parentCommentId }),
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
    await loadProductDetail(productId);
    return true;
  } catch (err) {
    console.error(err);
    showError("Network error while posting comment.");
    return false;
  }
}

async function deleteComment(commentId, productId) {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch(
      `/api/review/comments/${encodeURIComponent(commentId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (handleAuthFailure(res)) return;

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      showError(data.message || "Failed to delete comment.");
      return;
    }

    showMessage("Comment deleted.", "success");
    await loadProductDetail(productId);
  } catch (err) {
    console.error(err);
    showError("Network error while deleting comment.");
  }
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
