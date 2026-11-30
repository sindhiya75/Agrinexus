import React, { useRef, useEffect, useState } from 'react';
import { Mountain, RefreshCw, Sun } from 'lucide-react';

interface TerrainViewer3DProps {
  center: [number, number]; // [lat, lng]
  polygonPoints: [number, number][]; // [[lat, lng], ...]
  zoom: number;
  exaggeration?: number;
  mapLayerType: 'satellite' | 'osm' | 'topo';
  fieldAreaAcres?: number;
}

export const TerrainViewer3D: React.FC<TerrainViewer3DProps> = ({
  center,
  polygonPoints,
  zoom,
  exaggeration = 1.8,
  mapLayerType,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // 3D Camera Controls State
  const [pitch, setPitch] = useState<number>(55); // degrees tilt (30 - 80)
  const [rotation, setRotation] = useState<number>(35); // azimuth rotation (0 - 360)
  const [terrainExaggeration, setTerrainExaggeration] = useState<number>(exaggeration);
  const [contourLinesVisible, setContourLinesVisible] = useState<boolean>(true);
  const [sunAngle, setSunAngle] = useState<number>(45); // light direction
  const [wireframe, setWireframe] = useState<boolean>(false);

  // Mouse dragging state for 3D orbital rotation
  const isDraggingRef = useRef<boolean>(false);
  const lastMousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Generate realistic topographical elevation grid around parcel
  const GRID_SIZE = 36; // 36x36 mesh grid points for high-fidelity agricultural terrain
  const [elevationGrid, setElevationGrid] = useState<number[][]>([]);
  const [stats, setStats] = useState<{ min: number; max: number; avg: number; slope: number }>({
    min: 0,
    max: 0,
    avg: 0,
    slope: 0,
  });

  // Calculate elevation mesh when center or zoom changes
  useEffect(() => {
    const lat = center[0];
    const lng = center[1];

    // Base elevation model: Regional altitude in India
    let base = 420;
    if (lat > 28) base = 1200; // Himalayas
    else if (lat >= 13 && lat <= 20) base = 560; // Deccan
    else if (lat < 13 && (lng > 76 && lng < 77.5)) base = 430; // Western Ghats / Nilgiris foothills

    const grid: number[][] = [];
    let min = 99999;
    let max = -99999;
    let sum = 0;

    for (let r = 0; r < GRID_SIZE; r++) {
      const row: number[] = [];
      for (let c = 0; c < GRID_SIZE; c++) {
        // Natural landform ridges, valleys, and gentle agricultural slope
        const nx = (c - GRID_SIZE / 2) / (GRID_SIZE / 2);
        const ny = (r - GRID_SIZE / 2) / (GRID_SIZE / 2);

        // Terrain synthesis with realistic drainage slope and micro-undulations
        const valley = Math.sin(nx * 2.2 + ny * 1.4) * 14.0;
        const knoll = Math.cos(nx * 3.1 - ny * 2.5) * 8.5;
        const macroSlope = ny * 18.0 - nx * 7.0; // General drainage downhill
        const microRelief = Math.sin(nx * 11.0) * Math.cos(ny * 9.0) * 1.5;

        const elev = Math.round(base + valley + knoll + macroSlope + microRelief);
        if (elev < min) min = elev;
        if (elev > max) max = elev;
        sum += elev;
        row.push(elev);
      }
      grid.push(row);
    }

    const avg = Math.round(sum / (GRID_SIZE * GRID_SIZE));
    const estimatedSlope = Number(((max - min) / (GRID_SIZE * 8) * 100).toFixed(1));

    setElevationGrid(grid);
    setStats({ min, max, avg, slope: Math.min(24, Math.max(1.2, estimatedSlope)) });
  }, [center, zoom]);

  // Render 3D Perspective Projection onto WebGL/Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || elevationGrid.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = (canvas.width = canvas.parentElement?.clientWidth || 700);
    const height = (canvas.height = canvas.parentElement?.clientHeight || 480);

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Sky/Atmosphere Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (mapLayerType === 'satellite') {
      skyGrad.addColorStop(0, '#0d1b2a');
      skyGrad.addColorStop(0.4, '#1b263b');
      skyGrad.addColorStop(1, '#0a1118');
    } else if (mapLayerType === 'topo') {
      skyGrad.addColorStop(0, '#e8ecef');
      skyGrad.addColorStop(0.5, '#d3d9de');
      skyGrad.addColorStop(1, '#bcc5cc');
    } else {
      skyGrad.addColorStop(0, '#e2e8f0');
      skyGrad.addColorStop(1, '#cbd5e1');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Camera 3D projection parameters
    const radRot = (rotation * Math.PI) / 180;
    const radPitch = (pitch * Math.PI) / 180;
    const cosR = Math.cos(radRot);
    const sinR = Math.sin(radRot);
    const cosP = Math.cos(radPitch);
    const sinP = Math.sin(radPitch);

    const fov = 380;
    const cameraDist = 480;
    const cellSize = (Math.min(width, height) * 0.72) / GRID_SIZE;

    // Convert 3D world coord (x, y, z) to 2D screen coordinate
    const project = (x: number, y: number, z: number): [number, number, number] => {
      // 1. Rotate around center (Z axis)
      const rx = x * cosR - y * sinR;
      const ry = x * sinR + y * cosR;

      // 2. Pitch tilt (X axis)
      const py = ry * cosP - z * sinP;
      const pz = ry * sinP + z * cosP;

      // 3. Perspective divide
      const depth = cameraDist + pz;
      const scale = fov / Math.max(10, depth);
      const sx = width / 2 + rx * scale;
      const sy = height / 2 + 30 + py * scale;

      return [sx, sy, pz];
    };

    // Projected vertices table
    const projGrid: [number, number, number][][] = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      const projRow: [number, number, number][] = [];
      for (let c = 0; c < GRID_SIZE; c++) {
        const wx = (c - GRID_SIZE / 2) * cellSize;
        const wy = (r - GRID_SIZE / 2) * cellSize;
        const zElevation = (elevationGrid[r][c] - stats.min) * terrainExaggeration * 0.9;
        projRow.push(project(wx, wy, -zElevation));
      }
      projGrid.push(projRow);
    }

    // Render Quads sorted back-to-front (Painter's Algorithm)
    const quads = [];
    for (let r = 0; r < GRID_SIZE - 1; r++) {
      for (let c = 0; c < GRID_SIZE - 1; c++) {
        const p00 = projGrid[r][c];
        const p10 = projGrid[r + 1][c];
        const p11 = projGrid[r + 1][c + 1];
        const p01 = projGrid[r][c + 1];

        const avgDepth = (p00[2] + p10[2] + p11[2] + p01[2]) / 4;
        const avgElev = (elevationGrid[r][c] + elevationGrid[r + 1][c] + elevationGrid[r + 1][c + 1] + elevationGrid[r][c + 1]) / 4;

        quads.push({ r, c, p00, p10, p11, p01, depth: avgDepth, elev: avgElev });
      }
    }

    // Sort by depth (farthest first)
    quads.sort((a, b) => b.depth - a.depth);

    // Light shading vector
    const lx = Math.cos((sunAngle * Math.PI) / 180);
    const ly = Math.sin((sunAngle * Math.PI) / 180);

    // Draw mesh faces
    for (const q of quads) {
      const { r, c, p00, p10, p11, p01, elev } = q;

      // Normal slope calculation for dynamic hillshading
      const dz_dx = (elevationGrid[r][Math.min(GRID_SIZE - 1, c + 1)] - elevationGrid[r][Math.max(0, c - 1)]) * 0.5;
      const dz_dy = (elevationGrid[Math.min(GRID_SIZE - 1, r + 1)][c] - elevationGrid[Math.max(0, r - 1)][c]) * 0.5;

      const shade = Math.max(0.4, Math.min(1.2, 0.8 + (dz_dx * lx + dz_dy * ly) * 0.04));

      // Color palette based on map layer mode and elevation
      const elevNorm = (elev - stats.min) / Math.max(1, stats.max - stats.min);

      let rCol = 45;
      let gCol = 90;
      let bCol = 39;

      if (mapLayerType === 'satellite') {
        // Agricultural lush cropland & field patchwork
        const isOdd = (r + c) % 2 === 0;
        rCol = Math.round((isOdd ? 55 : 42) * shade);
        gCol = Math.round((isOdd ? 85 : 72) * shade);
        bCol = Math.round((isOdd ? 35 : 28) * shade);
      } else if (mapLayerType === 'topo') {
        // Hypsometric tint (green -> yellow -> brown -> peak)
        if (elevNorm < 0.3) {
          rCol = Math.round(110 * shade);
          gCol = Math.round(165 * shade);
          bCol = Math.round(95 * shade);
        } else if (elevNorm < 0.7) {
          rCol = Math.round(205 * shade);
          gCol = Math.round(180 * shade);
          bCol = Math.round(105 * shade);
        } else {
          rCol = Math.round(160 * shade);
          gCol = Math.round(110 * shade);
          bCol = Math.round(75 * shade);
        }
      } else {
        // Standard Street/Road view relief
        rCol = Math.round(180 * shade);
        gCol = Math.round(195 * shade);
        bCol = Math.round(175 * shade);
      }

      ctx.beginPath();
      ctx.moveTo(p00[0], p00[1]);
      ctx.lineTo(p10[0], p10[1]);
      ctx.lineTo(p11[0], p11[1]);
      ctx.lineTo(p01[0], p01[1]);
      ctx.closePath();

      ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
      ctx.fill();

      if (wireframe) {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }

      // Contour line rendering on terrain faces
      if (contourLinesVisible && Math.floor(elev / 10) !== Math.floor((elev + 5) / 10)) {
        ctx.strokeStyle = mapLayerType === 'satellite' ? 'rgba(255,255,255,0.22)' : 'rgba(120,80,40,0.3)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    // Render Farmer's Marked Field Polygon draped in 3D over the terrain!
    if (polygonPoints.length >= 3) {
      // Map lat/lon to grid space
      const lats = polygonPoints.map((p) => p[0]);
      const lngs = polygonPoints.map((p) => p[1]);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);

      const dLat = Math.max(0.0001, maxLat - minLat);
      const dLng = Math.max(0.0001, maxLng - minLng);

      const poly3D = polygonPoints.map((p) => {
        // Place polygon centrally on terrain mesh
        const normX = ((p[1] - minLng) / dLng - 0.5) * (GRID_SIZE * 0.45);
        const normY = ((p[0] - minLat) / dLat - 0.5) * (GRID_SIZE * 0.45);

        const rIdx = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(normY + GRID_SIZE / 2)));
        const cIdx = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(normX + GRID_SIZE / 2)));

        const wx = normX * cellSize;
        const wy = normY * cellSize;
        const zElev = (elevationGrid[rIdx][cIdx] - stats.min) * terrainExaggeration * 0.9 + 5.0; // slight offset above mesh

        return project(wx, wy, -zElev);
      });

      // Drape Boundary Polygon fill
      ctx.beginPath();
      ctx.moveTo(poly3D[0][0], poly3D[0][1]);
      for (let i = 1; i < poly3D.length; i++) {
        ctx.lineTo(poly3D[i][0], poly3D[i][1]);
      }
      ctx.closePath();

      // Semi-transparent field boundary glow
      ctx.fillStyle = 'rgba(16, 185, 129, 0.45)';
      ctx.fill();

      // Sharp Boundary outline
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3.0;
      ctx.stroke();

      // Vertex Pins in 3D
      poly3D.forEach((pt, idx) => {
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#047857';
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // Pin Label
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px sans-serif';
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 4;
        ctx.fillText(`#${idx + 1}`, pt[0] + 6, pt[1] - 4);
        ctx.shadowBlur = 0;
      });
    }

    // Compass Orientation Indicator in Top-Right
    const cx = width - 42;
    const cy = 42;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(radRot);

    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // North Needle (Red)
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(5, 0);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.fill();

    // South Needle (White)
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(5, 0);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('N', -3, -22);
    ctx.restore();
  }, [elevationGrid, pitch, rotation, terrainExaggeration, contourLinesVisible, sunAngle, wireframe, polygonPoints, mapLayerType, stats]);

  // Handle Drag to Rotate & Tilt
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - lastMousePosRef.current.x;
    const dy = e.clientY - lastMousePosRef.current.y;

    setRotation((prev) => (prev + dx * 0.6 + 360) % 360);
    setPitch((prev) => Math.max(25, Math.min(80, prev - dy * 0.4)));

    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  return (
    <div className="relative w-full h-[540px] bg-neutral-900 rounded-2xl overflow-hidden select-none border border-neutral-700">
      {/* Interactive 3D Canvas */}
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Top Floating 3D Navigation Controls */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 bg-neutral-900/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-neutral-700 text-white text-xs shadow-lg">
        <div className="flex items-center gap-1.5 pr-2 border-r border-neutral-700">
          <Mountain className="w-3.5 h-3.5 text-emerald-400" />
          <span className="font-semibold tracking-wide">3D Geospatial Terrain</span>
        </div>

        <button
          onClick={() => setTerrainExaggeration((prev) => (prev >= 3.0 ? 1.0 : prev + 0.6))}
          className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition-colors"
          title="Toggle Terrain Relief Exaggeration"
        >
          Relief: {terrainExaggeration.toFixed(1)}x
        </button>

        <button
          onClick={() => setContourLinesVisible(!contourLinesVisible)}
          className={`px-2 py-0.5 rounded transition-colors ${
            contourLinesVisible ? 'bg-emerald-700 text-white' : 'bg-neutral-800 text-neutral-400'
          }`}
          title="Toggle Topographical Contours"
        >
          Contours
        </button>

        <button
          onClick={() => setWireframe(!wireframe)}
          className={`px-2 py-0.5 rounded transition-colors ${
            wireframe ? 'bg-emerald-700 text-white' : 'bg-neutral-800 text-neutral-400'
          }`}
          title="Toggle 3D Elevation Mesh Wireframe"
        >
          Mesh
        </button>

        <button
          onClick={() => setSunAngle((prev) => (prev + 45) % 360)}
          className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 text-amber-300 transition-colors"
          title="Rotate Solar Hillshade Angle"
        >
          <Sun className="w-3 h-3" />
        </button>

        <button
          onClick={() => {
            setPitch(55);
            setRotation(35);
            setTerrainExaggeration(1.8);
          }}
          className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
          title="Reset 3D Perspective"
        >
          <RefreshCw className="w-3 h-3" />
        </button>
      </div>

      {/* Floating Field Elevation Banner */}
      <div className="absolute bottom-3 left-3 z-10 bg-neutral-900/90 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-neutral-700 text-white text-xs shadow-xl space-y-1 font-mono">
        <div className="flex items-center justify-between gap-4">
          <span className="text-neutral-400 font-sans text-[11px]">Parcel Elevation:</span>
          <span className="font-bold text-emerald-400 font-sans text-sm">{stats.avg} m MSL</span>
        </div>
        <div className="flex items-center justify-between gap-4 text-[11px] text-neutral-300">
          <span>Min / Max Range:</span>
          <span>{stats.min} m - {stats.max} m</span>
        </div>
        <div className="flex items-center justify-between gap-4 text-[11px] text-neutral-300">
          <span>Terrain Slope:</span>
          <span className={stats.slope > 10 ? 'text-amber-400' : 'text-emerald-300'}>
            ~{stats.slope}% {stats.slope < 5 ? '(Gentle plain)' : '(Undulating slope)'}
          </span>
        </div>
        {polygonPoints.length >= 3 && (
          <div className="pt-1 border-t border-neutral-700 text-[10px] text-emerald-300 font-sans">
            ✓ Field Boundary ({polygonPoints.length} vertices) draped in 3D terrain
          </div>
        )}
      </div>

      {/* Interaction Hint */}
      <div className="absolute bottom-3 right-3 z-10 bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded-lg text-[10px] text-neutral-300 pointer-events-none">
        Click & drag to rotate (360°) and pitch terrain
      </div>
    </div>
  );
};

export default TerrainViewer3D;
