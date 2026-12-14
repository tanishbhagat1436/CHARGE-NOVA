import React, { useState } from 'react';
import { useMap } from 'react-leaflet';
import {
  Layers, Plus, Minus, Crosshair, Maximize2,
  Map as MapIcon, Globe, Mountain, Sparkles, Activity, Box, X
} from 'lucide-react';

const MAP_VIEWS = [
  {
    id: 'default',
    label: 'Default',
    desc: 'Streets & Greenery',
    Icon: MapIcon,
    previewBg: 'from-emerald-100 via-slate-100 to-sky-100',
    previewAccent: 'bg-blue-500'
  },
  {
    id: 'satellite',
    label: 'Satellite',
    desc: 'Aerial Imagery + Labels',
    Icon: Globe,
    previewBg: 'from-slate-800 via-emerald-900 to-stone-800',
    previewAccent: 'bg-emerald-400'
  },
  {
    id: 'terrain',
    label: 'Terrain',
    desc: 'Hills, Ghats & Topo',
    Icon: Mountain,
    previewBg: 'from-amber-100 via-lime-100 to-emerald-200',
    previewAccent: 'bg-amber-600'
  },
  {
    id: 'minimal',
    label: 'Clean',
    desc: 'Minimal Light Canvas',
    Icon: Sparkles,
    previewBg: 'from-slate-50 via-zinc-100 to-slate-200',
    previewAccent: 'bg-slate-600'
  }
];

/**
 * Floating Map Navigation Controls (Zoom +/-, Fit Route, Recenter GPS)
 * Rendered inside <MapContainer> so it calls Leaflet's useMap() directly with smooth animation.
 */
export function MapZoomControls({
  routeBounds,
  userGpsLocation,
  isDark = false,
  hasBottomBar = false
}) {
  const map = useMap();

  const shell = isDark
    ? 'bg-[#0b0f19]/90 border border-[rgba(34,211,238,0.18)] text-[#e2e8f0] backdrop-blur-md shadow-hud'
    : 'bg-white/95 border border-surface-border text-ink backdrop-blur-sm shadow-card-md';

  const divider = isDark ? 'border-[rgba(34,211,238,0.12)]' : 'border-surface-border';
  const btnCls = isDark
    ? 'p-2.5 hover:bg-white/10 active:scale-95 transition-all cursor-pointer flex items-center justify-center'
    : 'p-2.5 hover:bg-surface-subtle active:scale-95 transition-all cursor-pointer flex items-center justify-center';

  const handleFitRoute = () => {
    if (routeBounds && routeBounds.isValid()) {
      map.fitBounds(routeBounds, { padding: [60, 60], maxZoom: 13, animate: true, duration: 0.7 });
    }
  };

  const handleLocateMe = () => {
    if (userGpsLocation?.lat && userGpsLocation?.lng) {
      map.flyTo([userGpsLocation.lat, userGpsLocation.lng], 14, { duration: 0.75 });
    }
  };

  return (
    <div
      className={`absolute right-3 md:right-5 flex flex-col gap-2 pointer-events-auto transition-all duration-300 ${
        hasBottomBar ? 'bottom-[232px] md:bottom-20' : 'bottom-20'
      }`}
      style={{ zIndex: 1000 }}
    >
      {/* GPS & Fit Route Pill */}
      <div className={`rounded-2xl overflow-hidden flex flex-col ${shell}`}>
        {userGpsLocation && (
          <button
            type="button"
            onClick={handleLocateMe}
            className={`${btnCls} border-b ${divider}`}
            title="Center on My GPS Location"
            aria-label="Center on My GPS Location"
          >
            <Crosshair className="w-4 h-4 text-primary" />
          </button>
        )}
        {routeBounds && (
          <button
            type="button"
            onClick={handleFitRoute}
            className={btnCls}
            title="Fit Entire Route"
            aria-label="Fit Entire Route"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Smooth Zoom +/- Pill */}
      <div className={`rounded-2xl overflow-hidden flex flex-col ${shell}`}>
        <button
          type="button"
          onClick={() => map.zoomIn(1, { animate: true })}
          className={`${btnCls} border-b ${divider}`}
          title="Zoom In"
          aria-label="Zoom In"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => map.zoomOut(1, { animate: true })}
          className={btnCls}
          title="Zoom Out"
          aria-label="Zoom Out"
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * Google Maps–style Bottom-Left Map Layers Switcher
 * Lets user switch between Default, Satellite, Terrain, Clean Minimal, Traffic & 3D View.
 */
export function MapLayersControl({
  mapStyle,
  setMapStyle,
  showTraffic,
  setShowTraffic,
  is3dTilted,
  setIs3dTilted,
  isDark = false,
  hasBottomBar = false
}) {
  const [isOpen, setIsOpen] = useState(false);

  const activeView = MAP_VIEWS.find((v) => v.id === mapStyle) || MAP_VIEWS[0];
  const shell = isDark
    ? 'bg-[#0b0f19]/95 border border-[rgba(34,211,238,0.2)] text-[#e2e8f0] backdrop-blur-md shadow-hud'
    : 'bg-white/95 border border-surface-border text-ink backdrop-blur-md shadow-card-lg';

  return (
    <div
      className={`absolute left-3 md:left-4 pointer-events-auto font-sans transition-all duration-300 ${
        hasBottomBar ? 'bottom-[170px] md:bottom-5' : 'bottom-5'
      }`}
      style={{ zIndex: 9995 }}
    >
      {isOpen && (
        <div className={`mb-2.5 p-3 rounded-2xl w-60 space-y-2.5 animate-fade-up ${shell}`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
              Map Type
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className={`p-1 rounded-lg transition-colors cursor-pointer ${
                isDark ? 'text-[#94a3b8] hover:text-white hover:bg-white/10' : 'text-ink-tertiary hover:text-ink hover:bg-surface-subtle'
              }`}
              aria-label="Close Layers"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {MAP_VIEWS.map((view) => {
              const isSelected = mapStyle === view.id;
              const Icon = view.Icon;
              return (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => {
                    setMapStyle(view.id);
                    setIsOpen(false);
                  }}
                  className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                    isSelected
                      ? 'border-primary ring-2 ring-primary/20 bg-primary/5'
                      : isDark
                      ? 'border-[rgba(34,211,238,0.12)] bg-[#111827] hover:bg-[#1a2035]'
                      : 'border-surface-border bg-surface-muted/60 hover:bg-surface-subtle'
                  }`}
                >
                  <div className={`h-8 w-full rounded-lg bg-gradient-to-br ${view.previewBg} relative overflow-hidden flex items-center justify-center border border-black/5`}>
                    <Icon className={`w-4 h-4 ${view.id === 'satellite' ? 'text-white' : 'text-slate-700'}`} />
                    <span className={`absolute bottom-1 right-1 w-2 h-2 rounded-full ${view.previewAccent}`} />
                  </div>
                  <div>
                    <div className={`text-[11px] font-bold leading-tight ${isSelected ? 'text-primary' : ''}`}>
                      {view.label}
                    </div>
                    <div className="text-[9px] text-ink-secondary leading-tight truncate">
                      {view.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Map Details Toggles */}
          <div className={`pt-2 border-t flex items-center gap-1.5 ${isDark ? 'border-[rgba(34,211,238,0.12)]' : 'border-surface-border'}`}>
            <button
              type="button"
              onClick={() => setShowTraffic(!showTraffic)}
              className={`flex-1 py-1.5 px-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                showTraffic
                  ? 'bg-primary/15 text-primary border-primary/30'
                  : isDark
                  ? 'bg-[#111827] text-[#94a3b8] border-[rgba(34,211,238,0.12)]'
                  : 'bg-surface-muted text-ink-secondary border-surface-border'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Traffic</span>
            </button>

            <button
              type="button"
              onClick={() => setIs3dTilted(!is3dTilted)}
              className={`flex-1 py-1.5 px-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                is3dTilted
                  ? 'bg-primary/15 text-primary border-primary/30'
                  : isDark
                  ? 'bg-[#111827] text-[#94a3b8] border-[rgba(34,211,238,0.12)]'
                  : 'bg-surface-muted text-ink-secondary border-surface-border'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D Tilt</span>
            </button>
          </div>
        </div>
      )}

      {/* Compact Google Maps–style Layers Trigger Tile */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`p-1.5 pr-3 rounded-2xl flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer ${shell}`}
        title="Switch Map View (Default, Satellite, Terrain, Clean)"
      >
        <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${activeView.previewBg} flex items-center justify-center border border-black/10 shrink-0`}>
          <Layers className={`w-4 h-4 ${mapStyle === 'satellite' ? 'text-white' : 'text-slate-700'}`} />
        </div>
        <div className="text-left leading-tight">
          <div className="text-[11px] font-bold">Layers</div>
          <div className="text-[9px] text-ink-secondary font-medium">{activeView.label}</div>
        </div>
      </button>
    </div>
  );
}
