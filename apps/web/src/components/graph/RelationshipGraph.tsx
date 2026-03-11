'use client';

import { useState, useMemo, useCallback } from 'react';

interface GraphNode {
  id: string;
  type: string;
  label: string;
}

interface GraphEdge {
  source: string;
  target: string;
  type: string;
  strength: number;
}

interface Props {
  nodes: GraphNode[];
  edges: GraphEdge[];
  width?: number;
  height?: number;
  onNodeClick?: (node: GraphNode) => void;
}

const TYPE_COLORS: Record<string, string> = {
  contact: '#3b82f6',
  donor: '#3b82f6',
  campaign: '#22c55e',
  event: '#a855f7',
};

const TYPE_LABELS: Record<string, string> = {
  contact: 'Donor',
  donor: 'Donor',
  campaign: 'Campaign',
  event: 'Event',
};

function circularLayout(
  nodes: GraphNode[],
  width: number,
  height: number
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.35;

  nodes.forEach((node, i) => {
    const angle = (2 * Math.PI * i) / nodes.length - Math.PI / 2;
    positions.set(node.id, {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  });

  return positions;
}

export function RelationshipGraph({ nodes, edges, width = 600, height = 400, onNodeClick }: Props) {
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const positions = useMemo(() => circularLayout(nodes, width, height), [nodes, width, height]);

  const handleNodeClick = useCallback(
    (node: GraphNode) => {
      setSelectedNode((prev) => (prev === node.id ? null : node.id));
      onNodeClick?.(node);
    },
    [onNodeClick]
  );

  const selectedEdges = useMemo(() => {
    if (!selectedNode) return new Set<number>();
    const indices = new Set<number>();
    edges.forEach((edge, i) => {
      if (edge.source === selectedNode || edge.target === selectedNode) {
        indices.add(i);
      }
    });
    return indices;
  }, [selectedNode, edges]);

  if (nodes.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed border-gray-300 text-sm text-gray-500"
        style={{ width, height }}
      >
        No relationships found
      </div>
    );
  }

  return (
    <div className="relative">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="rounded-lg border border-gray-200 bg-white"
      >
        {edges.map((edge, i) => {
          const from = positions.get(edge.source);
          const to = positions.get(edge.target);
          if (!from || !to) return null;

          const isHighlighted = selectedNode ? selectedEdges.has(i) : true;
          const opacity = isHighlighted ? 0.3 + edge.strength * 0.7 : 0.1;

          return (
            <g key={`edge-${i}`}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke="#94a3b8"
                strokeWidth={1 + edge.strength * 2}
                strokeOpacity={opacity}
              />
              {isHighlighted && edge.strength > 0.5 && (
                <text
                  x={(from.x + to.x) / 2}
                  y={(from.y + to.y) / 2 - 6}
                  textAnchor="middle"
                  className="fill-gray-400 text-[10px]"
                >
                  {edge.type}
                </text>
              )}
            </g>
          );
        })}

        {nodes.map((node) => {
          const pos = positions.get(node.id);
          if (!pos) return null;

          const color = TYPE_COLORS[node.type] ?? '#6b7280';
          const isSelected = selectedNode === node.id;
          const isHovered = hoveredNode === node.id;
          const isConnected =
            selectedNode === null ||
            isSelected ||
            edges.some(
              (e, i) => selectedEdges.has(i) && (e.source === node.id || e.target === node.id)
            );
          const nodeOpacity = isConnected ? 1 : 0.3;
          const radius = isSelected ? 22 : isHovered ? 20 : 16;

          return (
            <g
              key={node.id}
              className="cursor-pointer"
              opacity={nodeOpacity}
              onClick={() => handleNodeClick(node)}
              onMouseEnter={() => setHoveredNode(node.id)}
              onMouseLeave={() => setHoveredNode(null)}
            >
              <circle
                cx={pos.x}
                cy={pos.y}
                r={radius}
                fill={color}
                stroke={isSelected ? '#1e293b' : 'white'}
                strokeWidth={isSelected ? 3 : 2}
                className="transition-all duration-150"
              />
              <text
                x={pos.x}
                y={pos.y + radius + 14}
                textAnchor="middle"
                className="fill-gray-700 text-xs font-medium"
              >
                {node.label.length > 16 ? node.label.slice(0, 14) + '...' : node.label}
              </text>
              <text
                x={pos.x}
                y={pos.y + radius + 26}
                textAnchor="middle"
                className="fill-gray-400 text-[10px]"
              >
                {TYPE_LABELS[node.type] ?? node.type}
              </text>
            </g>
          );
        })}
      </svg>

      {selectedNode && (
        <div className="absolute bottom-2 left-2 rounded-md bg-white/90 px-3 py-2 text-xs shadow-sm backdrop-blur">
          {(() => {
            const node = nodes.find((n) => n.id === selectedNode);
            if (!node) return null;
            const connectedEdges = edges.filter(
              (e) => e.source === node.id || e.target === node.id
            );
            return (
              <div>
                <p className="font-semibold text-gray-800">{node.label}</p>
                <p className="text-gray-500">
                  {TYPE_LABELS[node.type] ?? node.type} &middot; {connectedEdges.length} connection
                  {connectedEdges.length !== 1 ? 's' : ''}
                </p>
              </div>
            );
          })()}
        </div>
      )}

      <div className="mt-2 flex items-center gap-4 text-xs text-gray-500">
        {Object.entries(TYPE_COLORS).map(([type, color]) => (
          <div key={type} className="flex items-center gap-1">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: color }}
            />
            {TYPE_LABELS[type] ?? type}
          </div>
        ))}
      </div>
    </div>
  );
}
