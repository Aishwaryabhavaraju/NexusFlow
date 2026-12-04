const express = require("express");

const router = express.Router();

const {
  getAlertHistory,
  getAlertById,
  getExecutionHistory,
  getExecutionById
} = require("../controllers/history.controller");

// Alert history
router.get("/alerts", getAlertHistory);
router.get("/alerts/:eventId", getAlertById);

// Workflow execution history
router.get("/executions", getExecutionHistory);
router.get("/executions/:executionId", getExecutionById);

module.exports = router;
