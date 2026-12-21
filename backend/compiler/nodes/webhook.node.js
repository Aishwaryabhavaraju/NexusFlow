const { randomUUID } = require("crypto");
const { tap } = require("rxjs/operators");

const createWebhookNode = (node, context = {}) => {
  const {
    url,
    method = "POST",
    headers = {},
    timeout = 5000
  } = node.data || {};

  if (!url || typeof url !== "string") {
    throw new Error("Webhook node requires a URL");
  }

  if (method.toUpperCase() !== "POST") {
    throw new Error("Webhook node supports POST only");
  }

  if (typeof context.sendWebhook !== "function") {
    throw new Error("Webhook service is unavailable");
  }

  return (source$) =>
    source$.pipe(
      tap((event) => {
        const alertData = {
          eventId: randomUUID(),
          type: "WEBHOOK_TRIGGERED",
          workflowId: context.workflowId || null,
          nodeId: node.id,
          deviceId: event.deviceId,
          metric: event.metric,
          processedValue: event.value,
          telemetryTimestamp: event.timestamp
            ? new Date(event.timestamp).toISOString()
            : null,
          message:
            node.data.message ||
            "Workflow condition satisfied",
          severity: node.data.severity || "warning"
        };

        console.log(
          "Webhook event generated:",
          JSON.stringify(alertData, null, 2)
        );

        // Send webhook asynchronously.
        Promise.resolve(
          context.sendWebhook(
            {
              url,
              method,
              headers,
              timeout
            },
            alertData
          )
        )
          .then((result) => {
            console.log("Webhook result:", result);

            if (typeof context.onWebhookResult === "function") {
              context.onWebhookResult({
                ...alertData,
                webhook: result
              });
            }
          })
          .catch((error) => {
            console.error(
              "Webhook execution error:",
              error.message
            );

            if (typeof context.onWebhookResult === "function") {
              context.onWebhookResult({
                ...alertData,
                webhook: {
                  status: "failed",
                  error: error.message
                }
              });
            }
          });
      })
    );
};

module.exports = createWebhookNode;
