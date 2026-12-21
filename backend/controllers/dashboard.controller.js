const Graph = require("../models/graph.model");
const Telemetry = require("../models/telemetry.model");
const AlertHistory = require("../models/alertHistory.model");
const {
  getActiveWorkflowCount,
  getActiveWorkflows
} = require("../services/workflowRuntime.service");

// @desc    Get aggregated dashboard metrics
// @route   GET /api/dashboard/stats
// @access  Private (Viewer, Operator, Admin)
const getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalWorkflows,
      enabledWorkflows,
      totalReadings,
      devices,
      metrics,
      recentTelemetry,
      recentWorkflows,
      recentAlerts,
      totalAlerts
    ] = await Promise.all([
      Graph.countDocuments(),
      Graph.countDocuments({ "config.isEnabled": true }),
      Telemetry.countDocuments(),
      Telemetry.distinct("metadata.deviceId"),
      Telemetry.distinct("metadata.metric"),
      Telemetry.find()
        .sort({ timestamp: -1 })
        .limit(30)
        .lean(),
      Graph.find()
        .sort({ updatedAt: -1 })
        .limit(5)
        .select("name description config nodes edges createdAt updatedAt")
        .lean(),
      AlertHistory.find()
        .sort({ triggeredAt: -1 })
        .limit(10)
        .lean(),
      AlertHistory.countDocuments()
    ]);

    const runningWorkflowIds = getActiveWorkflows();
    const activeWorkflows = getActiveWorkflowCount();

    res.status(200).json({
      success: true,
      data: {
        totalWorkflows,
        enabledWorkflows,
        activeWorkflows,
        runningWorkflowIds,
        connectedDevices: devices.length,
        devices,
        metrics,
        totalReadings,
        totalAlerts,
        recentAlerts: recentAlerts.map((a) => ({
          id: a.eventId,
          eventId: a.eventId,
          workflowId: a.workflowId,
          nodeId: a.nodeId,
          deviceId: a.deviceId,
          metric: a.metric,
          processedValue: a.processedValue,
          severity: a.severity,
          type: a.type,
          message: a.message,
          timestamp: a.triggeredAt || a.createdAt,
          triggeredAt: a.triggeredAt,
          notificationResults: a.notificationResults || []
        })),
        recentTelemetry: recentTelemetry.map((r) => ({
          _id: r._id,
          deviceId: r.metadata?.deviceId,
          metric: r.metadata?.metric,
          value: r.value,
          timestamp: r.timestamp
        })),
        recentWorkflows
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardStats
};
