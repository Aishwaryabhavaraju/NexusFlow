const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const authRoutes = require("./routes/auth.routes");
const graphRoutes = require("./routes/graph.routes");
const telemetryRoutes = require("./routes/telemetry.routes");
const ruleRoutes = require("./routes/rule.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const historyRoutes = require("./routes/history.routes");
const errorHandler = require("./middleware/error.middleware");
const { getActiveWorkflowCount } = require("./services/workflowRuntime.service");

const app = express();

// Security and middleware
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

// Health check
app.get("/api/health", (req, res) => {
  const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];
  const dbStatus = dbStates[mongoose.connection.readyState] || "unknown";
  res.status(200).json({
    success: true,
    message: "NexusFlow backend is running",
    environment: process.env.NODE_ENV,
    database: dbStatus,
    activeWorkflows: getActiveWorkflowCount(),
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date()
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/graphs", graphRoutes);
app.use("/api/telemetry", telemetryRoutes);
app.use("/api/rules", ruleRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/history", historyRoutes);

// Invalid route handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found"
  });
});

// Central error handler
app.use(errorHandler);

module.exports = app;
