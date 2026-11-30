const express = require("express");

const router = express.Router();

const {
  startWorkflowController,
  stopWorkflowController,
  workflowStatusController,
  activeWorkflowsController
} = require("../controllers/rule.controller");

// Start a workflow
router.post("/:graphId/start", startWorkflowController);

// Stop a workflow
router.post("/:graphId/stop", stopWorkflowController);

// Get workflow status
router.get("/:graphId/status", workflowStatusController);

// Get all active workflows
router.get("/active", activeWorkflowsController);

module.exports = router;
