import React, { useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, Polygon, Polyline, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { useAuth } from '../context/AuthContext';
import { Farm, Field } from '../types/farm';
import {
  PolygonAreaResponse,
  WaterIntelligenceResponse,
  NominatimLocationResult,
  ElevationProfileResponse,
  GeometryValidationResult,
} from '../types/gis';
import {
  TerrainResponse,
  SoilProfileResponse,
} from '../types/intelligence';
import {
  getFarmsApi,
  getFieldsApi,
  calculatePolygonAreaApi,
  analyzeWaterResourcesApi,
  saveFarmBoundaryApi,
  saveFieldBoundaryApi,
  searchNominatimLocation,
  getElevationProfileApi,
  getTerrainApi,
  getSoilProfileApi,
} from '../services/api';
import {
  Search,
  Plus,
  Trash2,
  Save,
  Compass,
  Droplets,
  CheckCircle2,
  Loader2,
  Globe,
  Layers,
  Mountain,
  Eye,
  Maximize2,
  Minimize2,
  AlertTriangle,
  Move,
  Edit3,
  Undo2,
  Redo2,
  ShieldCheck,
  CheckSquare,
  Crosshair,
} from 'lucide-react';
import TerrainViewer3D from '../components/TerrainViewer3D';
import StreetLevelViewer from '../components/StreetLevelViewer';

// Fix Leaflet default marker icon paths in React bundle
const defaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

// Selected/Active vertex icon (amber)
const activeVertexIcon = L.divIcon({
  className: 'custom-active-vertex',
  html: `<div style="background-color: #f59e0b; width: 14px; height: 14px; border: 2.5px solid #ffffff; border-radius: 50%; box-shadow: 0 0 6px rgba(0,0,0,0.6);"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

// Standard vertex icon (emerald)
const standardVertexIcon = L.divIcon({
  className: 'custom-standard-vertex',
  html: `<div style="background-color: #10b981; width: 12px; height: 12px; border: 2px solid #ffffff; border-radius: 50%; box-shadow: 0 0 4px rgba(0,0,0,0.5);"></div>`,
  iconSize: [12, 12],
  iconAnchor: [6, 6],
});

// Component to handle map clicks for polygon drawing
interface MapEventsHandlerProps {
  isDrawing: boolean;
  onAddPoint: (lat: number, lng: number) => void;
  onHoverCoords?: (lat: number, lng: number) => void;
}

function MapEventsHandler({ isDrawing, onAddPoint, onHoverCoords }: MapEventsHandlerProps) {
  useMapEvents({
    click(e) {
      if (isDrawing) {
        onAddPoint(e.latlng.lat, e.latlng.lng);
      }
    },
    mousemove(e) {
      if (onHoverCoords) {
        onHoverCoords(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

// Component to programmatically re-center map
function MapFlyTo({ center, zoom }: { center: [number, number]; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, zoom || 15, { duration: 1.2 });
  }, [center, zoom, map]);
  return null;
}

export const SmartFarmMap: React.FC = () => {
  const { isAuthenticated } = useAuth();

  // 1. Map Navigation & View Mode
  const [mapCenter, setMapCenter] = useState<[number, number]>([11.0168, 76.9558]); // Default Coimbatore, Tamil Nadu
  const [mapZoom, setMapZoom] = useState<number>(15);
  const [viewMode, setViewMode] = useState<'2d' | '3d' | 'street'>('2d');
  const [tileLayerType, setTileLayerType] = useState<'satellite' | 'osm' | 'topo'>('satellite');
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [currentCursorCoords, setCurrentCursorCoords] = useState<[number, number]>([11.0168, 76.9558]);

  // 2. India-Wide Search & Autocomplete
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<NominatimLocationResult[]>([]);
  const [searching, setSearching] = useState<boolean>(false);

  // 3. Boundary Drawing, Vertex Editing, Undo/Redo History
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [editMode, setEditMode] = useState<boolean>(false);
  const [polygonPoints, setPolygonPoints] = useState<[number, number][]>([]);
  const [history, setHistory] = useState<[number, number][][]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [selectedVertexIndex, setSelectedVertexIndex] = useState<number | null>(null);

  // 4. Metrics, Area, and Validation
  const [areaMetrics, setAreaMetrics] = useState<PolygonAreaResponse | null>(null);
  const [validationResult, setValidationResult] = useState<GeometryValidationResult | null>(null);
  const [validationErrorMsg, setValidationErrorMsg] = useState<string | null>(null);

  // 5. Farm & Sub-Field Management
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string>('');
  const [fields, setFields] = useState<Field[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string>('');
  const [savingBoundary, setSavingBoundary] = useState<boolean>(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // 6. Integrated Agricultural Analytics (Water, Terrain, Elevation Profile, Soil)
  const [activeTab, setActiveTab] = useState<'metrics' | 'water' | 'elevation' | 'soil'>('metrics');
  const [waterData, setWaterData] = useState<WaterIntelligenceResponse | null>(null);
  const [loadingWater, setLoadingWater] = useState<boolean>(false);
  const [elevationProfile, setElevationProfile] = useState<ElevationProfileResponse | null>(null);
  const [loadingElevation, setLoadingElevation] = useState<boolean>(false);
  const [terrainData, setTerrainData] = useState<TerrainResponse | null>(null);
  const [soilData, setSoilData] = useState<SoilProfileResponse | null>(null);
  const [loadingSoil, setLoadingSoil] = useState<boolean>(false);

  // Push new state to undo/redo history
  const updatePointsWithHistory = useCallback((newPoints: [number, number][]) => {
    setPolygonPoints(newPoints);
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      return [...sliced, newPoints];
    });
    setHistoryIndex((prev) => prev + 1);
    setSaveSuccessMsg(null);
  }, [historyIndex]);

  // Load farms if authenticated
  useEffect(() => {
    if (isAuthenticated) {
      getFarmsApi().then(setFarms).catch(() => {});
    }
  }, [isAuthenticated]);

  // Load fields when a farm is selected
  useEffect(() => {
    if (selectedFarmId) {
      getFieldsApi(selectedFarmId)
        .then(setFields)
        .catch(() => setFields([]));
    } else {
      setFields([]);
      setSelectedFieldId('');
    }
  }, [selectedFarmId]);

  // Compute Area and Validate Boundary whenever polygon changes
  const computePolygonArea = useCallback(async (points: [number, number][]) => {
    if (points.length < 3) {
      setAreaMetrics(null);
      setValidationResult(null);
      setValidationErrorMsg(null);
      return;
    }

    const geojsonCoords = points.map((p) => [p[1], p[0]]); // [lon, lat]
    geojsonCoords.push([points[0][1], points[0][0]]); // Close loop

    try {
      const res = await calculatePolygonAreaApi(geojsonCoords);
      setAreaMetrics(res);
      if (res.validation) {
        setValidationResult(res.validation);
        setValidationErrorMsg(null);
      }
    } catch (err: any) {
      console.error('Failed to compute polygon area:', err);
      setValidationErrorMsg(err?.message || 'Boundary polygon has geometric or topology errors.');
    }
  }, []);

  useEffect(() => {
    computePolygonArea(polygonPoints);
  }, [polygonPoints, computePolygonArea]);

  // Handle adding vertex point to polygon
  const handleAddPoint = (lat: number, lng: number) => {
    // Vertex snapping assistance: snap to start point if within 15 meters to close loop
    if (polygonPoints.length >= 3) {
      const [startLat, startLng] = polygonPoints[0];
      const dLat = Math.abs(lat - startLat);
      const dLng = Math.abs(lng - startLng);
      if (dLat < 0.00018 && dLng < 0.00018) {
        setIsDrawing(false);
        setSaveSuccessMsg('Polygon boundary closed successfully.');
        return;
      }
    }

    const updated = [...polygonPoints, [lat, lng] as [number, number]];
    updatePointsWithHistory(updated);
  };

  // Undo and Redo actions
  const handleUndo = () => {
    if (historyIndex > 0) {
      const targetIdx = historyIndex - 1;
      setHistoryIndex(targetIdx);
      setPolygonPoints(history[targetIdx]);
      setSelectedVertexIndex(null);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const targetIdx = historyIndex + 1;
      setHistoryIndex(targetIdx);
      setPolygonPoints(history[targetIdx]);
      setSelectedVertexIndex(null);
    }
  };

  // Delete individual selected vertex
  const handleDeleteSelectedVertex = (index: number) => {
    const updated = polygonPoints.filter((_, idx) => idx !== index);
    updatePointsWithHistory(updated);
    setSelectedVertexIndex(null);
  };

  // Drag/Move vertex handler
  const handleVertexDrag = (index: number, newLat: number, newLng: number) => {
    const updated = [...polygonPoints];
    updated[index] = [newLat, newLng];
    updatePointsWithHistory(updated);
  };

  // Insert a new vertex between two vertices (midpoint refinement)
  const handleInsertMidpoint = (idxA: number, idxB: number) => {
    const pA = polygonPoints[idxA];
    const pB = polygonPoints[idxB];
    const midLat = (pA[0] + pB[0]) / 2;
    const midLng = (pA[1] + pB[1]) / 2;

    const updated = [...polygonPoints];
    updated.splice(idxB, 0, [midLat, midLng]);
    updatePointsWithHistory(updated);
    setSelectedVertexIndex(idxB);
  };

  // Clear boundary
  const handleClearBoundary = () => {
    setPolygonPoints([]);
    setAreaMetrics(null);
    setValidationResult(null);
    setValidationErrorMsg(null);
    setSaveSuccessMsg(null);
    setIsDrawing(false);
    setEditMode(false);
    setSelectedVertexIndex(null);
    setElevationProfile(null);
  };

  // Search location via India-Wide Location Intelligence
  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setSearching(true);
    try {
      const results = await searchNominatimLocation(searchQuery);
      setSearchResults(results);
    } catch (err) {
      console.error('Location search failed:', err);
    } finally {
      setSearching(false);
    }
  };

  // Select location from search
  const handleSelectLocation = (result: NominatimLocationResult) => {
    const lat = typeof result.lat === 'string' ? parseFloat(result.lat) : result.lat;
    const lon = typeof result.lon === 'string' ? parseFloat(result.lon) : result.lon;

    setMapCenter([lat, lon]);
    setMapZoom(result.category === 'state' ? 9 : result.category === 'district' ? 12 : 16);
    setSearchResults([]);
    setSearchQuery(result.name || result.display_name.split(',')[0]);
  };

  // Reset to Current GPS Location
  const handleUseCurrentGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setMapCenter([latitude, longitude]);
        setMapZoom(16);
        setSaveSuccessMsg(`Centered to current GPS: ${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`);
      },
      () => {
        // Fallback default Coimbatore
        setMapCenter([11.0168, 76.9558]);
        setMapZoom(15);
      }
    );
  };

  // Select existing farm from dropdown
  const handleSelectFarm = (farmId: string) => {
    setSelectedFarmId(farmId);
    setSelectedFieldId('');
    setSaveSuccessMsg(null);

    const farm = farms.find((f) => f.id === farmId);
    if (!farm) return;

    if (farm.boundary_geojson && farm.boundary_geojson.coordinates) {
      try {
        const ring = farm.boundary_geojson.coordinates[0];
        const points: [number, number][] = ring.map((c: number[]) => [c[1], c[0]]);
        if (
          points.length > 1 &&
          points[0][0] === points[points.length - 1][0] &&
          points[0][1] === points[points.length - 1][1]
        ) {
          points.pop();
        }
        setPolygonPoints(points);
        setHistory([points]);
        setHistoryIndex(0);

        if (farm.latitude && farm.longitude) {
          setMapCenter([farm.latitude, farm.longitude]);
          setMapZoom(16);
        }
      } catch (e) {
        if (farm.latitude && farm.longitude) {
          setMapCenter([farm.latitude, farm.longitude]);
          setMapZoom(16);
        }
      }
    } else if (farm.latitude && farm.longitude) {
      setMapCenter([farm.latitude, farm.longitude]);
      setMapZoom(16);
    }
  };

  // Select specific sub-field
  const handleSelectField = (fieldId: string) => {
    setSelectedFieldId(fieldId);
    setSaveSuccessMsg(null);

    const field = fields.find((f) => f.id === fieldId);
    if (!field) return;

    if (field.boundary_geojson && field.boundary_geojson.coordinates) {
      try {
        const ring = field.boundary_geojson.coordinates[0];
        const points: [number, number][] = ring.map((c: number[]) => [c[1], c[0]]);
        if (
          points.length > 1 &&
          points[0][0] === points[points.length - 1][0] &&
          points[0][1] === points[points.length - 1][1]
        ) {
          points.pop();
        }
        setPolygonPoints(points);
        setHistory([points]);
        setHistoryIndex(0);
      } catch (e) {}
    }
  };

  // Save Boundary to Farm or Field
  const handleSaveBoundary = async () => {
    if (polygonPoints.length < 3) {
      alert('Please mark at least 3 points to enclose a parcel boundary.');
      return;
    }

    if (validationResult && !validationResult.is_valid) {
      alert('Cannot save invalid geometry. Please resolve intersecting or unclosed boundary lines.');
      return;
    }

    setSavingBoundary(true);
    setSaveSuccessMsg(null);
    try {
      const geojsonCoords = polygonPoints.map((p) => [p[1], p[0]]);
      geojsonCoords.push([polygonPoints[0][1], polygonPoints[0][0]]);

      const geojson = {
        type: 'Polygon',
        coordinates: [geojsonCoords],
      };

      if (selectedFieldId) {
        // Save to specific sub-field
        const updatedField = await saveFieldBoundaryApi(selectedFieldId, geojson);
        setSaveSuccessMsg(`Sub-field "${updatedField.name}" boundary saved (${updatedField.area_hectares} ha).`);
        setFields((prev) => prev.map((f) => (f.id === updatedField.id ? updatedField : f)));
      } else if (selectedFarmId) {
        // Save to farm
        const updatedFarm = await saveFarmBoundaryApi(selectedFarmId, geojson);
        setSaveSuccessMsg(`Farm "${updatedFarm.name}" boundary saved (${updatedFarm.total_area_hectares} ha).`);
        setFarms((prev) => prev.map((f) => (f.id === updatedFarm.id ? updatedFarm : f)));
      } else {
        alert('Please select a Farm or Field to link this boundary.');
      }
      setIsDrawing(false);
      setEditMode(false);
    } catch (err: any) {
      alert(err?.message || 'Failed to save parcel boundary');
    } finally {
      setSavingBoundary(false);
    }
  };

  // Load Integrated Hydrological, Elevation & Soil Analytics
  const handleAnalyzeWater = async () => {
    const lat = areaMetrics?.centroid?.latitude || mapCenter[0];
    const lng = areaMetrics?.centroid?.longitude || mapCenter[1];

    setLoadingWater(true);
    try {
      const res = await analyzeWaterResourcesApi(lat, lng, 10000);
      setWaterData(res);
      setActiveTab('water');
    } catch (err: any) {
      alert(err?.message || 'Failed to analyze water resources');
    } finally {
      setLoadingWater(false);
    }
  };

  const handleComputeElevationProfile = async () => {
    if (polygonPoints.length < 2) {
      alert('Mark at least two points or a field boundary to calculate elevation transect.');
      return;
    }

    const start = polygonPoints[0];
    const end = polygonPoints[Math.floor(polygonPoints.length / 2)];

    setLoadingElevation(true);
    try {
      const [prof, terr] = await Promise.all([
        getElevationProfileApi(start[0], start[1], end[0], end[1], 15),
        getTerrainApi(start[0], start[1]),
      ]);
      setElevationProfile(prof);
      setTerrainData(terr);
      setActiveTab('elevation');
    } catch (err: any) {
      alert(err?.message || 'Failed to compute elevation profile');
    } finally {
      setLoadingElevation(false);
    }
  };

  const handleFetchSoil = async () => {
    const lat = areaMetrics?.centroid?.latitude || mapCenter[0];
    const lng = areaMetrics?.centroid?.longitude || mapCenter[1];

    setLoadingSoil(true);
    try {
      const res = await getSoilProfileApi(lat, lng);
      setSoilData(res);
      setActiveTab('soil');
    } catch (err: any) {
      alert(err?.message || 'Failed to fetch soil profile');
    } finally {
      setLoadingSoil(false);
    }
  };

  return (
    <div className={`space-y-4 max-w-7xl pb-12 font-sans ${isFullScreen ? 'fixed inset-0 z-50 bg-neutral-900 p-4 max-w-none overflow-y-auto' : ''}`}>
      {/* 1. Top Navigation & Global Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-neutral-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-neutral-900 tracking-tight flex items-center gap-2">
              <Globe className="w-5 h-5 text-forest-700" />
              Advanced Smart Farming GIS
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold uppercase tracking-wider">
              India-Wide 3D
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Nationwide parcel mapping, 3D terrain elevation, satellite imagery, and geodesic boundary marking.
          </p>
        </div>

        {/* View Mode Switcher: 2D | 3D Terrain | Street View */}
        <div className="flex items-center gap-2">
          <div className="flex items-center p-1 bg-neutral-100 rounded-xl text-xs font-medium">
            <button
              onClick={() => setViewMode('2d')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                viewMode === '2d'
                  ? 'bg-white text-neutral-900 shadow-xs font-semibold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-forest-700" />
              <span>2D Map</span>
            </button>

            <button
              onClick={() => setViewMode('3d')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                viewMode === '3d'
                  ? 'bg-emerald-700 text-white shadow-xs font-semibold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" />
              <span>3D Terrain</span>
            </button>

            <button
              onClick={() => setViewMode('street')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                viewMode === 'street'
                  ? 'bg-neutral-800 text-white shadow-xs font-semibold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Eye className="w-3.5 h-3.5 text-sky-400" />
              <span>Street View</span>
            </button>
          </div>

          <button
            onClick={() => setIsFullScreen(!isFullScreen)}
            className="p-2 rounded-xl bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-neutral-700 transition-colors"
            title={isFullScreen ? 'Exit Full Screen' : 'Full Screen Map'}
          >
            {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 2. Main GIS Layout (Left Drawer + Center Map + Right Info) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Farm Selector & Drawing Tools */}
        <div className="lg:col-span-3 space-y-3">
          {/* Farm & Field Selection Card */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-3.5 space-y-3 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-900 flex items-center justify-between">
              <span>Farm & Field Selector</span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            </h3>

            {/* Farm Dropdown */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-neutral-600">Active Farm</label>
              <select
                value={selectedFarmId}
                onChange={(e) => handleSelectFarm(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-neutral-50 border border-neutral-200 rounded-lg text-xs text-neutral-900 focus:outline-none focus:border-forest-600 font-medium"
              >
                <option value="">Select a farm to link boundary</option>
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} {f.total_area_hectares ? `(${f.total_area_hectares.toFixed(2)} ha)` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Field Dropdown if sub-plots exist */}
            {selectedFarmId && fields.length > 0 && (
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-neutral-600">Sub-Field / Parcel</label>
                <select
                  value={selectedFieldId}
                  onChange={(e) => handleSelectField(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-neutral-50 border border-neutral-200 rounded-lg text-xs text-neutral-900 focus:outline-none focus:border-forest-600"
                >
                  <option value="">Whole Farm Boundary (or choose sub-field)</option>
                  {fields.map((fld) => (
                    <option key={fld.id} value={fld.id}>
                      {fld.name} {fld.area_hectares ? `(${fld.area_hectares.toFixed(2)} ha)` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Precision Boundary Marking Controls Card */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-3.5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-900 flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 text-forest-700" />
                Boundary Marking
              </h3>
              <span className="text-[11px] font-mono text-neutral-500">
                {polygonPoints.length} vertices
              </span>
            </div>

            {/* Main Action Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setIsDrawing(!isDrawing);
                  if (!isDrawing) setEditMode(false);
                }}
                className={`px-3 py-2 text-xs font-medium rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                  isDrawing
                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-sm ring-2 ring-amber-300'
                    : 'bg-forest-700 hover:bg-forest-800 text-white shadow-sm'
                }`}
              >
                {isDrawing ? (
                  <>
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>Done Drawing</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Draw Polygon</span>
                  </>
                )}
              </button>

              <button
                onClick={() => {
                  setEditMode(!editMode);
                  if (!editMode) setIsDrawing(false);
                }}
                disabled={polygonPoints.length === 0}
                className={`px-3 py-2 text-xs font-medium rounded-xl transition-all flex items-center justify-center gap-1.5 border ${
                  editMode
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-800 font-semibold'
                    : 'bg-neutral-50 hover:bg-neutral-100 border-neutral-200 text-neutral-700'
                } disabled:opacity-50`}
              >
                <Move className="w-3.5 h-3.5" />
                <span>{editMode ? 'Editing On' : 'Edit Vertices'}</span>
              </button>
            </div>

            {/* Undo, Redo & Clear Row */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleUndo}
                disabled={historyIndex <= 0}
                className="flex-1 py-1.5 px-2 rounded-lg bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-neutral-700 text-xs flex items-center justify-center gap-1 disabled:opacity-40 transition-colors"
                title="Undo vertex change"
              >
                <Undo2 className="w-3 h-3" />
                <span>Undo</span>
              </button>
              <button
                onClick={handleRedo}
                disabled={historyIndex >= history.length - 1}
                className="flex-1 py-1.5 px-2 rounded-lg bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-neutral-700 text-xs flex items-center justify-center gap-1 disabled:opacity-40 transition-colors"
                title="Redo vertex change"
              >
                <Redo2 className="w-3 h-3" />
                <span>Redo</span>
              </button>
              <button
                onClick={handleClearBoundary}
                disabled={polygonPoints.length === 0}
                className="py-1.5 px-2.5 rounded-lg bg-neutral-50 hover:bg-rose-50 text-neutral-600 hover:text-rose-600 border border-neutral-200 text-xs disabled:opacity-40 transition-colors"
                title="Clear boundary"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Vertex List & Inspection */}
            {polygonPoints.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-neutral-100">
                <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider block">
                  Boundary Vertices ({polygonPoints.length})
                </span>
                <div className="max-h-36 overflow-y-auto space-y-1 pr-1 font-mono text-[11px]">
                  {/* Midpoint insertion button when a vertex is selected */}
                  {selectedVertexIndex !== null && polygonPoints.length >= 2 && (
                    <button
                      onClick={() => {
                        const nextIdx = (selectedVertexIndex + 1) % polygonPoints.length;
                        handleInsertMidpoint(selectedVertexIndex, nextIdx);
                      }}
                      className="w-full py-1 px-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-medium transition-colors flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Refine: Insert midpoint after point #{selectedVertexIndex + 1}</span>
                    </button>
                  )}
                  {polygonPoints.map((pt, idx) => (
                    <div
                      key={idx}
                      onClick={() => setSelectedVertexIndex(idx)}
                      className={`p-1.5 rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                        selectedVertexIndex === idx
                          ? 'bg-amber-50 border border-amber-300 text-amber-900 font-semibold'
                          : 'bg-neutral-50 hover:bg-neutral-100 border border-neutral-100 text-neutral-700'
                      }`}
                    >
                      <span>#{idx + 1}: {pt[0].toFixed(5)}, {pt[1].toFixed(5)}</span>
                      {selectedVertexIndex === idx && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSelectedVertex(idx);
                          }}
                          className="text-rose-600 hover:text-rose-800 p-0.5"
                          title="Remove this point"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center Column: Interactive Map Canvas or 3D / Street View */}
        <div className="lg:col-span-6 space-y-2.5">
          {/* Top Search Toolbar & Layer Switches */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
            {/* Location Autocomplete */}
            <div className="relative flex-1 min-w-[220px]">
              <form onSubmit={handleSearchSubmit} className="relative">
                <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Search State, District, Village, PIN code (e.g. Pollachi, 641001)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-7 py-1.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-forest-600"
                />
                {searching && (
                  <Loader2 className="absolute right-2.5 top-2 w-3.5 h-3.5 text-neutral-400 animate-spin" />
                )}
              </form>

              {/* Autocomplete Dropdown */}
              {searchResults.length > 0 && (
                <div className="absolute top-10 left-0 right-0 z-50 bg-white border border-neutral-200 rounded-xl shadow-xl overflow-hidden max-h-56 overflow-y-auto">
                  {searchResults.map((result, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSelectLocation(result)}
                      className="w-full text-left px-3 py-2 text-xs text-neutral-700 hover:text-neutral-900 hover:bg-neutral-50 border-b border-neutral-100 last:border-0 truncate flex items-center justify-between"
                    >
                      <span className="truncate">{result.display_name}</span>
                      {result.category && (
                        <span className="ml-2 text-[9px] uppercase px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 font-semibold shrink-0">
                          {result.category}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* GPS Location & Recenter */}
            <button
              onClick={handleUseCurrentGPS}
              className="p-1.5 rounded-xl bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-neutral-700 transition-colors"
              title="Locate via Current GPS"
            >
              <Crosshair className="w-4 h-4 text-forest-700" />
            </button>

            {/* Tile Layer Selector (Satellite | Street OSM | Topo) */}
            <div className="flex items-center p-0.5 bg-neutral-100 rounded-xl text-xs">
              <button
                onClick={() => setTileLayerType('satellite')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  tileLayerType === 'satellite'
                    ? 'bg-white text-neutral-900 shadow-xs font-semibold'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Satellite
              </button>
              <button
                onClick={() => setTileLayerType('osm')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  tileLayerType === 'osm'
                    ? 'bg-white text-neutral-900 shadow-xs font-semibold'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Roads
              </button>
              <button
                onClick={() => setTileLayerType('topo')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  tileLayerType === 'topo'
                    ? 'bg-white text-neutral-900 shadow-xs font-semibold'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Topographic
              </button>
            </div>
          </div>

          {/* Notification Banners */}
          {saveSuccessMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                <span>{saveSuccessMsg}</span>
              </div>
              <button onClick={() => setSaveSuccessMsg(null)} className="text-emerald-700 text-xs font-bold">×</button>
            </div>
          )}

          {validationErrorMsg && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
              <span>{validationErrorMsg}</span>
            </div>
          )}

          {/* 3. Primary Interactive Canvas Switcher */}
          {viewMode === '3d' ? (
            /* Genuine 3D Geospatial Terrain Visualization */
            <TerrainViewer3D
              center={areaMetrics?.centroid ? [areaMetrics.centroid.latitude, areaMetrics.centroid.longitude] : mapCenter}
              polygonPoints={polygonPoints}
              zoom={mapZoom}
              mapLayerType={tileLayerType}
              fieldAreaAcres={areaMetrics?.area_acres}
            />
          ) : viewMode === 'street' ? (
            /* Available Street-Level Surroundings Inspection */
            <StreetLevelViewer
              latitude={areaMetrics?.centroid?.latitude || mapCenter[0]}
              longitude={areaMetrics?.centroid?.longitude || mapCenter[1]}
              onBackToMap={() => setViewMode('2d')}
            />
          ) : (
            /* Standard 2D Interactive Leaflet Canvas */
            <div className="h-[540px] rounded-2xl overflow-hidden border border-neutral-200 relative bg-neutral-100 shadow-inner">
              <MapContainer
                center={mapCenter}
                zoom={mapZoom}
                scrollWheelZoom={true}
                className="w-full h-full"
              >
                {tileLayerType === 'satellite' && (
                  <TileLayer
                    attribution='&copy; <a href="https://www.esri.com/">Esri</a>'
                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                    maxZoom={19}
                  />
                )}
                {tileLayerType === 'osm' && (
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    maxZoom={19}
                  />
                )}
                {tileLayerType === 'topo' && (
                  <TileLayer
                    attribution='&copy; OpenTopoMap'
                    url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
                    maxZoom={17}
                  />
                )}

                <MapFlyTo center={mapCenter} zoom={mapZoom} />
                <MapEventsHandler
                  isDrawing={isDrawing}
                  onAddPoint={handleAddPoint}
                  onHoverCoords={(lat, lng) => setCurrentCursorCoords([lat, lng])}
                />

                {/* Drafting line while placing first 2 points */}
                {polygonPoints.length > 1 && polygonPoints.length < 3 && (
                  <Polyline positions={polygonPoints} pathOptions={{ color: '#047857', weight: 3, dashArray: '5, 5' }} />
                )}

                {/* Closed Polygon with dynamic styling based on validity */}
                {polygonPoints.length >= 3 && (
                  <Polygon
                    positions={polygonPoints}
                    pathOptions={{
                      color: validationResult?.is_valid === false ? '#ef4444' : '#047857',
                      weight: 2.8,
                      fillColor: validationResult?.is_valid === false ? '#f87171' : '#10b981',
                      fillOpacity: 0.35,
                    }}
                  >
                    <Popup>
                      <div className="text-xs space-y-1 p-1">
                        <strong className="block font-semibold">Agricultural Land Parcel</strong>
                        <div>Area: <strong>{areaMetrics?.area_hectares || 0} ha</strong> ({areaMetrics?.area_acres || 0} acres)</div>
                        <div>Perimeter: {areaMetrics?.perimeter_km || 0} km</div>
                        <div>Vertices: {polygonPoints.length}</div>
                      </div>
                    </Popup>
                  </Polygon>
                )}

                {/* Vertex Markers: draggable during Edit Mode */}
                {polygonPoints.map((point, idx) => (
                  <Marker
                    key={idx}
                    position={point}
                    icon={selectedVertexIndex === idx ? activeVertexIcon : standardVertexIcon}
                    draggable={editMode}
                    eventHandlers={{
                      dragend: (e) => {
                        const marker = e.target;
                        const pos = marker.getLatLng();
                        handleVertexDrag(idx, pos.lat, pos.lng);
                      },
                      click: () => {
                        setSelectedVertexIndex(idx);
                      },
                    }}
                  >
                    <Popup>
                      <div className="text-xs p-1 space-y-1">
                        <strong>Vertex Point #{idx + 1}</strong>
                        <div>{point[0].toFixed(5)}°, {point[1].toFixed(5)}°</div>
                        {editMode && (
                          <button
                            onClick={() => handleDeleteSelectedVertex(idx)}
                            className="mt-1 px-2 py-0.5 rounded bg-rose-600 text-white text-[10px]"
                          >
                            Delete point
                          </button>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                ))}

                {/* Parcel Centroid Marker */}
                {areaMetrics?.centroid && (
                  <Marker
                    position={[areaMetrics.centroid.latitude, areaMetrics.centroid.longitude]}
                    icon={defaultIcon}
                  >
                    <Popup>
                      <div className="text-xs p-1">
                        <strong className="block">Field Centroid</strong>
                        <div>{areaMetrics.centroid.latitude.toFixed(5)}°, {areaMetrics.centroid.longitude.toFixed(5)}°</div>
                      </div>
                    </Popup>
                  </Marker>
                )}
              </MapContainer>

              {/* Real-time Drawing Guide HUD */}
              {isDrawing && (
                <div className="absolute top-3 left-3 z-[1000] bg-white/95 backdrop-blur-sm border border-neutral-300 text-neutral-900 text-xs px-3 py-1.5 rounded-xl shadow-lg flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-forest-600 animate-ping" />
                  <span>Click land to add vertices ({polygonPoints.length} added). Click first vertex to close loop.</span>
                </div>
              )}

              {/* Bottom Coordinate & Scale Bar */}
              <div className="absolute bottom-2 left-2 z-[1000] bg-neutral-900/80 backdrop-blur-sm px-2.5 py-1 rounded-lg text-white font-mono text-[10px] flex items-center gap-3">
                <span>Lat: {currentCursorCoords[0].toFixed(5)}°</span>
                <span>Lng: {currentCursorCoords[1].toFixed(5)}°</span>
                <span className="text-neutral-400">WGS84</span>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Information Panel & Agricultural Intelligence */}
        <div className="lg:col-span-3 space-y-3">
          {/* Navigation Tabs */}
          <div className="flex p-0.5 bg-neutral-100 rounded-xl text-xs font-medium">
            <button
              onClick={() => setActiveTab('metrics')}
              className={`flex-1 py-1.5 rounded-lg transition-all ${
                activeTab === 'metrics'
                  ? 'bg-white text-neutral-900 shadow-xs font-semibold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Area & Vertices
            </button>
            <button
              onClick={() => setActiveTab('elevation')}
              className={`flex-1 py-1.5 rounded-lg transition-all ${
                activeTab === 'elevation'
                  ? 'bg-white text-neutral-900 shadow-xs font-semibold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Elevation
            </button>
            <button
              onClick={() => setActiveTab('water')}
              className={`flex-1 py-1.5 rounded-lg transition-all ${
                activeTab === 'water'
                  ? 'bg-white text-neutral-900 shadow-xs font-semibold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Water
            </button>
            <button
              onClick={() => setActiveTab('soil')}
              className={`flex-1 py-1.5 rounded-lg transition-all ${
                activeTab === 'soil'
                  ? 'bg-white text-neutral-900 shadow-xs font-semibold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Soil
            </button>
          </div>

          {/* TAB 1: AREA & PERIMETER METRICS */}
          {activeTab === 'metrics' && (
            <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3.5 shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-900 flex items-center justify-between">
                <span>Geodesic Area Metrics</span>
                <Compass className="w-3.5 h-3.5 text-forest-700" />
              </h3>

              {areaMetrics ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-100">
                      <span className="text-[10px] text-neutral-500 font-semibold block uppercase">Acres</span>
                      <span className="text-2xl font-bold text-neutral-900 font-mono">
                        {areaMetrics.area_acres}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-100">
                      <span className="text-[10px] text-neutral-500 font-semibold block uppercase">Hectares</span>
                      <span className="text-2xl font-bold text-neutral-900 font-mono">
                        {areaMetrics.area_hectares}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-100 space-y-1.5 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-neutral-500 font-sans">Square Meters:</span>
                      <span className="font-semibold text-neutral-900">{areaMetrics.area_sq_meters.toLocaleString()} m²</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500 font-sans">Perimeter:</span>
                      <span className="font-semibold text-neutral-900">{areaMetrics.perimeter_km} km ({areaMetrics.perimeter_meters} m)</span>
                    </div>
                    <div className="flex justify-between border-t border-neutral-200 pt-1.5">
                      <span className="text-neutral-500 font-sans">Centroid:</span>
                      <span className="font-semibold text-neutral-900">
                        {areaMetrics.centroid.latitude.toFixed(5)}°, {areaMetrics.centroid.longitude.toFixed(5)}°
                      </span>
                    </div>
                  </div>

                  {/* Validation Status Indicator */}
                  {validationResult && (
                    <div className={`p-2.5 rounded-xl border text-xs ${
                      validationResult.is_valid
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}>
                      <div className="font-semibold flex items-center gap-1.5">
                        {validationResult.is_valid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                        <span>Geometry Status: {validationResult.is_valid ? 'Valid & Closed' : 'Invalid Geometry'}</span>
                      </div>
                      {validationResult.issues.length > 0 && (
                        <div className="mt-1 text-[11px] space-y-0.5">
                          {validationResult.issues.map((iss, i) => (
                            <div key={i}>• {iss.message}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Save to AgriNexus Database Action */}
                  <button
                    onClick={handleSaveBoundary}
                    disabled={savingBoundary || Boolean(validationResult && !validationResult.is_valid)}
                    className="w-full py-2.5 bg-forest-700 hover:bg-forest-800 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-50"
                  >
                    {savingBoundary ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>Save Boundary to Database</span>
                  </button>

                  <p className="text-[10px] text-neutral-400 text-center leading-tight">
                    *Imagery-derived visual estimate for precision farming. Does not replace state revenue cadastral deed surveys.
                  </p>
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-neutral-50 border border-dashed border-neutral-200 text-center space-y-1.5">
                  <Compass className="w-8 h-8 text-neutral-400 mx-auto" />
                  <p className="text-xs text-neutral-800 font-semibold">No Boundary Marked</p>
                  <p className="text-[11px] text-neutral-500">
                    Click "Draw Polygon" and mark at least 3 vertices on the map to calculate parcel acreage.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: ELEVATION & TERRAIN ANALYSIS */}
          {activeTab === 'elevation' && (
            <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-900 flex items-center gap-1.5">
                  <Mountain className="w-3.5 h-3.5 text-forest-700" />
                  Elevation & Slope Profile
                </h3>
                <button
                  onClick={handleComputeElevationProfile}
                  disabled={loadingElevation || polygonPoints.length < 2}
                  className="px-2.5 py-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-50"
                >
                  {loadingElevation ? 'Analyzing...' : 'Scan Profile'}
                </button>
              </div>

              {elevationProfile ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                      <span className="text-[9px] text-neutral-500 block uppercase">Min Alt</span>
                      <span className="text-sm font-bold text-neutral-900 font-mono">{elevationProfile.min_elevation} m</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                      <span className="text-[9px] text-neutral-500 block uppercase">Average</span>
                      <span className="text-sm font-bold text-emerald-700 font-mono">{elevationProfile.avg_elevation} m</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                      <span className="text-[9px] text-neutral-500 block uppercase">Max Alt</span>
                      <span className="text-sm font-bold text-neutral-900 font-mono">{elevationProfile.max_elevation} m</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-100 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Average Slope:</span>
                      <span className="font-semibold text-neutral-900 font-mono">{elevationProfile.avg_slope_percent}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Max Slope Gradient:</span>
                      <span className="font-semibold text-neutral-900 font-mono">{elevationProfile.max_slope_percent}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Elevation Relief:</span>
                      <span className="font-semibold text-neutral-900 font-mono">+{elevationProfile.elevation_gain}m / -{elevationProfile.elevation_loss}m</span>
                    </div>
                  </div>

                  {terrainData && (
                    <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100 space-y-1 text-xs">
                      <div className="font-semibold text-emerald-900">{terrainData.terrain_classification}</div>
                      <p className="text-[11px] text-emerald-800">{terrainData.drainage_capacity}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-neutral-50 border border-dashed border-neutral-200 text-center space-y-2">
                  <Mountain className="w-8 h-8 text-neutral-400 mx-auto" />
                  <p className="text-xs text-neutral-800 font-semibold">Elevation Profile</p>
                  <p className="text-[11px] text-neutral-500">
                    Mark parcel vertices and click "Scan Profile" to inspect topographical slope and digital elevation.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: WATER & HYDROLOGY */}
          {activeTab === 'water' && (
            <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-900 flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-sky-600" />
                  Hydrology & Water
                </h3>
                <button
                  onClick={handleAnalyzeWater}
                  disabled={loadingWater}
                  className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-50"
                >
                  {loadingWater ? 'Scanning...' : 'Scan Proximity'}
                </button>
              </div>

              {waterData ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-100">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-500">Accessibility</span>
                      <span className="font-bold text-sky-900">{waterData.water_accessibility.rating}</span>
                    </div>
                    <p className="text-[11px] text-neutral-600 mt-1">{waterData.water_accessibility.summary}</p>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider block">
                      Nearby Features ({waterData.water_bodies_found_count})
                    </span>
                    <div className="max-h-40 overflow-y-auto space-y-1 pr-1 text-xs">
                      {waterData.water_bodies.map((body, idx) => (
                        <div key={idx} className="p-2 rounded-lg bg-neutral-50 border border-neutral-100 flex items-center justify-between">
                          <div className="truncate max-w-[140px]">
                            <div className="font-medium text-neutral-900 truncate">{body.name}</div>
                            <div className="text-[10px] text-neutral-500">{body.type}</div>
                          </div>
                          <span className="font-mono text-sky-800 font-semibold">{body.distance_km} km</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-neutral-50 border border-dashed border-neutral-200 text-center space-y-2">
                  <Droplets className="w-8 h-8 text-sky-400 mx-auto" />
                  <p className="text-xs text-neutral-800 font-semibold">No Water Data</p>
                  <p className="text-[11px] text-neutral-500">
                    Click "Scan Proximity" to inspect canals, rivers, and water bodies within 10 km.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: SOIL PROFILE */}
          {activeTab === 'soil' && (
            <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-900 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-amber-700" />
                  Soil Classification
                </h3>
                <button
                  onClick={handleFetchSoil}
                  disabled={loadingSoil}
                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-50"
                >
                  {loadingSoil ? 'Querying...' : 'Query Soil'}
                </button>
              </div>

              {soilData ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-100">
                    <span className="text-[10px] text-neutral-500 font-semibold block uppercase">Soil Type</span>
                    <span className="text-sm font-bold text-neutral-900">{soilData.soil_type}</span>
                    <p className="text-[11px] text-neutral-500 mt-0.5">Texture: {soilData.texture_class}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                      <span className="text-[9px] text-neutral-500 font-sans block">pH Level</span>
                      <span className="text-base font-bold text-neutral-900">{soilData.ph.value}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                      <span className="text-[9px] text-neutral-500 font-sans block">Nitrogen (N)</span>
                      <span className="text-base font-bold text-neutral-900">{soilData.nitrogen_n.value} kg/ha</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-neutral-400 leading-tight">
                    *Source: {soilData.data_source}. Values represent regional gridded geospatial estimates.
                  </p>
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-neutral-50 border border-dashed border-neutral-200 text-center space-y-2">
                  <Globe className="w-8 h-8 text-neutral-400 mx-auto" />
                  <p className="text-xs text-neutral-800 font-semibold">Soil Taxonomy</p>
                  <p className="text-[11px] text-neutral-500">
                    Click "Query Soil" to retrieve agro-pedological classification and estimated pH for this land parcel.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SmartFarmMap;
