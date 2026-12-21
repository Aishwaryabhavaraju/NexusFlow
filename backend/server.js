const http = require("http");
const path = require("path");
const mongoose = require("mongoose");
const { Server } = require("socket.io");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const app = require("./app");
const connectDB = require("./config/db");
const { initializeSocket } = require("./services/socket.service");
const { startStreamProcessor } = require("./services/streamProcessor.service");
const { flushAllMetrics } = require("./services/executionMetrics.service");

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true
  }
});

initializeSocket(io);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    // Start the RxJS telemetry listener
    startStreamProcessor();

    server.listen(PORT, () => {
      console.log(`NexusFlow server running on port ${PORT}`);
      console.log("Socket.IO is ready");
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down...`);

  server.close(async (error) => {
    if (error) {
      console.error("HTTP shutdown error:", error);
      process.exitCode = 1;
    }

    try {
      await flushAllMetrics();
      io.close();
      await mongoose.connection.close();
      console.log("All connections closed");
    } catch (shutdownError) {
      console.error("Shutdown failed:", shutdownError.message);
      process.exitCode = 1;
    }
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

startServer();
