const mongoose = require("mongoose");
const WorkflowExecution = require("../models/workflowExecution.model");

const {
  startWorkflow,
  stopWorkflow,
  getWorkflowStatus,
  getActiveWorkflowCount,
  getActiveWorkflows
} = require("../services/workflowRuntime.service");

// --------------------------------------------------
// START WORKFLOW CONTROLLER
// POST /api/rules/:graphId/start
// --------------------------------------------------

const startWorkflowController = async (req, res) => {
  try {
    const { graphId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(graphId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workflow ID"
      });
    }

    const result = await startWorkflow(graphId);

    return res.status(200).json({
      success: true,
      message: "Workflow started successfully",
      data: result
    });
  } catch (error) {
    const statusCode =
      error.message === "Workflow not found"
        ? 404
        : error.message === "Workflow is disabled"
          ? 400
          : error.message.includes("already running")
            ? 409
            : 500;

    return res.status(statusCode).json({
      success: false,
      message: error.message
    });
  }
};

// --------------------------------------------------
// STOP WORKFLOW CONTROLLER
// POST /api/rules/:graphId/stop
// --------------------------------------------------

const stopWorkflowController = async (req, res) => {
  try {
    const { graphId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(graphId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workflow ID"
      });
    }

    const result = await stopWorkflow(graphId);

    return res.status(200).json({
      success: true,
      message: "Workflow stopped successfully",
      data: result
    });
  } catch (error) {
    const statusCode =
      error.message === "Workflow is not running" ? 409 : 500;

    return res.status(statusCode).json({
      success: false,
      message: error.message
    });
  }
};

// --------------------------------------------------
// WORKFLOW STATUS CONTROLLER
// GET /api/rules/:graphId/status
// --------------------------------------------------

const workflowStatusController = (req, res) => {
  try {
    const { graphId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(graphId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workflow ID"
      });
    }

    const result = getWorkflowStatus(graphId);

    return res.status(200).json({
      success: true,
      status: result.status,
      data: result
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// --------------------------------------------------
// WORKFLOW EXECUTION LOGS CONTROLLER
// GET /api/rules/:graphId/logs
// --------------------------------------------------

const getWorkflowLogsController = async (req, res) => {
  try {
    const { graphId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(graphId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workflow ID"
      });
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { workflowId: graphId };
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const [logs, total] = await Promise.all([
      WorkflowExecution.find(filter)
        .sort({ startedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      WorkflowExecution.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      },
      data: logs
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// --------------------------------------------------
// ACTIVE WORKFLOW SUMMARY
// GET /api/rules/active
// --------------------------------------------------

const activeWorkflowsController = (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      data: {
        activeCount: getActiveWorkflowCount(),
        activeWorkflows: getActiveWorkflows()
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  startWorkflowController,
  stopWorkflowController,
  workflowStatusController,
  getWorkflowLogsController,
  activeWorkflowsController
};
