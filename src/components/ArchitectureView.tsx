import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight, Play, ShieldCheck, Zap, Box } from 'lucide-react';
import { FEATURE_REGISTRY } from '../data/seedData';

interface ArchNode {
  id: string;
  label: string;
  layer: string;
  role: string;
  securityNote: string;
  position: [number, number, number];
  color: number;
}

const ARCH_NODES: ArchNode[] = [
  {
    id: 'client',
    label: 'Client SPA (React 19 + Vite)',
    layer: 'Presentation',
    role: 'React workspace hosting Runbook CRUD, Mermaid flowcharts, Customer Templates, and Slide-Over Assistant.',
    securityNote: 'Safe React bindings only; zero raw API secrets stored in client bundles.',
    position: [-4, 2, 0],
    color: 0x3b82f6, // blue
  },
  {
    id: 'firebase',
    label: 'Firebase Auth + Cloud Firestore',
    layer: 'Cross-Device Sync',
    role: 'Real-time synchronization of user Runbooks and Templates across desktop and mobile devices.',
    securityNote: 'Owner-only Firestore rules enforce email verification and server timestamps.',
    position: [-4, -2, 0],
    color: 0xf59e0b, // amber
  },
  {
    id: 'gateway',
    label: 'Express Security Gateway (/api/*)',
    layer: 'API Layer',
    role: 'Validates payloads via Zod, enforces sliding-window rate limits, and guards against SSRF.',
    securityNote: 'All provider API keys live exclusively in server process.env.',
    position: [-1, 0, 0],
    color: 0x10b981, // emerald
  },
  {
    id: 'router',
    label: 'Multi-Provider AI Router',
    layer: 'Orchestration',
    role: 'Routes requests to Gemini free tier (default), OpenRouter, or custom OpenAI endpoints.',
    securityNote: 'Blocks private IPv4/IPv6, localhost, and cloud metadata IPs on custom endpoints.',
    position: [2, 1.5, 0],
    color: 0x8b5cf6, // purple
  },
  {
    id: 'primary',
    label: 'Primary Model (gemini-4-hydrogen)',
    layer: 'Upstream AI',
    role: 'Generates structured runbooks with Google Search grounding and contextual Q&A.',
    securityNote: 'Returns grounded reference URLs filtered against trusted corporate domains.',
    position: [5, 2.5, 0],
    color: 0xec4899, // pink
  },
  {
    id: 'fallback',
    label: 'Rate-Limit Fallback (gemini-3.1-flash-lite)',
    layer: 'Resilience',
    role: 'Triggered automatically after 350ms backoff whenever upstream returns HTTP 429.',
    securityNote: 'Explicitly reports fallback status to UI without masking failures.',
    position: [5, 0, 0],
    color: 0x6366f1, // indigo
  },
  {
    id: 'gate',
    label: 'Trusted URL & Confidence Gate',
    layer: 'Post-Processing',
    role: 'Sanitizes official doc links (https:// allowlist), Mermaid code, and caps confidence scores.',
    securityNote: 'Prevents script injection and blocks overconfident answers.',
    position: [5, -2.5, 0],
    color: 0x14b8a6, // teal
  },
];

const STANDARD_FLOW = ['client', 'gateway', 'router', 'primary', 'gate', 'firebase'];
const FALLBACK_FLOW = ['client', 'gateway', 'router', 'primary', 'fallback', 'gate', 'firebase'];

export const ArchitectureView: React.FC = () => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('gateway');
  const [activeFlow, setActiveFlow] = useState<'none' | 'standard' | 'fallback'>('none');
  const [stepIdx, setStepIdx] = useState<number>(-1);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  // Three.js 3D Interactive Topology Scene
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const width = container.clientWidth || 600;
    const height = 360;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a); // dark slate background

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.set(0, 0, 11);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.replaceChildren(renderer.domElement);

    // Add ambient and directional lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 5, 5);
    scene.add(dirLight);

    // Create meshes for nodes
    const nodeMeshes: Record<string, THREE.Mesh> = {};
    const geometry = new THREE.SphereGeometry(0.45, 32, 32);

    ARCH_NODES.forEach((node) => {
      const material = new THREE.MeshStandardMaterial({
        color: node.color,
        roughness: 0.3,
        metalness: 0.2,
        emissive: node.color,
        emissiveIntensity: node.id === selectedNodeId ? 0.6 : 0.2,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...node.position);
      mesh.userData = { id: node.id };
      scene.add(mesh);
      nodeMeshes[node.id] = mesh;
    });

    // Create connecting lines between nodes
    const lineMaterial = new THREE.LineBasicMaterial({ color: 0x334155, linewidth: 2 });
    const connections = [
      ['client', 'gateway'],
      ['client', 'firebase'],
      ['gateway', 'router'],
      ['router', 'primary'],
      ['router', 'fallback'],
      ['primary', 'gate'],
      ['fallback', 'gate'],
      ['gate', 'firebase'],
    ];

    const lineObjects: THREE.Line[] = [];
    connections.forEach(([fromId, toId]) => {
      const fromNode = ARCH_NODES.find((n) => n.id === fromId);
      const toNode = ARCH_NODES.find((n) => n.id === toId);
      if (fromNode && toNode) {
        const points = [
          new THREE.Vector3(...fromNode.position),
          new THREE.Vector3(...toNode.position),
        ];
        const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
        const line = new THREE.Line(lineGeo, lineMaterial);
        scene.add(line);
        lineObjects.push(line);
      }
    });

    // Animation loop & slow rotation
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Subtle floating rotation of nodes
      Object.entries(nodeMeshes).forEach(([id, mesh], idx) => {
        mesh.rotation.x = elapsedTime * 0.4 + idx;
        mesh.rotation.y = elapsedTime * 0.5;
        // Pulse selected or active nodes
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (id === selectedNodeId) {
          mat.emissiveIntensity = 0.5 + Math.sin(elapsedTime * 4) * 0.3;
        } else {
          mat.emissiveIntensity = 0.2;
        }
      });

      renderer.render(scene, camera);
    };

    animate();

    // Resize handler
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 600;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [selectedNodeId]);

  const runSimulation = (mode: 'standard' | 'fallback') => {
    const seq = mode === 'standard' ? STANDARD_FLOW : FALLBACK_FLOW;
    setActiveFlow(mode);
    setStepIdx(0);
    setSelectedNodeId(seq[0]);

    seq.forEach((nodeId, idx) => {
      if (idx === 0) return;
      setTimeout(() => {
        setStepIdx(idx);
        setSelectedNodeId(nodeId);
      }, idx * 450);
    });
  };

  const currentSeq = activeFlow === 'fallback' ? FALLBACK_FLOW : STANDARD_FLOW;
  const highlightedIds = new Set(stepIdx >= 0 ? currentSeq.slice(0, stepIdx + 1) : []);
  const selectedNode = ARCH_NODES.find((n) => n.id === selectedNodeId) || ARCH_NODES[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Box className="w-6 h-6 text-blue-600" />
            Three.js 3D System Architecture &amp; Request Flow
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Real-time interactive 3D WebGL topology scene rendering component relationships and fallback paths.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runSimulation('standard')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap shrink-0 transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            Simulate 200 OK 3D Trace
          </button>
          <button
            type="button"
            onClick={() => runSimulation('fallback')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 whitespace-nowrap shrink-0 transition-colors"
          >
            <Zap className="w-3.5 h-3.5" />
            Simulate 429 Fallback 3D Trace
          </button>
        </div>
      </div>

      {/* Three.js 3D WebGL Canvas Viewport */}
      <div className="border border-slate-800 rounded-xl bg-slate-950 overflow-hidden shadow-xl relative">
        <div className="absolute top-3 left-4 z-10 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="text-xs font-mono text-slate-300">WebGL 3D Topology Canvas (Active)</span>
        </div>
        <div ref={canvasContainerRef} className="w-full h-[360px] cursor-grab active:cursor-grabbing" />
      </div>

      {/* Interactive Node Grid + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-3">
          {ARCH_NODES.map((node, index) => {
            const isSelected = node.id === selectedNodeId;
            const isActiveInFlow = highlightedIds.has(node.id);
            return (
              <div key={node.id} className="space-y-2">
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`w-full text-left p-4 rounded-lg border transition-all flex items-center justify-between gap-4 ${
                    isSelected
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                      : isActiveInFlow
                      ? 'border-emerald-500 dark:border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-0.5">
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {String(index + 1).padStart(2, '0')} · {node.layer}
                    </span>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {node.label}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-lg p-5 bg-slate-50/60 dark:bg-slate-900/60 space-y-4 lg:sticky lg:top-6">
          <div>
            <p className="text-xs font-mono text-blue-700 dark:text-blue-400">
              Layer: {selectedNode.layer}
            </p>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1">
              {selectedNode.label}
            </h2>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {selectedNode.role}
          </p>
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Enterprise Security Control
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {selectedNode.securityNote}
            </p>
          </div>
          {activeFlow !== 'none' && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-600 dark:text-slate-400">
              Active Trace: {activeFlow === 'fallback' ? '429 Rate-Limit Fallback Path' : 'Standard 200 OK Path'} (Step{' '}
              {Math.min(stepIdx + 1, currentSeq.length)}/{currentSeq.length})
            </div>
          )}
        </div>
      </div>

      {/* Numbered Feature Specification Registry (F-01 to F-15) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Numbered Feature Registry (F-01 – F-15)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Reference these permanent feature IDs when tracking tickets, tests, and future enhancements.
          </p>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Feature</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Scope</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {FEATURE_REGISTRY.map((feat) => (
                <tr key={feat.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                    {feat.id}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {feat.name}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {feat.category}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{feat.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
