const mongoose = require("mongoose");

const AlertHistory = require(
  "../models/alertHistory.model"
);

const WorkflowExecution = require(
  "../models/workflowExecution.model"
);

// Validate and build pagination.
const getPagination = (query) => {
  const page = Math.max(
    1,
    Number.parseInt(query.page, 10) || 1
  );

  const limit = Math.min(
    100,
    Math.max(
      1,
      Number.parseInt(query.limit, 10) || 20
    )
  );

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

const validObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

// GET /api/history/alerts
const getAlertHistory = async (req, res) => {
  try {
    const { page, limit, skip } =
      getPagination(req.query);

    const filter = {};

    if (req.query.workflowId) {
      if (!validObjectId(req.query.workflowId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid workflow ID"
        });
      }

      filter.workflowId = req.query.workflowId;
    }

    if (req.query.deviceId) {
      filter.deviceId = req.query.deviceId;
    }

    if (req.query.severity) {
      if (
        !["info", "warning", "critical"].includes(
          req.query.severity
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid severity"
        });
      }

      filter.severity = req.query.severity;
    }

    if (req.query.from || req.query.to) {
      filter.triggeredAt = {};

      if (req.query.from) {
        const from = new Date(req.query.from);

        if (Number.isNaN(from.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid from date"
          });
        }

        filter.triggeredAt.$gte = from;
      }

      if (req.query.to) {
        const to = new Date(req.query.to);

        if (Number.isNaN(to.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid to date"
          });
        }

        filter.triggeredAt.$lte = to;
      }

      if (
        filter.triggeredAt.$gte &&
        filter.triggeredAt.$lte &&
        filter.triggeredAt.$gte > filter.triggeredAt.$lte
      ) {
        return res.status(400).json({
          success: false,
          message: "from date must be before to date"
        });
      }
    }

    const [alerts, total] = await Promise.all([
      AlertHistory.find(filter)
        .sort({ triggeredAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      AlertHistory.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Alert history retrieved",
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      },
      data: alerts
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve alert history",
      error: error.message
    });
  }
};

// GET /api/history/alerts/:eventId
const getAlertById = async (req, res) => {
  try {
    const alert = await AlertHistory.findOne({
      eventId: req.params.eventId
    }).lean();

    if (!alert) {
      return res.status(404).json({
        success: false,
        message: "Alert not found"
      });
    }

    return res.status(200).json({
      success: true,
      data: alert
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve alert",
      error: error.message
    });
  }
};

// GET /api/history/executions
const getExecutionHistory = async (req, res) => {
  try {
    const { page, limit, skip } =
      getPagination(req.query);

    const filter = {};

    if (req.query.workflowId) {
      if (!validObjectId(req.query.workflowId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid workflow ID"
        });
      }

      filter.workflowId = req.query.workflowId;
    }

    if (req.query.status) {
      const statuses = [
        "starting",
        "running",
        "stopped",
        "completed",
        "failed"
      ];

      if (!statuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid execution status"
        });
      }

      filter.status = req.query.status;
    }

    const [executions, total] = await Promise.all([
      WorkflowExecution.find(filter)
        .sort({ startedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      WorkflowExecution.countDocuments(filter)
    ]);

    return res.status(200).json({
      success: true,
      message: "Execution history retrieved",
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      },
      data: executions
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve execution history",
      error: error.message
    });
  }
};

// GET /api/history/executions/:executionId
const getExecutionById = async (req, res) => {
  try {
    const execution = await WorkflowExecution.findOne({
      executionId: req.params.executionId
    }).lean();

    if (!execution) {
      return res.status(404).json({
        success: false,
        message: "Execution not found"
      });
    }

    return res.status(200).json({
      success: true,
      data: execution
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve execution",
      error: error.message
    });
  }
};

module.exports = {
  getAlertHistory,
  getAlertById,
  getExecutionHistory,
  getExecutionById
};
