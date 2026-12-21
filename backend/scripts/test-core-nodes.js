const assert = require("assert");
const { Subject, of } = require("rxjs");

const nodeRegistry = require("../compiler/nodeRegistry");
const buildPipeline = require("../compiler/pipelineBuilder");

// --------------------------------------------------
// TEST 1: Individual Math Operation Node
// --------------------------------------------------

console.log("\nTEST 1: Math Operation Node");

const mathCases = [
  ["add", 10, 5, 15],
  ["subtract", 10, 5, 5],
  ["multiply", 10, 5, 50],
  ["divide", 10, 5, 2]
];

for (const [operation, input, operand, expected] of mathCases) {
  let result;

  of({ value: input }).pipe(
    nodeRegistry.mathOperation({
      data: { operation, operand }
    })
  ).subscribe((event) => {
    result = event.value;
  });

  assert.strictEqual(result, expected);
  console.log(`PASS: ${operation} -> ${result}`);
}

// --------------------------------------------------
// TEST 2: Moving Average Node
// --------------------------------------------------

console.log("\nTEST 2: Moving Average Node");

const movingAverageInput$ = new Subject();
const movingAverageResults = [];

movingAverageInput$.pipe(
  nodeRegistry.movingAverage({
    data: { windowSize: 3 }
  })
).subscribe((event) => {
  movingAverageResults.push(event.value);
});

[70, 80, 90, 100, 110].forEach((value) => {
  movingAverageInput$.next({ value });
});

assert.deepStrictEqual(
  movingAverageResults,
  [70, 75, 80, 90, 100]
);

console.log("PASS: Moving averages:", movingAverageResults);

movingAverageInput$.complete();

// --------------------------------------------------
// TEST 3: Threshold Node
// --------------------------------------------------

console.log("\nTEST 3: Threshold Node");

const thresholdResults = [];

of(
  { value: 60 },
  { value: 75 },
  { value: 80 },
  { value: 90 },
  { value: 100 }
).pipe(
  nodeRegistry.threshold({
    data: {
      operator: "gte",
      value: 80
    }
  })
).subscribe((event) => {
  thresholdResults.push(event.value);
});

assert.deepStrictEqual(thresholdResults, [80, 90, 100]);

console.log("PASS: Threshold results:", thresholdResults);

// --------------------------------------------------
// TEST 4: Complete Real-Time Pipeline
// Sensor -> Moving Average -> Math -> Threshold
// --------------------------------------------------

console.log("\nTEST 4: Complete Real-Time Pipeline");

const telemetrySubject = new Subject();
const pipelineResults = [];

const sortedNodes = [
  {
    id: "sensor-1",
    type: "sensor",
    data: {
      deviceId: "TURBINE-001",
      metric: "temperature"
    }
  },
  {
    id: "moving-average-1",
    type: "movingAverage",
    data: {
      windowSize: 3
    }
  },
  {
    id: "math-1",
    type: "mathOperation",
    data: {
      operation: "multiply",
      operand: 1
    }
  },
  {
    id: "threshold-1",
    type: "threshold",
    data: {
      operator: "gte",
      value: 80
    }
  }
];

const pipeline$ = buildPipeline(
  {},
  sortedNodes,
  {
    telemetryStream$: telemetrySubject.asObservable()
  }
);

const subscription = pipeline$.subscribe({
  next: (event) => {
    pipelineResults.push(event);

    console.log(
      "Pipeline output:",
      event.deviceId,
      event.metric,
      event.value
    );
  },
  error: (error) => {
    console.error("Pipeline error:", error.message);
  }
});

// Send readings from the configured turbine.
[70, 80, 90, 100, 110].forEach((value) => {
  telemetrySubject.next({
    deviceId: "TURBINE-001",
    metric: "temperature",
    value,
    timestamp: new Date()
  });
});

// Send unrelated telemetry.
// The Sensor Node should filter this out.
telemetrySubject.next({
  deviceId: "TURBINE-002",
  metric: "temperature",
  value: 200,
  timestamp: new Date()
});

telemetrySubject.next({
  deviceId: "TURBINE-001",
  metric: "pressure",
  value: 200,
  timestamp: new Date()
});

assert.deepStrictEqual(
  pipelineResults.map((event) => event.value),
  [80, 90, 100]
);

assert.strictEqual(pipelineResults.length, 3);

console.log("PASS: Sensor filtering");
console.log("PASS: Moving Average execution");
console.log("PASS: Math Operation execution");
console.log("PASS: Threshold filtering");
console.log("PASS: Complete real-time pipeline");

subscription.unsubscribe();
telemetrySubject.complete();

console.log("\nALL CORE NODE TESTS PASSED!");
