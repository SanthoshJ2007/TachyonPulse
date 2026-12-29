import { useEffect, useState } from 'react';
import { Flame, RotateCcw } from 'lucide-react';
import type { FlameNode } from '../../types/profiler';

interface FlamegraphViewProps {
  root: FlameNode;
}

export function FlamegraphView({ root }: FlamegraphViewProps) {
  const [focusedNode, setFocusedNode] = useState<FlameNode>(root);

  useEffect(() => {
    setFocusedNode(root);
  }, [root]);

  const renderNode = (node: FlameNode, totalValue: number, depth = 0) => {
    const widthPercent =
      totalValue > 0 ? Math.max((node.value / totalValue) * 100, 8) : 100;

    return (
      <div key={`${node.name}-${depth}`} className="space-y-1">
        <button
          type="button"
          onClick={() => setFocusedNode(node)}
          style={{ width: `${widthPercent}%` }}
          title={`${node.name} (${node.value} samples)`}
          className="text-left px-2.5 py-1.5 rounded text-xs font-mono truncate border transition cursor-pointer bg-amber-500/20 border-amber-500/40 text-amber-100 hover:bg-amber-500/30"
        >
          {node.name} ({((node.value / Math.max(root.value, 1)) * 100).toFixed(1)}%)
        </button>

        {node.children && node.children.length > 0 && (
          <div className="pl-3 border-l border-slate-800 space-y-1">
            {node.children.map((child) =>
              renderNode(child, focusedNode.value, depth + 1),
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-amber-400" />
          <h2 className="font-semibold text-sm">Sampled stack flamegraph</h2>
        </div>
        <button
          type="button"
          onClick={() => setFocusedNode(root)}
          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-xs flex items-center gap-1 border border-slate-700 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Reset view
        </button>
      </div>

      <p className="text-xs text-slate-500">
        Width represents the share of samples attributed to each stack path. Select a
        frame to inspect its descendants.
      </p>

      <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 overflow-x-auto">
        {renderNode(focusedNode, focusedNode.value)}
      </div>
    </section>
  );
}
