import type { FlameNode } from '../types/profiler';
import type { StackSample } from '../types/api';

interface MutableFlameNode {
  name: string;
  value: number;
  children: Map<string, MutableFlameNode>;
}

export function buildFlamegraph(stacks: StackSample[], totalSamples: number): FlameNode {
  const root: MutableFlameNode = {
    name: 'All sampled stacks',
    value: totalSamples,
    children: new Map(),
  };

  for (const stack of stacks) {
    let current = root;

    for (const frame of stack.frames) {
      let child = current.children.get(frame);

      if (!child) {
        child = { name: frame, value: 0, children: new Map() };
        current.children.set(frame, child);
      }

      child.value += stack.sample_count;
      current = child;
    }
  }

  const toFlameNode = (node: MutableFlameNode): FlameNode => ({
    name: node.name,
    value: node.value,
    children: [...node.children.values()]
      .sort((left, right) => right.value - left.value)
      .map(toFlameNode),
  });

  return toFlameNode(root);
}
