const Graph = require("../models/graph.model");
const StreamCompiler = require("./streamCompiler.service");
const {
  broadcast,
  broadcastToWorkflow
} = require("./socket.service");

// Stores workflow execution state and subscriptions.
const workflowStates = new Map();

// Stores currently active workflow subscriptions.
const activeWorkflows = new Map();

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
    status: "starting",
    subscription: null,
    startedAt: null,
    stoppedAt: null,
    error: null
  };

  // Reserve this workflow before querying MongoDB.
  workflowStates.set(graphId, executionRecord);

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

    // Compile and subscribe to the workflow.
    const subscription = StreamCompiler.execute(graphData, {
      workflowId: graphId,

      sendAlert: (alert) => {
        console.log("Workflow Alert:", alert);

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

        broadcast("notification:sms", result);

        broadcastToWorkflow(
          graphId,
          "notification:sms",
          result
        );
      },

      onWebhookResult: (result) => {
        console.log("Webhook Result:", result);

        broadcast("webhook:result", result);

        broadcastToWorkflow(
          graphId,
          "webhook:result",
          result
        );
      },

      onData: (data) => {
        console.log(
          `Workflow ${graphId} processed telemetry:`,
          data
        );
      },

      onError: (error) => {
        console.error(
          `Workflow ${graphId} execution failed:`,
          error.message
        );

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
    } else {
      executionRecord.status = "running";
      activeWorkflows.set(graphId, subscription);

      const startedEvent = {
        type: "WORKFLOW_STARTED",
        graphId,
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
      status: executionRecord.status,
      startedAt: executionRecord.startedAt
    };
  } catch (error) {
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

const stopWorkflow = (graphId) => {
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

  const stoppedEvent = {
    type: "WORKFLOW_STOPPED",
    graphId,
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
