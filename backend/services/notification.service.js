const { randomUUID } = require("crypto");

// Mock SMS notification service.
const sendMockSMS = async (notification) => {
  const {
    recipient,
    message,
    alertId,
    deviceId,
    metric,
    value
  } = notification;

  if (!recipient || typeof recipient !== "string") {
    throw new Error("Valid SMS recipient is required");
  }

  if (!message || typeof message !== "string") {
    throw new Error("SMS message is required");
  }

  const smsRecord = {
    smsId: randomUUID(),
    alertId,
    recipient,
    deviceId,
    metric,
    processedValue: value,
    message,
    status: "sent",
    provider: "MOCK_SMS_PROVIDER",
    sentAt: new Date().toISOString()
  };

  // Simulate successful SMS delivery.
  console.log("\n========== MOCK SMS SENT ==========");

  console.log(JSON.stringify(smsRecord, null, 2));

  console.log("===================================\n");

  return smsRecord;
};

module.exports = {
  sendMockSMS
};
