const { randomUUID } = require("crypto");
const { tap } = require("rxjs/operators");

const createSmsAlert = (node, context = {}) => {
  const {
    message,
    phoneNumber,
    recipientName = "User",
    severity = "warning"
  } = node.data || {};

  if (!message || typeof message !== "string" || !message.trim()) {
    throw new Error("SMS Alert requires a valid message");
  }

  if (
    phoneNumber !== undefined &&
    (typeof phoneNumber !== "string" ||
      !/^\+?[0-9]{10,15}$/.test(phoneNumber))
  ) {
    throw new Error("Invalid SMS recipient phone number");
  }

  const supportedSeverities = [
    "info",
    "warning",
    "critical"
  ];

  if (!supportedSeverities.includes(severity)) {
    throw new Error("Invalid SMS alert severity");
  }

  if (typeof context.sendSMS !== "function") {
    throw new Error("SMS notification service is unavailable");
  }

  return (source$) =>
    source$.pipe(
      tap((event) => {
        if (
          typeof event.value !== "number" ||
          !Number.isFinite(event.value)
        ) {
          throw new Error(
            "SMS Alert received an invalid processed value"
          );
        }

        const alertId = randomUUID();

        const timestamp = event.timestamp
          ? new Date(event.timestamp).toISOString()
          : new Date().toISOString();

        const alertEvent = {
          alertId,
          type: "SMS_ALERT_TRIGGERED",
          workflowId: context.workflowId || null,
          nodeId: node.id,
          deviceId: event.deviceId,
          metric: event.metric,
          processedValue: event.value,
          severity,
          recipientName,
          recipient: phoneNumber || "MOCK-RECIPIENT",
          message: message.trim(),
          telemetryTimestamp: timestamp,
          triggeredAt: new Date().toISOString()
        };

        console.log(
          "SMS Alert Event:",
          JSON.stringify(alertEvent, null, 2)
        );

        // Notify the alert event handler if configured.
        if (typeof context.sendAlert === "function") {
          context.sendAlert(alertEvent);
        }

        // Trigger mock SMS delivery.
        Promise.resolve(
          context.sendSMS({
            alertId,
            recipient: alertEvent.recipient,
            message: alertEvent.message,
            deviceId: event.deviceId,
            metric: event.metric,
            value: event.value
          })
        )
          .then((smsResult) => {
            if (typeof context.onSMSResult === "function") {
              context.onSMSResult({
                ...alertEvent,
                sms: smsResult
              });
            }
          })
          .catch((error) => {
            console.error(
              "Mock SMS delivery failed:",
              error.message
            );

            if (typeof context.onSMSResult === "function") {
              context.onSMSResult({
                ...alertEvent,
                sms: {
                  status: "failed",
                  error: error.message
                }
              });
            }
          });
      })
    );
};

module.exports = createSmsAlert;
