const mongoose = require("mongoose");

const alertHistorySchema = new mongoose.Schema(
  {
    eventId: {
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

    nodeId: {
      type: String,
      required: true
    },

    deviceId: {
      type: String,
      required: true,
      index: true
    },

    metric: {
      type: String,
      required: true
    },

    processedValue: {
      type: Number,
      required: true
    },

    severity: {
      type: String,
      enum: ["info", "warning", "critical"],
      default: "warning",
      index: true
    },

    type: {
      type: String,
      enum: [
        "ALERT_TRIGGERED",
        "SMS_ALERT_TRIGGERED",
        "WEBHOOK_TRIGGERED"
      ],
      required: true
    },

    message: {
      type: String,
      required: true
    },

    telemetryTimestamp: Date,

    triggeredAt: {
      type: Date,
      default: Date.now,
      index: true
    },

    notificationResults: [{
      channel: {
        type: String,
        enum: ["sms", "webhook"]
      },

      status: {
        type: String,
        enum: ["sent", "success", "failed", "pending"]
      },

      destination: String,
      httpStatus: Number,
      responseMessage: String,
      error: String,
      completedAt: Date
    }]
  },
  {
    timestamps: true
  }
);

alertHistorySchema.index({
  workflowId: 1,
  triggeredAt: -1
});

alertHistorySchema.index({
  deviceId: 1,
  triggeredAt: -1
});

module.exports = mongoose.model(
  "AlertHistory",
  alertHistorySchema
);
