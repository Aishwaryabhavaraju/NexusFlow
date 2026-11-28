const nodeRegistry = require("./nodeRegistry");

const buildPipeline = (parsedGraph, sortedNodes, context = {}) => {
  if (!Array.isArray(sortedNodes) || sortedNodes.length === 0) {
    throw new Error("No nodes available to build pipeline");
  }

  let pipeline$ = null;

  for (const node of sortedNodes) {
    const nodeHandler = nodeRegistry[node.type];

    if (!nodeHandler) {
      throw new Error(`Unsupported node type: ${node.type}`);
    }

    if (node.type === "sensor") {
      if (pipeline$ !== null) {
        throw new Error("Multiple sensor nodes are not supported");
      }

      pipeline$ = nodeHandler(node, context);
      continue;
    }

    if (!pipeline$) {
      throw new Error(
        `Sensor source must appear before node: ${node.id}`
      );
    }

    const operator = nodeHandler(node, context);

    if (typeof operator !== "function") {
      throw new Error(
        `Node ${node.id} did not return an RxJS operator`
      );
    }

    pipeline$ = pipeline$.pipe(operator);
  }

  if (!pipeline$) {
    throw new Error("Unable to create pipeline: Sensor source missing");
  }

  return pipeline$;
};

module.exports = buildPipeline;
