const {
  initializeSocket,
  broadcast,
  getIO: getSocketIO
} = require("../services/socket.service");

const initSocket = (server) => {
  const { Server } = require("socket.io");
  const ioInstance = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
      credentials: true
    }
  });
  return initializeSocket(ioInstance);
};

const getIO = () => {
  try {
    return getSocketIO();
  } catch {
    return null;
  }
};

const emitTelemetry = (event, data) => {
  broadcast(event, data);
};

module.exports = {
  initSocket,
  getIO,
  emitTelemetry
};
