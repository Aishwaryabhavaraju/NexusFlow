const { tap } = require("rxjs/operators");
const nodeRegistry = require("./nodeRegistry");

const buildPipeline = (
  parsedGraph,
  sortedNodes,
  context = {}
) => {
  if (!Array.isArray(sortedNodes) || sortedNodes.length === 0) {
    throw new Error("No nodes available to build pipeline");
  }

  const hasEdges =
    parsedGraph &&
    Array.isArray(parsedGraph.edges) &&
    parsedGraph.edges.length > 0;

  const incomingNodeMap = new Map();

  // Build predecessor lookup once when graph edges are provided.
  if (hasEdges) {
    for (const edge of parsedGraph.edges) {
      incomingNodeMap.set(edge.target, edge.source);
    }
  }

  const emitNodeTrace = typeof context.onNodeEvent === "function";

  let pipeline$ = null;

  for (const node of sortedNodes) {
    const handler = nodeRegistry[node.type];

    if (!handler) {
      throw new Error(
        `Unsupported node type: ${node.type}`
      );
    }

    if (node.type === "sensor") {
      if (pipeline$ !== null) {
        throw new Error(
          "Multiple sensor sources are not supported"
        );
      }

      pipeline$ = handler(node, context);

      if (emitNodeTrace) {
        pipeline$ = pipeline$.pipe(
          tap((event) => context.onNodeEvent(node.id, event))
        );
      }

      continue;
    }

    if (!pipeline$) {
      throw new Error(
        `No source stream available for node ${node.id}`
      );
    }

    if (hasEdges) {
      const previousNodeId = incomingNodeMap.get(node.id);

      if (!previousNodeId) {
        throw new Error(
          `Missing predecessor for node ${node.id}`
        );
      }
    }

    const operator = handler(node, context);

    if (typeof operator !== "function") {
      throw new Error(
        `Node ${node.id} did not return an RxJS operator`
      );
    }

    pipeline$ = pipeline$.pipe(operator);

    if (emitNodeTrace) {
      pipeline$ = pipeline$.pipe(
        tap((event) => context.onNodeEvent(node.id, event))
      );
    }
  }

  if (!pipeline$) {
    throw new Error("Graph does not contain a sensor source");
  }

  return pipeline$;
};

module.exports = buildPipeline;
