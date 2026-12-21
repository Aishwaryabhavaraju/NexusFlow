import SensorNode from "./SensorNode";
import MovingAverageNode from "./MovingAverageNode";
import MathOperationNode from "./MathOperationNode";
import ThresholdNode from "./ThresholdNode";
import SmsAlertNode from "./SmsAlertNode";
import ActionTriggerNode from "./ActionTriggerNode";
import WebhookNode from "./WebhookNode";

export const nodeTypes = {
  sensor: SensorNode,
  movingAverage: MovingAverageNode,
  mathOperation: MathOperationNode,
  threshold: ThresholdNode,
  smsAlert: SmsAlertNode,
  actionTrigger: ActionTriggerNode,
  webhook: WebhookNode
};

export {
  SensorNode,
  MovingAverageNode,
  MathOperationNode,
  ThresholdNode,
  SmsAlertNode,
  ActionTriggerNode,
  WebhookNode
};
