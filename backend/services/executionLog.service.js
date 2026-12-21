const { randomUUID } = require("crypto");

const WorkflowExecution = require(
  "../models/workflowExecution.model"
);

const startExecution = async (graphId, workflowName) => {
  const execution = await WorkflowExecution.create({
    executionId: randomUUID(),
    workflowId: graphId,
    workflowName: workflowName || "Unnamed Workflow",
    status: "starting",
    startedAt: new Date()
  });

  return execution;
};

const updateExecution = async (executionId, updates) => {
  const allowedFields = [
    "status",
    "endedAt",
    "durationMs",
    "telemetryProcessed",
    "alertsGenerated",
    "notificationsSent",
    "error",
    "metadata"
  ];

  const safeUpdates = {};

  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      safeUpdates[field] = updates[field];
    }
  }

  return WorkflowExecution.findOneAndUpdate(
    { executionId },
    { $set: safeUpdates },
    { returnDocument: "after", runValidators: true }
  );
};

const incrementExecutionCount = async (
  executionId,
  field,
  amount = 1
) => {
  const allowedCounters = [
    "telemetryProcessed",
    "alertsGenerated",
    "notificationsSent"
  ];

  if (!allowedCounters.includes(field)) {
    throw new Error("Invalid execution counter");
  }

  return WorkflowExecution.findOneAndUpdate(
    { executionId },
    { $inc: { [field]: amount } },
    { returnDocument: "after" }
  );
};

const finishExecution = async (
  executionId,
  status,
  error = null
) => {
  const execution = await WorkflowExecution.findOne({
    executionId
  });

  if (!execution) {
    return null;
  }

  const endedAt = new Date();

  return updateExecution(executionId, {
    status,
    endedAt,
    durationMs: endedAt.getTime() -
      execution.startedAt.getTime(),
    error
  });
};

module.exports = {
  startExecution,
  updateExecution,
  incrementExecutionCount,
  finishExecution
};
