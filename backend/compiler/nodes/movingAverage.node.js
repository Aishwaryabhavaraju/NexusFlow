const { scan, map } = require("rxjs/operators");

const createMovingAverage = (node) => {
  const windowSize = Number(node.data?.windowSize);

  if (
    !Number.isInteger(windowSize) ||
    windowSize < 1 ||
    windowSize > 10000
  ) {
    throw new Error("Invalid moving average window size");
  }

  return (source$) =>
    source$.pipe(
      scan(
        (state, event) => {
          const value = Number(event.value);

          if (!Number.isFinite(value)) {
            throw new Error("Invalid telemetry value");
          }

          // Remove the oldest value when the buffer is full.
          if (state.count === windowSize) {
            state.sum -= state.buffer[state.index];
          } else {
            state.count++;
          }

          // Insert the new value.
          state.buffer[state.index] = value;
          state.sum += value;

          state.index = (state.index + 1) % windowSize;

          const average = state.sum / state.count;

          return {
            ...state,
            event: {
              ...event,
              rawValue: value,
              value: average,
              windowSize,
              samplesInWindow: state.count
            }
          };
        },
        {
          buffer: new Array(windowSize),
          index: 0,
          count: 0,
          sum: 0,
          event: null
        }
      ),
      map((state) => state.event)
    );
};

module.exports = createMovingAverage;
