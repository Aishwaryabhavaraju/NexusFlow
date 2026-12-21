import { useEffect, useState } from "react";
import { socket, connectSocket } from "../services/socket";

export const useSocketStatus = () => {
  const [connected, setConnected] = useState(socket.connected);

  useEffect(() => {
    connectSocket();
    setConnected(socket.connected);

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onDisconnect);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onDisconnect);
    };
  }, []);

  return connected;
};

export const useSocketEvents = ({
  onTelemetry,
  onTelemetryBatch,
  onWorkflowStarted,
  onWorkflowStopped,
  onWorkflowError,
  onNodeActivity,
  onAlert,
  onSMSResult,
  onWebhookResult
} = {}) => {
  useEffect(() => {
    connectSocket();

    const bindings = [
      ["telemetry:update", onTelemetry],
      ["telemetry:batch", onTelemetryBatch],
      ["workflow:started", onWorkflowStarted],
      ["workflow:stopped", onWorkflowStopped],
      ["workflow:error", onWorkflowError],
      ["workflow:node_activity", onNodeActivity],
      ["alert:triggered", onAlert],
      ["notification:sms", onSMSResult],
      ["webhook:result", onWebhookResult]
    ];

    for (const [event, handler] of bindings) {
      if (typeof handler === "function") {
        socket.on(event, handler);
      }
    }

    return () => {
      for (const [event, handler] of bindings) {
        if (typeof handler === "function") {
          socket.off(event, handler);
        }
      }
    };
  }, [
    onTelemetry,
    onTelemetryBatch,
    onWorkflowStarted,
    onWorkflowStopped,
    onWorkflowError,
    onNodeActivity,
    onAlert,
    onSMSResult,
    onWebhookResult
  ]);
};
