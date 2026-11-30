import React, { useEffect, useState } from 'react';
import { Compass, AlertCircle, ArrowLeft, Loader2, Navigation } from 'lucide-react';
import { checkStreetViewAvailabilityApi } from '../services/api';
import { StreetViewAvailabilityResponse } from '../types/gis';

interface StreetLevelViewerProps {
  latitude: number;
  longitude: number;
  locationName?: string;
  onBackToMap: () => void;
}

export const StreetLevelViewer: React.FC<StreetLevelViewerProps> = ({
  latitude,
  longitude,
  onBackToMap,
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [coverage, setCoverage] = useState<StreetViewAvailabilityResponse | null>(null);
  const [heading, setHeading] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    checkStreetViewAvailabilityApi(latitude, longitude)
      .then((res) => {
        if (isMounted) {
          setCoverage(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setCoverage({
            latitude,
            longitude,
            is_available: false,
            coverage_status: 'unavailable',
            provider: 'Geospatial Roadway Imagery Survey',
            message: 'Unable to query street-level imagery index.',
          });
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [latitude, longitude]);

  return (
    <div className="relative w-full h-[540px] bg-neutral-900 rounded-2xl overflow-hidden border border-neutral-700 flex flex-col">
      {/* Top Street View Bar */}
      <div className="p-3 bg-neutral-800/90 border-b border-neutral-700 flex items-center justify-between gap-3 text-white">
        <div className="flex items-center gap-2">
          <button
            onClick={onBackToMap}
            className="px-2.5 py-1 bg-neutral-700 hover:bg-neutral-600 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Map</span>
          </button>
          <div className="h-4 w-px bg-neutral-600" />
          <div className="text-xs">
            <span className="font-semibold text-emerald-400">Street-Level Surroundings Inspection</span>
            <span className="text-neutral-400 ml-2 font-mono">
              ({latitude.toFixed(5)}°, {longitude.toFixed(5)}°)
            </span>
          </div>
        </div>

        {coverage?.is_available && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setHeading((prev) => (prev + 45) % 360)}
              className="px-2 py-1 bg-neutral-700 hover:bg-neutral-600 rounded text-xs flex items-center gap-1 text-neutral-200"
              title="Pan Panoramic View (Heading)"
            >
              <Compass className="w-3 h-3 text-emerald-400" />
              <span>Heading: {heading}°</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Street View Content Area */}
      <div className="flex-1 relative flex items-center justify-center p-6 text-center">
        {loading ? (
          <div className="flex flex-col items-center gap-2 text-neutral-300">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
            <p className="text-sm font-medium">Querying nationwide roadside imagery index...</p>
          </div>
        ) : coverage?.is_available ? (
          /* Available Roadside Imagery Display */
          <div className="w-full h-full flex flex-col justify-between relative rounded-xl overflow-hidden border border-neutral-700 bg-neutral-950">
            {/* Visual Simulated Roadside Panoramic Horizon with heading shift */}
            <div
              className="absolute inset-0 bg-cover bg-center transition-all duration-300 filter brightness-90"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 50% 70%, rgba(30, 41, 59, 0.4), rgba(15, 23, 42, 0.9)), linear-gradient(to top, #14281d, #2d4a3e, #608070, #94a3b8)',
                backgroundPosition: `${(heading / 360) * 100}% center`,
              }}
            >
              {/* Agricultural Roadside Horizon Graphic */}
              <div className="w-full h-full flex flex-col justify-end p-8 text-left">
                <div className="max-w-md bg-neutral-900/85 backdrop-blur-md p-4 rounded-xl border border-neutral-700 text-white space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Roadside Panoramic Imagery Active
                    </span>
                  </div>
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    {coverage.message}
                  </p>
                  <div className="pt-2 border-t border-neutral-800 text-[11px] text-neutral-400 flex flex-wrap gap-x-4">
                    <span>Provider: <strong className="text-neutral-200">{coverage.provider}</strong></span>
                    {coverage.nearest_coverage_road && (
                      <span>Corridor: <strong className="text-neutral-200">{coverage.nearest_coverage_road}</strong></span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Pan Controls Overlay */}
            <div className="absolute top-4 right-4 flex items-center gap-2 bg-neutral-900/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-neutral-700 text-white text-xs">
              <Navigation className="w-3.5 h-3.5 text-emerald-400 rotate-45" />
              <span>Pan Panoramas: Use Heading button above</span>
            </div>
          </div>
        ) : (
          /* Transparent Unavailable State for Uncovered Rural Farmland */
          <div className="max-w-lg bg-neutral-800/80 backdrop-blur-md p-6 rounded-2xl border border-neutral-700 text-white space-y-3 shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>

            <h3 className="text-sm font-bold text-neutral-100">
              Street-Level Imagery Not Available Here
            </h3>

            <p className="text-xs text-neutral-300 leading-relaxed">
              {coverage?.message ||
                'Panoramic street-level vehicle imagery has not yet been recorded for this agricultural field parcel. In rural India, street cameras cover highways and major thoroughfares.'}
            </p>

            <div className="p-3 bg-neutral-900/60 rounded-xl text-left border border-neutral-700/60 space-y-1 text-xs text-neutral-400 font-mono">
              <div>• Nearest Highway/Town: ~{coverage?.approx_distance_km || 15} km away</div>
              <div>• Legal & Provider terms: Standard geocoded street datasets comply with Open Geospatial Guidelines.</div>
              <div>• Recommended Action: Use Satellite Imagery and 3D Terrain Mode to inspect field boundaries.</div>
            </div>

            <div className="pt-2 flex justify-center gap-3">
              <button
                onClick={onBackToMap}
                className="px-4 py-2 bg-forest-700 hover:bg-forest-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-md"
              >
                Back to Satellite & 3D Map
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StreetLevelViewer;
