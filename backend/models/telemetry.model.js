const mongoose = require("mongoose");

const telemetrySchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    metric: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    value: {
      type: Number,
      required: true
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
);

telemetrySchema.index({
  deviceId: 1,
  metric: 1,
  timestamp: -1
});

module.exports = mongoose.model("Telemetry", telemetrySchema);
