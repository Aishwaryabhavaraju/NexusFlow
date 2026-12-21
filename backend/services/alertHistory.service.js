const AlertHistory = require(
  "../models/alertHistory.model"
);

const saveAlert = async (alert) => {
  const {
    eventId,
    workflowId,
    nodeId,
    deviceId,
    metric,
    processedValue,
    severity,
    type,
    message,
    telemetryTimestamp,
    triggeredAt
  } = alert;

  if (
    !eventId ||
    !workflowId ||
    !nodeId ||
    !deviceId ||
    !metric ||
    !Number.isFinite(processedValue)
  ) {
    throw new Error("Invalid alert data");
  }

  // Avoid duplicate records if an event is delivered twice.
  return AlertHistory.findOneAndUpdate(
    { eventId },
    {
      $setOnInsert: {
        eventId,
        workflowId,
        nodeId,
        deviceId,
        metric,
        processedValue,
        severity,
        type,
        message,
        telemetryTimestamp,
        triggeredAt: triggeredAt || new Date()
      }
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true
    }
  );
};

const updateNotificationResult = async (
  eventId,
  notification
) => {
  return AlertHistory.findOneAndUpdate(
    { eventId },
    {
      $push: {
        notificationResults: notification
      }
    },
    {
      returnDocument: "after",
      runValidators: true
    }
  );
};

module.exports = {
  saveAlert,
  updateNotificationResult
};
