const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const http = require("http");
const app = require("./app");

const { Server } = require("socket.io");
const {
  initializeSocket
} = require("./services/socket.service");

const connectDB = require("./config/db");

const {
  startStreamProcessor
} = require("./services/streamProcessor.service");

// Create HTTP server using Express app.
const server = http.createServer(app);

// Initialize Socket.IO.
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Register socket event handlers.
initializeSocket(io);

// Start application.
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    // Start the RxJS telemetry listener
    startStreamProcessor();

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log("Socket.IO is ready");
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();
