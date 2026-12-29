const reviewModel = require("../models/reviewModel");

const handlePgError = (res, err) => {
  console.error(err);
  const message = err?.message || "Server error.";

  if (message.includes("does not exist")) {
    return res.status(404).json({ success: false, message });
  }
  if (
    message.includes("not authorized") ||
    message.includes("Review authors")
  ) {
    return res.status(403).json({ success: false, message });
  }
  if (
    message.includes("cannot be empty") ||
    message.includes("between 1 and 5") ||
    message.includes("not completed an order") ||
    message.includes("Parent comment")
  ) {
    return res.status(400).json({ success: false, message });
  }

  return res.status(500).json({ success: false, message: "Server error." });
};

const createReview = async (req, res) => {
  try {
    const memberId = req.user.id;
    const { productId, rating, reviewText } = req.body;
    await reviewModel.createReview(memberId, productId, rating, reviewText);
    res.status(201).json({ success: true, message: "Review created." });
  } catch (err) {
    handlePgError(res, err);
  }
};

const updateReview = async (req, res) => {
  try {
    const memberId = req.user.id;
    const { id } = req.params;
    const { rating, reviewText } = req.body;
    await reviewModel.updateReview(id, memberId, rating, reviewText);
    res.json({ success: true, message: "Review updated." });
  } catch (err) {
    handlePgError(res, err);
  }
};

const deleteReview = async (req, res) => {
  try {
    const memberId = req.user.id;
    const { id } = req.params;
    await reviewModel.deleteReview(id, memberId);
    res.json({ success: true, message: "Review deleted." });
  } catch (err) {
    handlePgError(res, err);
  }
};

const getReviewsByMember = async (req, res) => {
  try {
    const memberId = req.params.memberId || req.user.id;
    const reviews = await reviewModel.getReviewsByMember(memberId);
    res.json({ success: true, reviews });
  } catch (err) {
    handlePgError(res, err);
  }
};

const createComment = async (req, res) => {
  try {
    const memberId = req.user.id;
    const { id: reviewId } = req.params;
    const { commentText, parentCommentId = null } = req.body;
    await reviewModel.createComment(
      reviewId,
      memberId,
      commentText,
      parentCommentId,
    );
    res.status(201).json({ success: true, message: "Comment created." });
  } catch (err) {
    handlePgError(res, err);
  }
};

const getCommentsByReview = async (req, res) => {
  try {
    const { id: reviewId } = req.params;
    const comments = await reviewModel.getCommentsByReview(reviewId);
    res.json({ success: true, comments });
  } catch (err) {
    handlePgError(res, err);
  }
};

const deleteComment = async (req, res) => {
  try {
    const memberId = req.user.id;
    const { commentId } = req.params;
    await reviewModel.deleteComment(commentId, memberId);
    res.json({ success: true, message: "Comment deleted." });
  } catch (err) {
    handlePgError(res, err);
  }
};

module.exports = {
  createReview,
  updateReview,
  deleteReview,
  getReviewsByMember,
  createComment,
  getCommentsByReview,
  deleteComment,
};
