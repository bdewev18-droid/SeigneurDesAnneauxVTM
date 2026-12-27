import React, { useMemo, useRef, useState } from 'react';
import {
  Network,
  Plus,
  FolderPlus,
  Link2,
  Trash2,
  ZoomIn,
  ZoomOut,
  LayoutGrid,
  Users,
  Skull,
  MapPin,
  Sparkles,
  User,
  X,
  Pencil,
  Check,
} from 'lucide-react';
import {
  GameSession,
  RelationEdge,
  RelationGraphState,
  RelationGroup,
  RelationNode,
  RelationNodeRole,
} from '../types/game';
import { Language } from '../lib/i18n';

interface RelationChartViewProps {
  session: GameSession;
  onUpdateSession: (updater: (prev: GameSession) => GameSession) => void;
  lang: Language;
}

const ROLE_STYLES: Record<
  RelationNodeRole,
  { labelFr: string; labelEn: string; border: string; bg: string; badge: string; text: string }
> = {
  ally: {
    labelFr: 'Allié',
    labelEn: 'Ally',
    border: 'border-emerald-500/60',
    bg: 'bg-emerald-950/75',
    badge: 'bg-emerald-500/20 text-emerald-300',
    text: 'text-emerald-100',
  },
  enemy: {
    labelFr: 'Ennemi',
    labelEn: 'Enemy',
    border: 'border-red-500/60',
    bg: 'bg-red-950/75',
    badge: 'bg-red-500/20 text-red-300',
    text: 'text-red-100',
  },
  neutral: {
    labelFr: 'PNJ / Neutre',
    labelEn: 'NPC / Neutral',
    border: 'border-amber-500/55',
    bg: 'bg-stone-900/90',
    badge: 'bg-amber-500/20 text-amber-300',
    text: 'text-amber-100',
  },
  location: {
    labelFr: 'Lieu',
    labelEn: 'Location',
    border: 'border-sky-500/60',
    bg: 'bg-sky-950/75',
    badge: 'bg-sky-500/20 text-sky-300',
    text: 'text-sky-100',
  },
  clue: {
    labelFr: 'Indice / Objet',
    labelEn: 'Clue / Item',
    border: 'border-purple-500/60',
    bg: 'bg-purple-950/75',
    badge: 'bg-purple-500/20 text-purple-300',
    text: 'text-purple-100',
  },
};

const GROUP_COLORS = ['#d97706', '#10b981', '#ef4444', '#8b5cf6', '#38bdf8', '#ec4899'];

const CARD_W = 168;
const CARD_H = 74;

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function RoleIcon({ role, className = 'w-3.5 h-3.5' }: { role: RelationNodeRole; className?: string }) {
  switch (role) {
    case 'ally':
      return <Users className={className} />;
    case 'enemy':
      return <Skull className={className} />;
    case 'location':
      return <MapPin className={className} />;
    case 'clue':
      return <Sparkles className={className} />;
    default:
      return <User className={className} />;
  }
}

export const RelationChartView: React.FC<RelationChartViewProps> = ({
  session,
  onUpdateSession,
  lang,
}) => {
  const currentChapter = session.chapter ?? 1;
  const graph: RelationGraphState = session.relationGraph ?? { groups: [], nodes: [], edges: [] };

  const [scopeFilter, setScopeFilter] = useState<'all' | 'chapter'>('all');
  const [groupFilterId, setGroupFilterId] = useState<string | 'all'>('all');
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 36, y: 56 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [linkingFromId, setLinkingFromId] = useState<string | null>(null);

  // Add / Edit Node modal state
  const [nodeModal, setNodeModal] = useState<{
    mode: 'create' | 'edit';
    id?: string;
    name: string;
    subtitle: string;
    role: RelationNodeRole;
    groupId: string;
    scope: 'adventure' | 'chapter';
  } | null>(null);

  // Add Group modal state
  const [groupModal, setGroupModal] = useState<{
    name: string;
    color: string;
  } | null>(null);

  // Edge label modal when connecting two nodes
  const [pendingLink, setPendingLink] = useState<{ fromId: string; toId: string; label: string } | null>(null);

  const dragRef = useRef<
    | { kind: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
    | { kind: 'node'; nodeId: string; startX: number; startY: number; origX: number; origY: number; moved: boolean }
    | null
  >(null);

  const updateGraph = (updater: (prev: RelationGraphState) => RelationGraphState) => {
    onUpdateSession((s) => ({
      ...s,
      relationGraph: updater(s.relationGraph ?? { groups: [], nodes: [], edges: [] }),
    }));
  };

  const visibleNodes = useMemo(() => {
    return graph.nodes.filter((n) => {
      if (scopeFilter === 'chapter' && n.scope === 'chapter' && n.chapter !== currentChapter) {
        return false;
      }
      if (groupFilterId !== 'all' && n.groupId !== groupFilterId) {
        return false;
      }
      return true;
    });
  }, [graph.nodes, scopeFilter, groupFilterId, currentChapter]);

  const visibleNodeIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  const visibleEdges = useMemo(() => {
    return graph.edges.filter((e) => visibleNodeIds.has(e.fromId) && visibleNodeIds.has(e.toId));
  }, [graph.edges, visibleNodeIds]);

  // Compute dynamic bounding boxes around each group's visible members
  const groupBoxes = useMemo(() => {
    const boxes: Array<{
      group: RelationGroup;
      x: number;
      y: number;
      w: number;
      h: number;
    }> = [];
    for (const g of graph.groups) {
      const members = visibleNodes.filter((n) => n.groupId === g.id);
      if (members.length === 0) continue;
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const m of members) {
        if (m.x < minX) minX = m.x;
        if (m.y < minY) minY = m.y;
        if (m.x + CARD_W > maxX) maxX = m.x + CARD_W;
        if (m.y + CARD_H > maxY) maxY = m.y + CARD_H;
      }
      boxes.push({
        group: g,
        x: minX - 22,
        y: minY - 38,
        w: maxX - minX + 44,
        h: maxY - minY + 60,
      });
    }
    return boxes;
  }, [graph.groups, visibleNodes]);

  const selectedNode = graph.nodes.find((n) => n.id === selectedNodeId) ?? null;

  const openCreateNode = () => {
    setNodeModal({
      mode: 'create',
      name: '',
      subtitle: '',
      role: 'neutral',
      groupId: groupFilterId !== 'all' ? groupFilterId : '',
      scope: scopeFilter === 'chapter' ? 'chapter' : 'adventure',
    });
  };

  const openEditNode = (node: RelationNode) => {
    setNodeModal({
      mode: 'edit',
      id: node.id,
      name: node.name,
      subtitle: node.subtitle ?? '',
      role: node.role,
      groupId: node.groupId ?? '',
      scope: node.scope,
    });
  };

  const saveNodeModal = () => {
    if (!nodeModal || !nodeModal.name.trim()) return;
    if (nodeModal.mode === 'create') {
      const idx = graph.nodes.length;
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const newNode: RelationNode = {
        id: uid('node'),
        name: nodeModal.name.trim(),
        subtitle: nodeModal.subtitle.trim() || undefined,
        role: nodeModal.role,
        groupId: nodeModal.groupId || undefined,
        scope: nodeModal.scope,
        chapter: nodeModal.scope === 'chapter' ? currentChapter : 0,
        x: 60 + col * 220,
        y: 80 + row * 125,
      };
      updateGraph((g) => ({ ...g, nodes: [...g.nodes, newNode] }));
      setSelectedNodeId(newNode.id);
    } else if (nodeModal.id) {
      updateGraph((g) => ({
        ...g,
        nodes: g.nodes.map((n) =>
          n.id === nodeModal.id
            ? {
                ...n,
                name: nodeModal.name.trim(),
                subtitle: nodeModal.subtitle.trim() || undefined,
                role: nodeModal.role,
                groupId: nodeModal.groupId || undefined,
                scope: nodeModal.scope,
                chapter: nodeModal.scope === 'chapter' ? n.chapter || currentChapter : 0,
              }
            : n
        ),
      }));
    }
    setNodeModal(null);
  };

  const saveGroupModal = () => {
    if (!groupModal || !groupModal.name.trim()) return;
    const ng: RelationGroup = {
      id: uid('grp'),
      name: groupModal.name.trim(),
      color: groupModal.color,
      scope: scopeFilter === 'chapter' ? 'chapter' : 'adventure',
      chapter: scopeFilter === 'chapter' ? currentChapter : 0,
    };
    updateGraph((g) => ({ ...g, groups: [...g.groups, ng] }));
    setGroupModal(null);
  };

  const deleteNode = (nodeId: string) => {
    updateGraph((g) => ({
      ...g,
      nodes: g.nodes.filter((n) => n.id !== nodeId),
      edges: g.edges.filter((e) => e.fromId !== nodeId && e.toId !== nodeId),
    }));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
    if (linkingFromId === nodeId) setLinkingFromId(null);
  };

  const deleteEdge = (edgeId: string) => {
    updateGraph((g) => ({ ...g, edges: g.edges.filter((e) => e.id !== edgeId) }));
    if (selectedEdgeId === edgeId) setSelectedEdgeId(null);
  };

  const confirmPendingLink = () => {
    if (!pendingLink) return;
    const newEdge: RelationEdge = {
      id: uid('edge'),
      fromId: pendingLink.fromId,
      toId: pendingLink.toId,
      label: pendingLink.label.trim() || undefined,
    };
    updateGraph((g) => ({ ...g, edges: [...g.edges, newEdge] }));
    setPendingLink(null);
    setLinkingFromId(null);
  };

  /** Automatically arranges groups side-by-side as clean parallel org-charts */
  const autoArrangeByGroups = () => {
    const groupOrder: Array<string | undefined> = [...graph.groups.map((g) => g.id), undefined];
    const updatedPositions = new Map<string, { x: number; y: number }>();
    let curX = 60;

    for (const gid of groupOrder) {
      const members = visibleNodes.filter((n) => (n.groupId || undefined) === gid);
      if (members.length === 0) continue;
      const cols = members.length > 4 ? 2 : 1;
      members.forEach((m, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        updatedPositions.set(m.id, {
          x: curX + c * (CARD_W + 36),
          y: 90 + r * (CARD_H + 54),
        });
      });
      curX += cols * (CARD_W + 36) + 75;
    }

    updateGraph((g) => ({
      ...g,
      nodes: g.nodes.map((n) => {
        const pos = updatedPositions.get(n.id);
        return pos ? { ...n, x: pos.x, y: pos.y } : n;
      }),
    }));
    setPan({ x: 24, y: 40 });
    setZoom(typeof window !== 'undefined' && window.innerWidth < 640 ? 0.68 : 0.88);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setLinkingFromId(null);
    dragRef.current = {
      kind: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleNodePointerDown = (e: React.PointerEvent<HTMLDivElement>, node: RelationNode) => {
    e.stopPropagation();
    if (linkingFromId) {
      if (linkingFromId !== node.id) {
        setPendingLink({ fromId: linkingFromId, toId: node.id, label: '' });
      } else {
        setLinkingFromId(null);
      }
      return;
    }
    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    dragRef.current = {
      kind: 'node',
      nodeId: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.kind === 'pan') {
      setPan({
        x: d.origPanX + (e.clientX - d.startX),
        y: d.origPanY + (e.clientY - d.startY),
      });
    } else if (d.kind === 'node') {
      const dx = (e.clientX - d.startX) / zoom;
      const dy = (e.clientY - d.startY) / zoom;
      if (Math.hypot(dx, dy) > 4) d.moved = true;
      const nx = Math.round(d.origX + dx);
      const ny = Math.round(d.origY + dy);
      updateGraph((g) => ({
        ...g,
        nodes: g.nodes.map((n) => (n.id === d.nodeId ? { ...n, x: nx, y: ny } : n)),
      }));
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b100d] flex flex-col">
      {/* Top Toolbar */}
      <div className="z-20 px-2.5 sm:px-4 py-2 border-b border-amber-500/20 bg-stone-950/95 flex flex-wrap items-center justify-between gap-1.5 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Scope toggle */}
          <div className="flex items-center bg-stone-900 border border-stone-700/80 rounded-xl p-0.5 text-[11px] font-semibold">
            <button
              onClick={() => setScopeFilter('all')}
              className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                scopeFilter === 'all' ? 'bg-amber-600/35 text-amber-100' : 'text-stone-400'
              }`}
            >
              {lang === 'en' ? 'Story' : 'Histoire'}
            </button>
            <button
              onClick={() => setScopeFilter('chapter')}
              className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                scopeFilter === 'chapter' ? 'bg-amber-600/35 text-amber-100' : 'text-stone-400'
              }`}
            >
              Ch. {currentChapter}
            </button>
          </div>

          <button
            onClick={openCreateNode}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs shadow transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'Character' : 'Personnage'}</span>
          </button>

          <button
            onClick={() => setGroupModal({ name: '', color: GROUP_COLORS[graph.groups.length % GROUP_COLORS.length] })}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-amber-500/35 text-amber-100 text-xs font-semibold transition cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">{lang === 'en' ? 'Group' : 'Groupe'}</span>
          </button>

          <button
            onClick={autoArrangeByGroups}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 text-xs font-semibold transition cursor-pointer"
            title="Organiser automatiquement les groupes en organigrammes parallèles"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden md:inline">Auto-ranger</span>
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1 bg-stone-900 border border-stone-800 rounded-xl p-0.5">
          <button
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.12).toFixed(2))))}
            className="p-1.5 rounded-lg text-stone-300 hover:bg-stone-800 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono text-stone-300 w-9 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.12).toFixed(2))))}
            className="p-1.5 rounded-lg text-stone-300 hover:bg-stone-800 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Group Filter Pills (view all parallel org-charts or focus 1 group) */}
      {graph.groups.length > 0 && (
        <div className="z-20 px-3 py-1.5 border-b border-stone-800/80 bg-stone-950/80 flex items-center gap-1.5 overflow-x-auto shrink-0">
          <button
            onClick={() => setGroupFilterId('all')}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer whitespace-nowrap ${
              groupFilterId === 'all'
                ? 'bg-amber-600/30 border-amber-400/60 text-amber-100'
                : 'bg-stone-900 border-stone-800 text-stone-400'
            }`}
          >
            Tous les groupes ({graph.groups.length})
          </button>
          {graph.groups.map((g) => (
            <button
              key={g.id}
              onClick={() => setGroupFilterId(g.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer whitespace-nowrap ${
                groupFilterId === g.id
                  ? 'bg-stone-800 border-amber-400/70 text-stone-100'
                  : 'bg-stone-900/80 border-stone-800 text-stone-300'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
              <span>{g.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Linking Mode Banner */}
      {linkingFromId && (
        <div className="z-30 px-3 py-1.5 bg-amber-600/25 border-b border-amber-400/50 text-xs text-amber-100 flex items-center justify-between gap-2 shrink-0">
          <span className="flex items-center gap-1.5 font-semibold">
            <Link2 className="w-3.5 h-3.5 text-amber-300" />
            Touchez un 2e personnage pour créer le lien...
          </span>
          <button
            onClick={() => setLinkingFromId(null)}
            className="px-2 py-0.5 rounded bg-black/40 text-amber-200 hover:bg-black/60 cursor-pointer"
          >
            Annuler
          </button>
        </div>
      )}

      {/* Interactive Infinite Organigramme Canvas */}
      <div
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative flex-1 overflow-hidden touch-none cursor-grab active:cursor-grabbing"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(217, 179, 98, 0.11) 1px, transparent 0)',
          backgroundSize: `${28 * zoom}px ${28 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        {visibleNodes.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
            <div className="max-w-sm text-center space-y-3 pointer-events-auto">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center mx-auto">
                <Network className="w-6 h-6 text-amber-300" />
              </div>
              <h3 className="font-display text-base font-bold text-amber-200">
                Organigramme des personnages
              </h3>
              <p className="text-xs text-stone-400 font-lore leading-relaxed">
                Créez des personnages, alliés, ennemis, lieux ou indices, regroupez-les par faction ou
                chapitre, et reliez-les par des flèches pour suivre toutes les intrigues en parallèle.
              </p>
              <button
                onClick={openCreateNode}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs shadow-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Ajouter un premier personnage
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute inset-0 pointer-events-none"
          >
            {/* Dynamic Colored Group Containers */}
            {groupBoxes.map(({ group, x, y, w, h }) => (
              <div
                key={group.id}
                style={{
                  left: x,
                  top: y,
                  width: w,
                  height: h,
                  borderColor: `${group.color}88`,
                  backgroundColor: `${group.color}14`,
                }}
                className="absolute rounded-2xl border-2 border-dashed pointer-events-none"
              >
                <div
                  style={{ backgroundColor: group.color }}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-br-xl rounded-tl-xl text-[11px] font-bold text-stone-950 shadow"
                >
                  <span>{group.name}</span>
                </div>
              </div>
            ))}

            {/* SVG Edges Layer */}
            <svg className="absolute overflow-visible pointer-events-none" width="1" height="1">
              <defs>
                <marker
                  id="rel-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#f5b942" />
                </marker>
              </defs>
              {visibleEdges.map((edge) => {
                const a = graph.nodes.find((n) => n.id === edge.fromId);
                const b = graph.nodes.find((n) => n.id === edge.toId);
                if (!a || !b) return null;
                const x1 = a.x + CARD_W / 2;
                const y1 = a.y + CARD_H / 2;
                const x2 = b.x + CARD_W / 2;
                const y2 = b.y + CARD_H / 2;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                const isSel = selectedEdgeId === edge.id;
                return (
                  <g
                    key={edge.id}
                    className="pointer-events-auto cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId(edge.id);
                      setSelectedNodeId(null);
                    }}
                  >
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="transparent"
                      strokeWidth={18}
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isSel ? '#38bdf8' : '#f5b942'}
                      strokeWidth={isSel ? 3.5 : 2.2}
                      strokeOpacity={0.85}
                      markerEnd="url(#rel-arrow)"
                    />
                    {edge.label && (
                      <g transform={`translate(${mx}, ${my})`}>
                        <rect
                          x={-Math.max(36, edge.label.length * 4 + 12)}
                          y={-11}
                          width={Math.max(72, edge.label.length * 8 + 24)}
                          height={22}
                          rx={11}
                          fill="#141815"
                          stroke={isSel ? '#38bdf8' : '#d97706'}
                          strokeWidth={1.2}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#fde68a"
                          fontSize="11"
                          fontWeight="600"
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Draggable Character / Element Cards */}
            {visibleNodes.map((node) => {
              const st = ROLE_STYLES[node.role];
              const isSel = selectedNodeId === node.id;
              const isLinkSrc = linkingFromId === node.id;
              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                  style={{ left: node.x, top: node.y, width: CARD_W, minHeight: CARD_H }}
                  className={`absolute pointer-events-auto rounded-xl border-2 px-2.5 py-2 shadow-xl select-none cursor-move transition-shadow ${
                    st.bg
                  } ${
                    isLinkSrc
                      ? 'border-amber-300 ring-2 ring-amber-400/70'
                      : isSel
                      ? 'border-amber-400 ring-2 ring-amber-400/50 shadow-[0_0_20px_rgba(245,158,11,0.35)]'
                      : st.border
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold ${st.badge}`}>
                      <RoleIcon role={node.role} className="w-3 h-3" />
                      {lang === 'en' ? st.labelEn : st.labelFr}
                    </span>
                    {node.scope === 'chapter' && (
                      <span className="text-[9px] font-bold text-stone-400 bg-black/40 px-1.5 py-0.5 rounded">
                        Ch.{node.chapter}
                      </span>
                    )}
                  </div>
                  <div className={`font-display text-xs font-bold leading-tight truncate ${st.text}`}>
                    {node.name}
                  </div>
                  {node.subtitle && (
                    <div className="text-[10px] text-stone-300/85 truncate mt-0.5">
                      {node.subtitle}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Selection Action Bar (Node or Edge) */}
        {selectedNode && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 parchment-panel gold-border-glow rounded-2xl px-3 py-2 flex items-center gap-2 shadow-2xl max-w-[94%]">
            <span className="font-display text-xs font-bold text-amber-200 truncate max-w-[120px]">
              {selectedNode.name}
            </span>
            <button
              onClick={() => setLinkingFromId(selectedNode.id)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-100 text-xs font-semibold cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Relier</span>
            </button>
            <button
              onClick={() => openEditNode(selectedNode)}
              className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
              title="Modifier"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => deleteNode(selectedNode.id)}
              className="p-1.5 rounded-lg bg-red-950/60 hover:bg-red-800/70 text-red-200 cursor-pointer"
              title="Supprimer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setSelectedNodeId(null)}
              className="p-1.5 rounded-lg bg-stone-800 text-stone-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {selectedEdgeId && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 parchment-panel rounded-2xl px-3.5 py-2 flex items-center gap-2.5 shadow-2xl">
            <span className="text-xs text-stone-200 font-semibold">Lien sélectionné</span>
            <button
              onClick={() => deleteEdge(selectedEdgeId)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-950/70 hover:bg-red-800 text-red-200 text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Supprimer le lien
            </button>
            <button
              onClick={() => setSelectedEdgeId(null)}
              className="p-1 rounded-lg bg-stone-800 text-stone-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Modal: Create / Edit Character Node */}
      {nodeModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-panel rounded-2xl max-w-md w-full p-5 space-y-4 border border-amber-500/40 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-amber-200">
                {nodeModal.mode === 'create' ? 'Nouveau personnage / élément' : 'Modifier'}
              </h3>
              <button onClick={() => setNodeModal(null)} className="text-stone-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-stone-400 mb-1 font-semibold">Nom</label>
                <input
                  autoFocus
                  value={nodeModal.name}
                  onChange={(e) => setNodeModal({ ...nodeModal, name: e.target.value })}
                  placeholder="Ex: Halbarad, Espion de Bree, Ruines..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-stone-100 outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-stone-400 mb-1 font-semibold">Rôle / Précision (optionnel)</label>
                <input
                  value={nodeModal.subtitle}
                  onChange={(e) => setNodeModal({ ...nodeModal, subtitle: e.target.value })}
                  placeholder="Ex: Capitaine du Guet, Traître présumé..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-stone-100 outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-stone-400 mb-1 font-semibold">Type</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(ROLE_STYLES) as RelationNodeRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setNodeModal({ ...nodeModal, role: r })}
                      className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                        nodeModal.role === r
                          ? `${ROLE_STYLES[r].bg} ${ROLE_STYLES[r].border} ${ROLE_STYLES[r].text}`
                          : 'bg-stone-900 border-stone-800 text-stone-400'
                      }`}
                    >
                      <RoleIcon role={r} className="w-3 h-3" />
                      <span className="truncate">{ROLE_STYLES[r].labelFr}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-stone-400 mb-1 font-semibold">Groupe / Faction</label>
                  <select
                    value={nodeModal.groupId}
                    onChange={(e) => setNodeModal({ ...nodeModal, groupId: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-stone-900 border border-stone-700 text-stone-100 outline-none"
                  >
                    <option value="">Aucun groupe</option>
                    {graph.groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-stone-400 mb-1 font-semibold">Portée</label>
                  <select
                    value={nodeModal.scope}
                    onChange={(e) =>
                      setNodeModal({ ...nodeModal, scope: e.target.value as 'adventure' | 'chapter' })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-stone-900 border border-stone-700 text-stone-100 outline-none"
                  >
                    <option value="adventure">Toute l&apos;histoire</option>
                    <option value="chapter">Chapitre {currentChapter}</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setNodeModal(null)}
                className="px-3.5 py-2 rounded-xl border border-stone-700 text-stone-300 text-xs cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={saveNodeModal}
                disabled={!nodeModal.name.trim()}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 font-bold text-xs cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create Group */}
      {groupModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-panel rounded-2xl max-w-sm w-full p-5 space-y-4 border border-amber-500/40 shadow-2xl">
            <h3 className="font-display text-base font-bold text-amber-200">
              Nouveau groupe / organigramme
            </h3>
            <div className="space-y-3 text-xs">
              <input
                autoFocus
                value={groupModal.name}
                onChange={(e) => setGroupModal({ ...groupModal, name: e.target.value })}
                placeholder="Ex: Rôdeurs du Nord, Conspiration..."
                className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-stone-100 outline-none focus:border-amber-400"
              />
              <div className="flex items-center gap-2">
                {GROUP_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setGroupModal({ ...groupModal, color: c })}
                    style={{ backgroundColor: c }}
                    className={`w-7 h-7 rounded-full cursor-pointer transition ${
                      groupModal.color === c ? 'ring-2 ring-white scale-110' : 'opacity-70'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setGroupModal(null)}
                className="px-3.5 py-2 rounded-xl border border-stone-700 text-stone-300 text-xs cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={saveGroupModal}
                disabled={!groupModal.name.trim()}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 font-bold text-xs cursor-pointer"
              >
                Créer le groupe
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edge Label */}
      {pendingLink && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-panel rounded-2xl max-w-sm w-full p-5 space-y-4 border border-amber-500/40 shadow-2xl">
            <h3 className="font-display text-base font-bold text-amber-200">
              Relation entre les personnages
            </h3>
            <input
              autoFocus
              value={pendingLink.label}
              onChange={(e) => setPendingLink({ ...pendingLink, label: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && confirmPendingLink()}
              placeholder="Ex: Allié, Trahi par, Recherche, Chef de..."
              className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs text-stone-100 outline-none focus:border-amber-400"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setPendingLink(null);
                  setLinkingFromId(null);
                }}
                className="px-3.5 py-2 rounded-xl border border-stone-700 text-stone-300 text-xs cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={confirmPendingLink}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer"
              >
                Créer le lien
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
