import { useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { COIMBATORE_CENTER } from '../utils/constants';

const MARKER_COLORS = {
  emergency: { color: '#DC2626', fillColor: '#EF4444' },
  ambulance: { color: '#1D4ED8', fillColor: '#3B82F6' },
  hospital: { color: '#15803D', fillColor: '#22C55E' },
  pin: { color: '#4338CA', fillColor: '#6366F1' },
};

function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (Array.isArray(center) && center.length === 2) {
      map.setView(center, map.getZoom());
    }
  }, [center, map]);
  return null;
}

function ClickPicker({ onPick }) {
  useMapEvents({
    click(e) {
      onPick?.([e.latlng.lng, e.latlng.lat]);
    },
  });
  return null;
}

/**
 * Reusable OpenStreetMap + React-Leaflet map component.
 * markers: [{ id, type: 'emergency'|'ambulance'|'hospital'|'pin', lat, lng, label, sublabel, simulated }]
 */
export default function MapPanel({
  center = COIMBATORE_CENTER,
  zoom = 12,
  height = 'h-72',
  markers = [],
  onPickLocation = null,
  simulatedBadge = true,
  title = '',
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {(title || simulatedBadge) && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-100 bg-slate-50/60">
          <span className="text-xs font-semibold text-slate-700">
            {title || 'Operational Map'}
          </span>
          {simulatedBadge && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              Demo / Simulated Coordinates
            </span>
          )}
        </div>
      )}

      <div className={`relative w-full ${height}`}>
        <MapContainer
          center={center}
          zoom={zoom}
          scrollWheelZoom={false}
          className="w-full h-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap center={center} />
          {onPickLocation && <ClickPicker onPick={onPickLocation} />}

          {markers.map((m) => {
            if (typeof m.lat !== 'number' || typeof m.lng !== 'number') return null;
            const palette = MARKER_COLORS[m.type] || MARKER_COLORS.emergency;
            return (
              <CircleMarker
                key={m.id || `${m.type}-${m.lat}-${m.lng}`}
                center={[m.lat, m.lng]}
                radius={m.type === 'emergency' ? 9 : 7}
                pathOptions={{
                  color: palette.color,
                  fillColor: palette.fillColor,
                  fillOpacity: 0.85,
                  weight: 2,
                }}
              >
                <Popup>
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-slate-900">{m.label}</p>
                    {m.sublabel && <p className="text-slate-600">{m.sublabel}</p>}
                    {m.simulated !== false && (
                      <p className="text-[10px] font-semibold text-amber-700">
                        Simulated Coordinate
                      </p>
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center gap-4 px-3.5 py-2 border-t border-slate-100 bg-slate-50/40 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
          Emergencies
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
          Ambulances
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          Hospitals
        </span>
        {onPickLocation && (
          <span className="ml-auto text-brand-700 font-medium">
            Click map to drop incident pin
          </span>
        )}
      </div>
    </div>
  );
}
