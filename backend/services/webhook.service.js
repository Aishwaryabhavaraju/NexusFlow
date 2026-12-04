const axios = require("axios");
const { randomUUID } = require("crypto");

const sendWebhook = async (webhookConfig, alertData) => {
  const {
    url,
    method = "POST",
    headers = {},
    timeout = 5000
  } = webhookConfig || {};

  if (!url || typeof url !== "string") {
    throw new Error("Webhook URL is required");
  }

  if (method.toUpperCase() !== "POST") {
    throw new Error("Only POST webhooks are supported");
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("Invalid webhook URL");
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Webhook URL must use HTTP or HTTPS");
  }

  const webhookId = randomUUID();
  const triggeredAt = new Date().toISOString();

  const payload = {
    eventId: alertData?.eventId || randomUUID(),
    eventType: "NEXUSFLOW_ALERT",
    webhookId,
    ...alertData,
    webhookTriggeredAt: triggeredAt
  };

  try {
    const response = await axios({
      url,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers
      },
      data: payload,
      timeout,
      maxRedirects: 0,
      validateStatus: (status) =>
        status >= 200 && status < 300
    });

    const result = {
      webhookId,
      url,
      status: "success",
      httpStatus: response.status,
      responseData: response.data,
      payload,
      triggeredAt,
      completedAt: new Date().toISOString()
    };

    console.log(
      "Webhook delivered:",
      JSON.stringify(result, null, 2)
    );

    return result;
  } catch (error) {
    const result = {
      webhookId,
      url,
      status: "failed",
      httpStatus: error.response?.status || null,
      error: error.message,
      payload,
      triggeredAt,
      completedAt: new Date().toISOString()
    };

    console.error(
      "Webhook delivery failed:",
      JSON.stringify(result, null, 2)
    );

    // Return failure details without crashing the workflow.
    return result;
  }
};

module.exports = {
  sendWebhook
};
