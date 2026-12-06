import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { ArrowUpRight, RefreshCw, ZoomIn, ZoomOut } from 'lucide-react';
import { buildGraphData } from '../../domain/markdown';
import { useCortex } from '../../state/CortexContext';

interface SimNode {
  id: string;
  title: string;
  icon: string;
  degree: number;
  tags: string[];
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function GraphView() {
  const { vault, dispatch } = useCortex();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'connected'>('all');
  const [zoomUi, setZoomUi] = useState(1);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(vault.activePageId);
  const [layoutSeed, setLayoutSeed] = useState(0);

  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const selectedIdRef = useRef(selectedNodeId);
  selectedIdRef.current = selectedNodeId;

  const gestureRef = useRef<{
    mode: 'none' | 'pan' | 'pinch';
    moved: boolean;
    startX: number;
    startY: number;
    panStartX: number;
    panStartY: number;
    pinchStartDist: number;
    pinchStartZoom: number;
  }>({
    mode: 'none',
    moved: false,
    startX: 0,
    startY: 0,
    panStartX: 0,
    panStartY: 0,
    pinchStartDist: 1,
    pinchStartZoom: 1,
  });

  const graph = useMemo(() => {
    const raw = buildGraphData(vault.pages);
    if (filterMode === 'all') return raw;
    const connectedIds = new Set<string>();
    for (const edge of raw.edges) {
      connectedIds.add(edge.source);
      connectedIds.add(edge.target);
    }
    return {
      nodes: raw.nodes.filter((n) => connectedIds.has(n.id)),
      edges: raw.edges,
    };
  }, [vault.pages, filterMode]);

  const nodesRef = useRef<SimNode[]>([]);
  const edgesRef = useRef(graph.edges);
  edgesRef.current = graph.edges;

  useEffect(() => {
    const count = Math.max(1, graph.nodes.length);
    const radius = 135;
    nodesRef.current = graph.nodes.map((node, index) => {
      const angle = (index / count) * Math.PI * 2 + layoutSeed * 0.6;
      return {
        id: node.id,
        title: node.title,
        icon: node.icon,
        degree: node.degree,
        tags: node.tags,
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
      const targetW = Math.max(280, Math.floor(rect.width * dpr));
      const targetH = Math.max(240, Math.floor(rect.height * dpr));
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
          const force = 1550 / distSq;
          const dist = Math.sqrt(distSq);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        }
      }

      for (const edge of edgesRef.current) {
        const a = nodeMap.get(edge.source);
        const b = nodeMap.get(edge.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const pull = (dist - 120) * 0.014;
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
        const currentZoom = zoomRef.current;
        const currentPan = panRef.current;
        const currentSel = selectedIdRef.current;
        const accent = vault.settings.accentColor;

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, rect.width, rect.height);

        ctx.translate(rect.width / 2 + currentPan.x, rect.height / 2 + currentPan.y);
        ctx.scale(currentZoom, currentZoom);

        ctx.lineWidth = 1.5;
        for (const edge of edgesRef.current) {
          const a = nodeMap.get(edge.source);
          const b = nodeMap.get(edge.target);
          if (!a || !b) continue;
          const highlight = a.id === currentSel || b.id === currentSel;
          ctx.strokeStyle = highlight ? accent : 'rgba(160, 160, 190, 0.25)';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }

        const labelColor =
          getComputedStyle(document.documentElement)
            .getPropertyValue('--text-primary')
            .trim() || '#ececf3';

        for (const node of nodes) {
          const isSelected = node.id === currentSel;
          const radius = 9 + Math.min(node.degree * 2.5, 10);

          ctx.beginPath();
          ctx.arc(node.x, node.y, radius + (isSelected ? 5 : 0), 0, Math.PI * 2);
          ctx.fillStyle = isSelected ? accent : 'rgba(139, 92, 246, 0.24)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
          ctx.fillStyle = isSelected ? '#ffffff' : accent;
          ctx.fill();

          ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillStyle = labelColor;
          ctx.textAlign = 'center';
          ctx.fillText(`${node.icon} ${node.title}`, node.x, node.y + radius + 16);
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [vault.settings.accentColor]);

  const setZoom = (next: number) => {
    const clamped = Math.min(2.4, Math.max(0.45, next));
    zoomRef.current = clamped;
    setZoomUi(clamped);
  };

  const selectAtScreenPos = (clientX: number, clientY: number) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const worldX =
      (clientX - rect.left - rect.width / 2 - panRef.current.x) / zoomRef.current;
    const worldY =
      (clientY - rect.top - rect.height / 2 - panRef.current.y) / zoomRef.current;

    for (const node of nodesRef.current) {
      if (Math.hypot(worldX - node.x, worldY - node.y) <= 28) {
        setSelectedNodeId(node.id);
        break;
      }
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      gestureRef.current = {
        mode: 'pinch',
        moved: true,
        startX: 0,
        startY: 0,
        panStartX: panRef.current.x,
        panStartY: panRef.current.y,
        pinchStartDist: dist || 1,
        pinchStartZoom: zoomRef.current,
      };
    } else if (e.touches.length === 1) {
      gestureRef.current = {
        mode: 'pan',
        moved: false,
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        panStartX: panRef.current.x,
        panStartY: panRef.current.y,
        pinchStartDist: 1,
        pinchStartZoom: zoomRef.current,
      };
    }
  };

  const handleTouchMove = (e: TouchEvent<HTMLCanvasElement>) => {
    const g = gestureRef.current;
    if (g.mode === 'pinch' && e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      setZoom(g.pinchStartZoom * (dist / g.pinchStartDist));
    } else if (g.mode === 'pan' && e.touches.length === 1) {
      const dx = e.touches[0].clientX - g.startX;
      const dy = e.touches[0].clientY - g.startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) g.moved = true;
      panRef.current = { x: g.panStartX + dx, y: g.panStartY + dy };
    }
  };

  const handleTouchEnd = (e: TouchEvent<HTMLCanvasElement>) => {
    const g = gestureRef.current;
    if (g.mode === 'pan' && !g.moved && e.changedTouches[0]) {
      selectAtScreenPos(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }
    if (e.touches.length === 0) g.mode = 'none';
  };

  const selectedGraphNode = graph.nodes.find((n) => n.id === selectedNodeId);

  return (
    <div className="graph-screen">
      <div className="graph-topbar">
        <div>
          <h2 className="view-title" style={{ fontSize: 19 }}>
            Grafo de Conhecimento
          </h2>
          <p className="view-subtitle">
            {graph.nodes.length} notas · {graph.edges.length} conexões
          </p>
        </div>
        <div className="segmented">
          <button
            type="button"
            className={filterMode === 'all' ? 'active' : ''}
            onClick={() => setFilterMode('all')}
          >
            Todas
          </button>
          <button
            type="button"
            className={filterMode === 'connected' ? 'active' : ''}
            onClick={() => setFilterMode('connected')}
          >
            Conectadas
          </button>
        </div>
      </div>

      <div className="graph-wrapper">
        <canvas
          ref={canvasRef}
          className="graph-canvas"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={(e) => selectAtScreenPos(e.clientX, e.clientY)}
        />

        <div className="graph-corner-controls">
          <button
            type="button"
            className="icon-btn"
            style={{ minWidth: 34, minHeight: 34 }}
            onClick={() => setZoom(zoomUi - 0.2)}
          >
            <ZoomOut size={16} />
          </button>
          <span style={{ fontSize: 12, fontWeight: 650, minWidth: 38, textAlign: 'center' }}>
            {Math.round(zoomUi * 100)}%
          </span>
          <button
            type="button"
            className="icon-btn"
            style={{ minWidth: 34, minHeight: 34 }}
            onClick={() => setZoom(zoomUi + 0.2)}
          >
            <ZoomIn size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            style={{ minWidth: 34, minHeight: 34 }}
            onClick={() => {
              panRef.current = { x: 0, y: 0 };
              setZoom(1);
              setLayoutSeed((s) => s + 1);
            }}
            title="Centralizar grafo"
          >
            <RefreshCw size={15} />
          </button>
        </div>

        {selectedGraphNode && (
          <div className="graph-preview-card">
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: 15,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {selectedGraphNode.icon} {selectedGraphNode.title}
              </div>
              <div style={{ fontSize: 12, color: '#a5a5bd', marginTop: 2 }}>
                {selectedGraphNode.degree} conexões
                {selectedGraphNode.tags.length > 0
                  ? ` · #${selectedGraphNode.tags.slice(0, 3).join(' #')}`
                  : ''}
              </div>
            </div>
            <button
              type="button"
              className="btn-primary"
              style={{ flexShrink: 0 }}
              onClick={() =>
                dispatch({ type: 'SELECT_PAGE', pageId: selectedGraphNode.id })
              }
            >
              Abrir <ArrowUpRight size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
