const express = require("express");

const router = express.Router();

const {
  getAlertHistory,
  getAlertById,
  getExecutionHistory,
  getExecutionById
} = require("../controllers/history.controller");
const { protect, authorize } = require("../middleware/auth.middleware");
const { ROLES } = require("../constants/rbac.constants");

router.use(protect, authorize(ROLES.VIEWER, ROLES.OPERATOR, ROLES.ADMIN));

// Alert history
router.get("/alerts", getAlertHistory);
router.get("/alerts/:eventId", getAlertById);

// Workflow execution history
router.get("/executions", getExecutionHistory);
router.get("/executions/:executionId", getExecutionById);

module.exports = router;
