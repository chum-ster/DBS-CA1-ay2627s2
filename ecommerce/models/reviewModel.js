const { query } = require("../config/database");

const createReview = async (memberId, productId, rating, reviewText) => {
  await query("CALL create_review($1, $2, $3, $4)", [
    memberId,
    productId,
    rating,
    reviewText,
  ]);
};

const updateReview = async (reviewId, memberId, rating, reviewText) => {
  await query("CALL update_review($1, $2, $3, $4)", [
    reviewId,
    memberId,
    rating,
    reviewText,
  ]);
};

const deleteReview = async (reviewId, memberId) => {
  await query("CALL delete_review($1, $2)", [reviewId, memberId]);
};

const getReviewsByMember = async (memberId) => {
  const result = await query("SELECT * FROM get_reviews($1)", [memberId]);
  return result.rows;
};

const createComment = async (
  reviewId,
  memberId,
  commentText,
  parentCommentId = null,
) => {
  await query("CALL create_comment($1, $2, $3, $4)", [
    reviewId,
    memberId,
    commentText,
    parentCommentId,
  ]);
};

const getCommentsByReview = async (reviewId) => {
  const result = await query("SELECT * FROM get_comments($1)", [reviewId]);
  return result.rows;
};

const deleteComment = async (commentId, memberId) => {
  await query("CALL delete_comment($1, $2)", [commentId, memberId]);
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
