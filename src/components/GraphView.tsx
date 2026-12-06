import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { RefreshCw, ZoomIn, ZoomOut } from 'lucide-react';
import { buildGraphData } from '../core/markdownEngine';
import type { NotePage } from '../core/types';

interface GraphViewProps {
  pages: NotePage[];
  activePageId: string;
  accentColor: string;
  onSelectPage: (pageId: string) => void;
}

interface SimNode {
  id: string;
  title: string;
  icon: string;
  degree: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function GraphView({
  pages,
  activePageId,
  accentColor,
  onSelectPage,
}: GraphViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string>(activePageId);
  const [layoutSeed, setLayoutSeed] = useState(0);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    panStartX: number;
    panStartY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    panStartX: 0,
    panStartY: 0,
  });

  const graph = useMemo(() => buildGraphData(pages), [pages]);

  const nodesRef = useRef<SimNode[]>([]);

  useEffect(() => {
    const count = Math.max(1, graph.nodes.length);
    const radius = 140;
    nodesRef.current = graph.nodes.map((node, index) => {
      const angle = (index / count) * Math.PI * 2 + layoutSeed * 0.5;
      return {
        id: node.id,
        title: node.title,
        icon: node.icon,
        degree: node.degree,
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
      };
    });
  }, [graph.nodes, layoutSeed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;

    const tick = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.max(300, Math.floor(rect.width * dpr));
      const targetH = Math.max(300, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const nodes = nodesRef.current;
      const nodeMap = new Map(nodes.map((n) => [n.id, n]));

      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        a.vx += -a.x * 0.004;
        a.vy += -a.y * 0.004;
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy + 25;
          const force = 1600 / distSq;
          const dist = Math.sqrt(distSq);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        }
      }

      for (const edge of graph.edges) {
        const a = nodeMap.get(edge.source);
        const b = nodeMap.get(edge.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const pull = (dist - 125) * 0.014;
        const fx = (dx / dist) * pull;
        const fy = (dy / dist) * pull;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }

      for (const node of nodes) {
        node.vx *= 0.84;
        node.vy *= 0.84;
        node.x += node.vx;
        node.y += node.vy;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, rect.width, rect.height);

        const cx = rect.width / 2 + pan.x;
        const cy = rect.height / 2 + pan.y;

        ctx.translate(cx, cy);
        ctx.scale(zoom, zoom);

        ctx.lineWidth = 1.4;
        for (const edge of graph.edges) {
          const a = nodeMap.get(edge.source);
          const b = nodeMap.get(edge.target);
          if (!a || !b) continue;
          const highlight =
            a.id === selectedNodeId || b.id === selectedNodeId;
          ctx.strokeStyle = highlight
            ? accentColor
            : 'rgba(160, 160, 190, 0.25)';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }

        for (const node of nodes) {
          const isSelected = node.id === selectedNodeId;
          const radius = 8 + Math.min(node.degree * 2.5, 10);

          ctx.beginPath();
          ctx.arc(node.x, node.y, radius + (isSelected ? 4 : 0), 0, Math.PI * 2);
          ctx.fillStyle = isSelected ? accentColor : 'rgba(139, 92, 246, 0.24)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
          ctx.fillStyle = isSelected ? '#ffffff' : accentColor;
          ctx.fill();

          ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillStyle = getComputedStyle(document.documentElement)
            .getPropertyValue('--text-primary')
            .trim() || '#ececf3';
          ctx.textAlign = 'center';
          ctx.fillText(`${node.icon} ${node.title}`, node.x, node.y + radius + 15);
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [graph.edges, zoom, pan, selectedNodeId, accentColor]);

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      panStartX: pan.x,
      panStartY: pan.y,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    setPan({
      x: dragRef.current.panStartX + dx,
      y: dragRef.current.panStartY + dy,
    });
  };

  const handlePointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const worldX = (e.clientX - rect.left - rect.width / 2 - pan.x) / zoom;
    const worldY = (e.clientY - rect.top - rect.height / 2 - pan.y) / zoom;

    for (const node of nodesRef.current) {
      const dist = Math.hypot(worldX - node.x, worldY - node.y);
      if (dist <= 26) {
        if (selectedNodeId === node.id) {
          onSelectPage(node.id);
        } else {
          setSelectedNodeId(node.id);
        }
        break;
      }
    }
  };

  const selectedPage = pages.find((p) => p.id === selectedNodeId);

  return (
    <div className="view-container">
      <div className="view-header">
        <div>
          <h2 className="view-title">Grafo de Conhecimento</h2>
          <p className="view-subtitle">
            {graph.nodes.length} notas · {graph.edges.length} conexões via [[Wikilinks]]. Toque 2x no nó para abrir.
          </p>
        </div>
        {selectedPage && (
          <button
            className="btn-primary"
            onClick={() => onSelectPage(selectedPage.id)}
          >
            Abrir {selectedPage.icon} {selectedPage.title}
          </button>
        )}
      </div>

      <div className="graph-wrapper">
        <canvas
          ref={canvasRef}
          className="graph-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        />
        <div className="graph-hud">
          <div className="graph-hud-card">
            <span>Arraste para mover · Toque para selecionar</span>
          </div>
          <div className="graph-hud-card">
            <button onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))}>
              <ZoomOut size={16} />
            </button>
            <span>{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom((z) => Math.min(2.2, z + 0.15))}>
              <ZoomIn size={16} />
            </button>
            <button
              onClick={() => {
                setPan({ x: 0, y: 0 });
                setZoom(1);
                setLayoutSeed((s) => s + 1);
              }}
              title="Reorganizar grafo"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
