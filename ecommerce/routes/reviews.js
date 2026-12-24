const express = require("express");
const router = express.Router();
const reviewController = require("../controllers/reviewController");
const { verifyToken } = require("../middleware/auth");

router.get(
  "/member/:memberId",
  verifyToken,
  reviewController.getReviewsByMember,
);
router.post("/", verifyToken, reviewController.createReview);
router.put("/:id", verifyToken, reviewController.updateReview);
router.delete("/:id", verifyToken, reviewController.deleteReview);

router.get("/:id/comments", reviewController.getCommentsByReview);
router.post("/:id/comments", verifyToken, reviewController.createComment);
router.delete(
  "/comments/:commentId",
  verifyToken,
  reviewController.deleteComment,
);

module.exports = router;
