import React, { useState } from 'react';
import { Flame, RotateCcw } from 'lucide-react';
import { FlameNode } from '../../types/profiler';

interface FlamegraphViewProps {
  root: FlameNode;
}

export function FlamegraphView({ root }: FlamegraphViewProps) {
  const [focusedNode, setFocusedNode] = useState<FlameNode>(root);

  const renderNode = (node: FlameNode, totalValue: number, depth = 0) => {
    const widthPercent = Math.max((node.value / totalValue) * 100, 8);
    const isBlocking = node.name.includes('BLOCKING');

    return (
      <div key={`${node.name}-${depth}`} className="space-y-1">
        <button
          onClick={() => setFocusedNode(node)}
          style={{ width: `${widthPercent}%` }}
          title={`${node.name} (${node.value} samples)`}
          className={`text-left px-2.5 py-1.5 rounded text-xs font-mono truncate border transition cursor-pointer ${
            isBlocking
              ? 'bg-rose-600/30 border-rose-500/50 text-rose-200 hover:bg-rose-600/40'
              : 'bg-amber-500/20 border-amber-500/40 text-amber-100 hover:bg-amber-500/30'
          }`}
        >
          {node.name} ({((node.value / root.value) * 100).toFixed(1)}%)
        </button>

        {node.children && node.children.length > 0 && (
          <div className="pl-3 border-l border-slate-800 space-y-1">
            {node.children.map((child) =>
              renderNode(child, focusedNode.value, depth + 1)
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-amber-400" />
          <h2 className="font-semibold text-sm">
            Async-Aware CPU &amp; Latency Flamegraph
          </h2>
        </div>
        <button
          onClick={() => setFocusedNode(root)}
          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-xs flex items-center gap-1 border border-slate-700 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Reset Zoom
        </button>
      </div>

      <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto">
        {renderNode(focusedNode, focusedNode.value)}
      </div>
    </section>
  );
}
