const Graph = require("../models/graph.model");
const StreamCompiler = require("./streamCompiler.service");
const {
  broadcast,
  broadcastToWorkflow
} = require("./socket.service");
const {
  startExecution,
  updateExecution,
  finishExecution
} = require("./executionLog.service");
const {
  recordMetric,
  flushMetrics,
  removeMetrics
} = require("./executionMetrics.service");
const {
  saveAlert,
  updateNotificationResult
} = require("./alertHistory.service");

// Stores workflow execution state and subscriptions.
const workflowStates = new Map();

// Stores currently active workflow subscriptions.
const activeWorkflows = new Map();

const logSafely = async (operation, description) => {
  try {
    return await operation();
  } catch (error) {
    console.error(
      `${description}:`,
      error.message
    );
    return null;
  }
};

// --------------------------------------------------
// START WORKFLOW
// --------------------------------------------------

const startWorkflow = async (graphId) => {
  // Prevent duplicate starts, including concurrent requests.
  const existingState = workflowStates.get(graphId);

  if (
    existingState?.status === "starting" ||
    existingState?.status === "running"
  ) {
    throw new Error("Workflow is already running or starting");
  }

  const executionRecord = {
    graphId,
    executionId: null,
    status: "starting",
    subscription: null,
    startedAt: null,
    stoppedAt: null,
    error: null
  };

  // Reserve this workflow before querying MongoDB.
  workflowStates.set(graphId, executionRecord);

  let executionId = null;

  try {
    // Retrieve saved workflow.
    const graph = await Graph.findById(graphId);

    if (!graph) {
      throw new Error("Workflow not found");
    }

    // Do not execute disabled workflows.
    if (graph.config?.isEnabled === false) {
      throw new Error("Workflow is disabled");
    }

    const graphData =
      typeof graph.toObject === "function"
        ? graph.toObject()
        : graph;

    // Create persistent execution log after loading and validating the graph.
    const execution = await logSafely(
      () => startExecution(graphId, graphData.name),
      "Execution start logging failed"
    );

    if (execution?.executionId) {
      executionId = execution.executionId;
      executionRecord.executionId = executionId;
    }

    // Compile and subscribe to the workflow.
    const subscription = StreamCompiler.execute(graphData, {
      workflowId: graphId,

      sendAlert: (alert) => {
        console.log("Workflow Alert:", alert);

        if (executionId) {
          recordMetric(executionId, "alertsGenerated");
        }

        // Persist alert history.
        logSafely(
          async () => {
            await saveAlert({
              ...alert,
              eventId: alert.eventId || alert.alertId,
              workflowId: graphId,
              processedValue:
                alert.processedValue ?? alert.value
            });
          },
          "Alert history storage failed"
        );

        // Broadcast to all connected clients.
        broadcast("alert:triggered", alert);

        // Broadcast to clients subscribed to this workflow.
        broadcastToWorkflow(
          graphId,
          "alert:triggered",
          alert
        );
      },

      onSMSResult: (result) => {
        console.log("SMS Notification Result:", result);

        if (result.sms?.status === "sent" && executionId) {
          recordMetric(executionId, "notificationsSent");
        }

        logSafely(
          async () => {
            await updateNotificationResult(
              result.alertId,
              {
                channel: "sms",
                status: result.sms?.status || "failed",
                destination: result.recipient,
                error: result.sms?.error || null,
                completedAt: new Date()
              }
            );
          },
          "SMS result storage failed"
        );

        broadcast("notification:sms", result);

        broadcastToWorkflow(
          graphId,
          "notification:sms",
          result
        );
      },

      onWebhookResult: (result) => {
        console.log("Webhook Result:", result);

        if (result.webhook?.status === "success" && executionId) {
          recordMetric(executionId, "notificationsSent");
        }

        logSafely(
          async () => {
            const alertPayload = result.webhook?.payload || result;
            const eventId = alertPayload?.eventId || result.eventId;

            if (eventId) {
              await saveAlert({
                ...alertPayload,
                eventId,
                workflowId: graphId,
                processedValue:
                  alertPayload.processedValue ?? alertPayload.value
              });

              await updateNotificationResult(
                eventId,
                {
                  channel: "webhook",
                  status: result.webhook?.status || "failed",
                  destination: result.webhook?.url,
                  httpStatus: result.webhook?.httpStatus || null,
                  responseMessage:
                    result.webhook?.responseData
                      ? JSON.stringify(result.webhook.responseData)
                      : null,
                  error: result.webhook?.error || null,
                  completedAt: new Date()
                }
              );
            }
          },
          "Webhook result storage failed"
        );

        broadcast("webhook:result", result);

        broadcastToWorkflow(
          graphId,
          "webhook:result",
          result
        );
      },

      onData: () => {
        if (executionId) {
          recordMetric(executionId, "telemetryProcessed");
        }
      },

      onNodeEvent: (nodeId, event) => {
        broadcastToWorkflow(graphId, "workflow:node_activity", {
          graphId,
          nodeId,
          deviceId: event.deviceId,
          metric: event.metric,
          value: event.value,
          rawValue: event.rawValue,
          timestamp: event.timestamp || new Date()
        });
      },

      onError: (error) => {
        console.error(
          `Workflow ${graphId} execution failed:`,
          error.message
        );

        if (executionId) {
          logSafely(
            async () => {
              await flushMetrics(executionId);
              await finishExecution(
                executionId,
                "failed",
                error.message
              );
              removeMetrics(executionId);
            },
            "Execution failure logging failed"
          );
        }

        if (workflowStates.get(graphId) === executionRecord) {
          executionRecord.status = "error";
          executionRecord.error = error.message;
          executionRecord.stoppedAt = new Date();

          activeWorkflows.delete(graphId);

          const errorEvent = {
            type: "WORKFLOW_ERROR",
            graphId,
            status: "error",
            message: error.message,
            occurredAt: new Date()
          };

          broadcast("workflow:error", errorEvent);

          broadcastToWorkflow(
            graphId,
            "workflow:error",
            errorEvent
          );
        }
      },

      onComplete: () => {
        if (executionId) {
          logSafely(
            async () => {
              await flushMetrics(executionId);
              await finishExecution(executionId, "completed");
              removeMetrics(executionId);
            },
            "Execution completion logging failed"
          );
        }

        if (workflowStates.get(graphId) === executionRecord) {
          executionRecord.status = "stopped";
          executionRecord.stoppedAt = new Date();

          activeWorkflows.delete(graphId);
        }
      }
    });

    // Store subscription and execution details.
    executionRecord.subscription = subscription;
    executionRecord.startedAt = new Date();

    // Handle an Observable that may already have terminated.
    if (subscription.closed) {
      executionRecord.status = "stopped";
      executionRecord.stoppedAt = new Date();

      if (executionId) {
        await logSafely(
          async () => {
            await flushMetrics(executionId);
            await finishExecution(executionId, "completed");
            removeMetrics(executionId);
          },
          "Execution completion logging failed"
        );
      }
    } else {
      executionRecord.status = "running";
      activeWorkflows.set(graphId, subscription);

      if (executionId) {
        await logSafely(
          () => updateExecution(executionId, { status: "running" }),
          "Execution running status update failed"
        );
      }

      const startedEvent = {
        type: "WORKFLOW_STARTED",
        graphId,
        executionId,
        status: "running",
        startedAt: executionRecord.startedAt
      };

      broadcast("workflow:started", startedEvent);

      broadcastToWorkflow(
        graphId,
        "workflow:started",
        startedEvent
      );
    }

    return {
      graphId,
      executionId,
      status: executionRecord.status,
      startedAt: executionRecord.startedAt
    };
  } catch (error) {
    if (executionId) {
      await logSafely(
        async () => {
          await flushMetrics(executionId);
          await finishExecution(
            executionId,
            "failed",
            error.message
          );
          removeMetrics(executionId);
        },
        "Execution startup failure logging failed"
      );
    }

    if (workflowStates.get(graphId) === executionRecord) {
      executionRecord.status = "error";
      executionRecord.error = error.message;
      executionRecord.stoppedAt = new Date();

      activeWorkflows.delete(graphId);
    }

    broadcast("workflow:error", {
      type: "WORKFLOW_ERROR",
      graphId,
      status: "error",
      message: error.message,
      occurredAt: new Date()
    });

    throw error;
  }
};

// --------------------------------------------------
// STOP WORKFLOW
// --------------------------------------------------

const stopWorkflow = async (graphId) => {
  const subscription = activeWorkflows.get(graphId);

  if (!subscription) {
    throw new Error("Workflow is not running");
  }

  // Unsubscribe stops future telemetry processing.
  subscription.unsubscribe();

  activeWorkflows.delete(graphId);

  const executionRecord = workflowStates.get(graphId);

  if (executionRecord) {
    executionRecord.status = "stopped";
    executionRecord.stoppedAt = new Date();
    executionRecord.subscription = null;
  }

  if (executionRecord?.executionId) {
    await logSafely(
      async () => {
        await flushMetrics(executionRecord.executionId);
        await finishExecution(
          executionRecord.executionId,
          "stopped"
        );
        removeMetrics(executionRecord.executionId);
      },
      "Execution stop logging failed"
    );
  }

  const stoppedEvent = {
    type: "WORKFLOW_STOPPED",
    graphId,
    executionId: executionRecord?.executionId || null,
    status: "stopped",
    stoppedAt: executionRecord?.stoppedAt || new Date()
  };

  broadcast("workflow:stopped", stoppedEvent);

  broadcastToWorkflow(
    graphId,
    "workflow:stopped",
    stoppedEvent
  );

  return {
    graphId,
    executionId: executionRecord?.executionId || null,
    status: "stopped",
    stoppedAt: executionRecord?.stoppedAt || new Date()
  };
};

// --------------------------------------------------
// GET WORKFLOW STATUS
// --------------------------------------------------

const getWorkflowStatus = (graphId) => {
  const executionRecord = workflowStates.get(graphId);

  if (!executionRecord) {
    return {
      graphId,
      status: "stopped",
      isActive: false
    };
  }

  return {
    graphId,
    executionId: executionRecord.executionId || null,
    status: executionRecord.status,
    isActive: executionRecord.status === "running",
    startedAt: executionRecord.startedAt,
    stoppedAt: executionRecord.stoppedAt,
    error: executionRecord.error
  };
};

// --------------------------------------------------
// GET ACTIVE WORKFLOW COUNT
// --------------------------------------------------

const getActiveWorkflowCount = () => {
  return activeWorkflows.size;
};

// --------------------------------------------------
// GET ALL ACTIVE WORKFLOWS
// --------------------------------------------------

const getActiveWorkflows = () => {
  return Array.from(activeWorkflows.keys());
};

module.exports = {
  startWorkflow,
  stopWorkflow,
  getWorkflowStatus,
  getActiveWorkflowCount,
  getActiveWorkflows
};
