const express = require("express");

const router = express.Router();

const {
  startWorkflowController,
  stopWorkflowController,
  workflowStatusController,
  getWorkflowLogsController,
  activeWorkflowsController
} = require("../controllers/rule.controller");
const { protect, authorize } = require("../middleware/auth.middleware");
const { ROLES } = require("../constants/rbac.constants");

router.use(protect);

// Get all active workflows (Viewer / Operator / Admin)
router.get("/active", authorize(ROLES.VIEWER, ROLES.OPERATOR, ROLES.ADMIN), activeWorkflowsController);

// Start a workflow (Operator / Admin)
router.post("/:graphId/start", authorize(ROLES.OPERATOR, ROLES.ADMIN), startWorkflowController);

// Stop a workflow (Operator / Admin)
router.post("/:graphId/stop", authorize(ROLES.OPERATOR, ROLES.ADMIN), stopWorkflowController);

// Get workflow status (Viewer / Operator / Admin)
router.get("/:graphId/status", authorize(ROLES.VIEWER, ROLES.OPERATOR, ROLES.ADMIN), workflowStatusController);

// Get workflow execution logs (Viewer / Operator / Admin)
router.get("/:graphId/logs", authorize(ROLES.VIEWER, ROLES.OPERATOR, ROLES.ADMIN), getWorkflowLogsController);

module.exports = router;
