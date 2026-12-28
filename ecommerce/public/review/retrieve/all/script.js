document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  const username = localStorage.getItem("username") || "User";
  const navUsername = document.getElementById("navUsername");
  if (navUsername) navUsername.textContent = username;

  document.getElementById("logoutBtn")?.addEventListener("click", () => {
    localStorage.clear();
    window.location.href = "/auth/login";
  });

  const statusEl =
    document.getElementById("statusMessage") ||
    document.getElementById("message");
  const container =
    document.getElementById("reviewsContainer") ||
    document.getElementById("reviewsList");

  const setStatus = (msg, isError = false) => {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.className = isError ? "status-message error" : "status-message";
  };

  const getCurrentMemberId = () => {
    const stored =
      localStorage.getItem("memberId") || localStorage.getItem("userId");
    if (stored) return String(stored);
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      const id = payload?.id ?? payload?.memberId ?? payload?.userId;
      return id != null ? String(id) : null;
    } catch (_) {
      return null;
    }
  };

  const handleAuthFailure = (res) => {
    if (res.status === 401 || res.status === 403) {
      localStorage.clear();
      window.location.href = "/auth/login";
      return true;
    }
    return false;
  };

  const createStarRatingEl = (rating) => {
    const safe = Math.max(0, Math.min(5, Number(rating) || 0));
    const wrap = document.createElement("span");
    wrap.className = "review-stars";
    wrap.setAttribute("aria-label", `${safe} out of 5 stars`);

    for (let i = 1; i <= 5; i += 1) {
      const star = document.createElement("span");
      star.className = `review-star ${i <= safe ? "filled" : "empty"}`;
      star.textContent = "★";
      wrap.appendChild(star);
    }
    return wrap;
  };

  const formatTimestamp = (value) => {
    if (!value) return "";
    const raw =
      typeof value === "object"
        ? value.iso || value.timestamp || value.date || value.value || ""
        : value;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? String(raw) : d.toLocaleString("en-US");
  };

  const buildCommentTree = (comments = []) => {
    const map = new Map();
    const roots = [];

    comments.forEach((c) => {
      const id = c.commentId ?? c.id;
      map.set(id, { ...c, replies: [] });
    });

    map.forEach((node) => {
      const parentId = node.parentCommentId ?? null;
      if (parentId && map.has(parentId)) {
        map.get(parentId).replies.push(node);
      } else {
        roots.push(node);
      }
    });

    return roots;
  };

  const deleteComment = async (commentId) => {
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
        setStatus(data.message || "Failed to delete comment.", true);
        return;
      }

      setStatus("Comment deleted.");
      await loadReviews();
    } catch (err) {
      console.error(err);
      setStatus("Network error while deleting comment.", true);
    }
  };

  const postComment = async (reviewId, commentText, parentCommentId = null) => {
    const trimmed = String(commentText || "").trim();
    if (!trimmed) {
      setStatus("Comment cannot be empty.", true);
      return;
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
            commentText: trimmed,
            parentCommentId,
          }),
        },
      );
      if (handleAuthFailure(res)) return;

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        setStatus(data.message || "Failed to post comment.", true);
        return;
      }

      setStatus("Comment posted.");
      await loadReviews();
    } catch (err) {
      console.error(err);
      setStatus("Network error while posting comment.", true);
    }
  };

  const renderCommentNode = (comment, reviewId, currentMemberId) => {
    const commentId = comment.commentId ?? comment.id;
    const item = document.createElement("div");
    item.className = "comment-item";

    const author = document.createElement("strong");
    author.textContent = comment.memberUsername || comment.username || "Member";

    const body = document.createElement("p");
    body.className = "review-meta";
    body.textContent = comment.commentText ?? comment.content ?? "";

    item.append(author, body);

    if (currentMemberId && String(comment.memberId) === currentMemberId) {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => deleteComment(commentId));
      item.appendChild(delBtn);
    }

    const replyBtn = document.createElement("button");
    replyBtn.type = "button";
    replyBtn.textContent = "Reply";

    const replyForm = document.createElement("form");
    replyForm.className = "comment-form";
    replyForm.style.display = "none";

    const replyInput = document.createElement("input");
    replyInput.type = "text";
    replyInput.placeholder = "Write a reply...";
    replyInput.required = true;

    const replySubmit = document.createElement("button");
    replySubmit.type = "submit";
    replySubmit.textContent = "Post Reply";

    replyForm.append(replyInput, replySubmit);
    replyForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      await postComment(reviewId, replyInput.value, commentId);
    });

    replyBtn.addEventListener("click", () => {
      const nextDisplay = replyForm.style.display === "none" ? "flex" : "none";
      replyForm.style.display = nextDisplay;
      if (nextDisplay === "flex") replyInput.focus();
    });

    item.append(replyBtn, replyForm);

    if (comment.replies?.length) {
      const repliesWrap = document.createElement("div");
      repliesWrap.className = "comment-replies";
      comment.replies.forEach((child) => {
        repliesWrap.appendChild(
          renderCommentNode(child, reviewId, currentMemberId),
        );
      });
      item.appendChild(repliesWrap);
    }

    return item;
  };

  const renderReviews = (reviews = []) => {
    if (!container) return;
    container.innerHTML = "";

    if (!reviews.length) {
      const empty = document.createElement("p");
      empty.textContent = "You haven't submitted any reviews yet.";
      container.appendChild(empty);
      return;
    }

    const currentMemberId = getCurrentMemberId();

    reviews.forEach((rev) => {
      const reviewId = rev.review_id ?? rev.reviewId ?? rev.id;
      const productId = rev.product_id ?? rev.productId ?? "";
      const productName =
        rev.product_name ??
        rev.productName ??
        rev.name ??
        `Product #${productId}`;

      const card = document.createElement("article");
      card.className = "review-card";

      const titleLine = document.createElement("p");
      titleLine.className = "review-meta";
      titleLine.textContent = `Review ID: ${reviewId} | Product: ${productName}`;

      const ratingRow = document.createElement("div");
      ratingRow.className = "review-row";
      const label = document.createElement("span");
      label.textContent = "Rating:";
      ratingRow.append(label, createStarRatingEl(rev.rating));

      const textLine = document.createElement("p");
      textLine.className = "review-meta";
      textLine.textContent = `Review Text: ${rev.review_text ?? rev.reviewText ?? ""}`;

      const rawTimestamp =
        rev.updated_at ??
        rev.updatedAt ??
        rev.created_at ??
        rev.createdAt ??
        null;

      const updatedLine = document.createElement("p");
      updatedLine.className = "review-meta";
      updatedLine.textContent = `Last Updated: ${
        formatTimestamp(rawTimestamp) || "N/A"
      }`;

      const actions = document.createElement("div");
      actions.className = "review-actions";

      const updateLink = document.createElement("a");
      updateLink.className = "btn";
      updateLink.href = `/review/update?reviewId=${encodeURIComponent(reviewId)}`;
      updateLink.textContent = "Update";

      const deleteLink = document.createElement("a");
      deleteLink.className = "btn";
      deleteLink.href = `/review/delete?reviewId=${encodeURIComponent(reviewId)}`;
      deleteLink.textContent = "Delete";

      actions.append(updateLink, deleteLink);

      const commentsBox = document.createElement("div");
      commentsBox.className = "comments-box";

      const heading = document.createElement("strong");
      heading.textContent = "Comments";
      commentsBox.appendChild(heading);

      const tree = buildCommentTree(rev.comments || []);
      if (!tree.length) {
        const none = document.createElement("p");
        none.className = "review-meta";
        none.textContent = "No comments yet.";
        commentsBox.appendChild(none);
      } else {
        tree.forEach((root) => {
          commentsBox.appendChild(
            renderCommentNode(root, reviewId, currentMemberId),
          );
        });
      }

      const form = document.createElement("form");
      form.className = "comment-form";
      const input = document.createElement("input");
      input.type = "text";
      input.placeholder = "Write a comment...";
      input.required = true;
      const btn = document.createElement("button");
      btn.type = "submit";
      btn.textContent = "Post";
      form.append(input, btn);

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        await postComment(reviewId, input.value, null);
        input.value = "";
      });

      commentsBox.appendChild(form);
      card.append(
        titleLine,
        ratingRow,
        textLine,
        updatedLine,
        actions,
        commentsBox,
      );
      container.appendChild(card);
    });
  };

  const loadReviews = async () => {
    const memberId = getCurrentMemberId();
    if (!memberId) {
      setStatus("Missing member ID; please log in again.", true);
      return;
    }

    setStatus("Loading reviews...");
    try {
      const res = await fetch(
        `/api/review/member/${encodeURIComponent(memberId)}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (handleAuthFailure(res)) return;

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        setStatus(
          data.message || `Failed to load reviews (HTTP ${res.status}).`,
          true,
        );
        return;
      }

      const reviews = Array.isArray(data.reviews) ? data.reviews : [];

      // Debugging purpose:
      console.log("First review from API:", reviews[0]);

      const reviewsWithComments = await Promise.all(
        reviews.map(async (rev) => {
          if (Array.isArray(rev.comments)) return rev;
          const reviewId = rev.reviewId ?? rev.id;
          if (!reviewId) return { ...rev, comments: [] };

          try {
            const cRes = await fetch(
              `/api/review/${encodeURIComponent(reviewId)}/comments`,
            );
            const cData = await cRes.json().catch(() => ({}));
            const comments =
              cRes.ok && Array.isArray(cData.comments) ? cData.comments : [];
            return { ...rev, comments };
          } catch (_) {
            return { ...rev, comments: [] };
          }
        }),
      );

      setStatus("");
      renderReviews(reviewsWithComments);
    } catch (err) {
      console.error(err);
      setStatus("Network error while loading reviews.", true);
    }
  };

  loadReviews();
});
