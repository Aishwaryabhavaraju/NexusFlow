const mongoose = require("mongoose");

const workflowExecutionSchema = new mongoose.Schema(
  {
    executionId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },

    workflowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Graph",
      required: true,
      index: true
    },

    workflowName: {
      type: String,
      default: "Unnamed Workflow"
    },

    status: {
      type: String,
      enum: [
        "starting",
        "running",
        "stopped",
        "completed",
        "failed"
      ],
      default: "starting",
      index: true
    },

    startedAt: {
      type: Date,
      default: Date.now,
      index: true
    },

    endedAt: Date,

    durationMs: {
      type: Number,
      default: null
    },

    telemetryProcessed: {
      type: Number,
      default: 0
    },

    alertsGenerated: {
      type: Number,
      default: 0
    },

    notificationsSent: {
      type: Number,
      default: 0
    },

    error: {
      type: String,
      default: null
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

workflowExecutionSchema.index({
  workflowId: 1,
  startedAt: -1
});

module.exports = mongoose.model(
  "WorkflowExecution",
  workflowExecutionSchema
);
