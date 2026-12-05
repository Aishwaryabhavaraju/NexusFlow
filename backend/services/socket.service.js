let io = null;
const warnedEvents = new Set();

// Initialize Socket.IO server instance.
const initializeSocket = (socketServer) => {
  io = socketServer;

  io.on("connection", (socket) => {
    console.log("Socket client connected:", socket.id);

    // Join a workflow-specific room.
    socket.on("workflow:join", (graphId) => {
      if (
        typeof graphId !== "string" ||
        !graphId.trim()
      ) {
        return;
      }

      socket.join(`workflow:${graphId}`);

      socket.emit("workflow:joined", {
        graphId,
        message: "Joined workflow room successfully"
      });
    });

    // Leave a workflow-specific room.
    socket.on("workflow:leave", (graphId) => {
      if (
        typeof graphId !== "string" ||
        !graphId.trim()
      ) {
        return;
      }

      socket.leave(`workflow:${graphId}`);

      socket.emit("workflow:left", {
        graphId,
        message: "Left workflow room successfully"
      });
    });

    socket.on("disconnect", (reason) => {
      console.log(
        "Socket client disconnected:",
        socket.id,
        reason
      );
    });
  });

  console.log("Socket.IO service initialized");

  return io;
};

// Broadcast to every connected client.
const broadcast = (event, data) => {
  if (!io) {
    if (!warnedEvents.has(event)) {
      warnedEvents.add(event);
      console.warn(`Socket.IO not initialized: ${event}`);
    }
    return;
  }

  io.emit(event, data);
};

// Broadcast to clients in a particular workflow room.
const broadcastToWorkflow = (graphId, event, data) => {
  if (!io) {
    if (!warnedEvents.has(event)) {
      warnedEvents.add(event);
      console.warn(`Socket.IO not initialized: ${event}`);
    }
    return;
  }

  io.to(`workflow:${graphId}`).emit(event, data);
};

// Return the Socket.IO instance.
const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO has not been initialized");
  }

  return io;
};

module.exports = {
  initializeSocket,
  broadcast,
  broadcastToWorkflow,
  getIO
};
