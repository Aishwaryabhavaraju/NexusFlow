const { randomUUID } = require("crypto");
const { tap } = require("rxjs/operators");

const createActionTrigger = (node, context = {}) => {
  const {
    actionType = "alert",
    message,
    severity = "warning"
  } = node.data || {};

  // Validate action type
  if (actionType !== "alert") {
    throw new Error(
      `Unsupported action type: ${actionType}`
    );
  }

  // Validate alert message
  if (
    typeof message !== "string" ||
    !message.trim()
  ) {
    throw new Error(
      "Action Trigger requires a valid alert message"
    );
  }

  // Validate severity
  const supportedSeverities = [
    "info",
    "warning",
    "critical"
  ];

  if (!supportedSeverities.includes(severity)) {
    throw new Error("Invalid alert severity");
  }

  return (source$) =>
    source$.pipe(
      tap((event) => {
        if (
          typeof event.value !== "number" ||
          !Number.isFinite(event.value)
        ) {
          throw new Error(
            "Action Trigger received an invalid value"
          );
        }

        const triggeredAt = new Date();

        // Create structured alert event
        const alertEvent = {
          eventId: randomUUID(),

          type: "ALERT_TRIGGERED",

          actionType,

          severity,

          workflowId: context.workflowId || null,

          nodeId: node.id,

          deviceId: event.deviceId,

          metric: event.metric,

          value: event.value,

          message: message.trim(),

          telemetryTimestamp: event.timestamp
            ? new Date(event.timestamp).toISOString()
            : null,

          triggeredAt: triggeredAt.toISOString()
        };

        // Display alert in backend console
        console.log(
          "\n========== ALERT TRIGGERED =========="
        );

        console.log(
          JSON.stringify(alertEvent, null, 2)
        );

        console.log(
          "=====================================\n"
        );

        // Send alert to the registered callback
        if (typeof context.sendAlert === "function") {
          context.sendAlert(alertEvent);
        }
      })
    );
};

module.exports = createActionTrigger;
