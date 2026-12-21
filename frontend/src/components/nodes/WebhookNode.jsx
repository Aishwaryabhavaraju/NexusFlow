import React, { memo } from "react";
import { Handle, Position } from "@xyflow/react";
import { Globe } from "lucide-react";
import LiveValueBadge from "./LiveValueBadge";

const WebhookNode = ({ data, selected }) => {
  return (
    <div
      className={`min-w-[220px] rounded-xl border bg-slate-900/95 backdrop-blur-md p-3.5 shadow-xl transition-colors ${
        data._active
          ? "border-emerald-400 ring-2 ring-emerald-400/40 shadow-emerald-500/20"
          : selected
            ? "border-sky-400 ring-2 ring-sky-400/30 shadow-sky-500/20"
            : "border-slate-800 hover:border-slate-700"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!bg-sky-400 !border-slate-900 !w-3 !h-3"
      />

      <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-800">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-400 ring-1 ring-sky-500/20">
          <Globe className="h-4 w-4" />
        </div>
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
            Action (Webhook)
          </span>
          <h4 className="text-xs font-semibold text-slate-100">
            {data.label || "Outbound Webhook"}
          </h4>
        </div>
      </div>

      <div className="mt-2.5 space-y-1.5 text-[11px]">
        <div className="flex items-center justify-between text-slate-400">
          <span>Method:</span>
          <span className="font-mono font-medium text-sky-300 bg-sky-950/60 px-1.5 py-0.5 rounded">
            {data.method || "POST"}
          </span>
        </div>
        <div className="text-slate-400">
          <span className="block mb-1">Endpoint URL:</span>
          <p className="font-mono text-[10px] text-slate-200 bg-slate-800/80 p-1.5 rounded truncate max-w-[190px]">
            {data.url || "Not Configured"}
          </p>
        </div>
      </div>

      <LiveValueBadge active={data._active} lastValue={data._lastValue} />
    </div>
  );
};

export default memo(WebhookNode);
