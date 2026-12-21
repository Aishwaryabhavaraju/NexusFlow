import React from "react";

const LiveValueBadge = ({ active, lastValue }) => {
  if (!active && (lastValue === undefined || lastValue === null)) {
    return null;
  }

  const formatted =
    typeof lastValue === "number"
      ? Number.isInteger(lastValue)
        ? lastValue
        : lastValue.toFixed(2)
      : lastValue;

  return (
    <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px]">
      <span className="flex items-center gap-1.5 text-slate-400">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            active ? "bg-emerald-400" : "bg-slate-600"
          }`}
        />
        <span>{active ? "Processing" : "Last Output"}</span>
      </span>
      {formatted !== undefined && formatted !== null && (
        <span className="font-mono font-semibold text-emerald-300 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-800/40">
          {formatted}
        </span>
      )}
    </div>
  );
};

export default LiveValueBadge;
