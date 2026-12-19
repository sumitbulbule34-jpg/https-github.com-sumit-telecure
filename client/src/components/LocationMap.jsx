import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, MapPin } from 'lucide-react';
import { KARNATAKA_PRESETS } from '../utils/constants';
import { useLanguage } from '../i18n/LanguageContext';

function createMarkerIcon(color, labelChar) {
  return L.divIcon({
    className: 'telecure-custom-marker',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#ffffff;font-size:11px;font-weight:700;">${labelChar}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14]
  });
}

const MARKER_ICONS = {
  patient: createMarkerIcon('#DC2626', 'P'),
  current: createMarkerIcon('#16A34A', '•'),
  doctor: createMarkerIcon('#0F4C5C', 'D'),
  ambulance: createMarkerIcon('#F59E0B', 'A')
};

function MapController({ center, markers }) {
  const map = useMap();

  useEffect(() => {
    if (markers && markers.length > 1) {
      const valid = markers.filter(
        (m) => typeof m.lat === 'number' && typeof m.lng === 'number'
      );
      if (valid.length > 1) {
        const bounds = L.latLngBounds(valid.map((m) => [m.lat, m.lng]));
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14, animate: false });
        return;
      }
    }
    if (typeof center?.[0] === 'number' && typeof center?.[1] === 'number') {
      map.setView(center, map.getZoom(), { animate: false });
    }
  }, [center, markers, map]);

  return null;
}

function InteractivePin({ position, interactive, onChange }) {
  const markerRef = useRef(null);
  const { t } = useLanguage();

  useMapEvents({
    click(e) {
      if (!interactive || !onChange) return;
      onChange({
        lat: Number(e.latlng.lat.toFixed(5)),
        lng: Number(e.latlng.lng.toFixed(5)),
        address: `${t('pinnedLocation')} (${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)})`
      });
    }
  });

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (!marker || !onChange) return;
        const pos = marker.getLatLng();
        onChange({
          lat: Number(pos.lat.toFixed(5)),
          lng: Number(pos.lng.toFixed(5)),
          address: `${t('pinnedLocation')} (${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)})`
        });
      }
    }),
    [onChange, t]
  );

  return (
    <Marker
      draggable={interactive}
      eventHandlers={interactive ? eventHandlers : undefined}
      position={position}
      ref={markerRef}
      icon={MARKER_ICONS.patient}
    >
      <Popup>
        <div className="text-xs font-semibold">{t('patientSosLocation')}</div>
        {interactive && (
          <div className="text-[11px] text-slate-500">{t('dragMarkerInstruction')}</div>
        )}
      </Popup>
    </Marker>
  );
}

export default function LocationMap({
  location,
  onChange,
  interactive = true,
  heightClass = 'h-60',
  secondaryMarker = null,
  markers = null,
  showLegend = true
}) {
  const { t } = useLanguage();
  const [gpsError, setGpsError] = useState('');
  const lat = location?.lat ?? 13.1007;
  const lng = location?.lng ?? 77.5963;

  const handleLocationChange = (nextLocation) => {
    setGpsError('');
    onChange?.(nextLocation);
  };

  const combinedMarkers = useMemo(() => {
    if (Array.isArray(markers) && markers.length > 0) {
      return markers;
    }
    const list = [
      {
        id: 'primary-patient',
        lat,
        lng,
        type: 'patient',
        label: location?.address || t('patientLocation')
      }
    ];
    if (secondaryMarker && typeof secondaryMarker.lat === 'number') {
      list.push({
        id: 'secondary-unit',
        lat: secondaryMarker.lat,
        lng: secondaryMarker.lng,
        type: secondaryMarker.type || 'ambulance',
        label: secondaryMarker.label || t('responder')
      });
    }
    return list;
  }, [markers, lat, lng, location?.address, secondaryMarker, t]);

  const handleUseGps = () => {
    setGpsError('');
    if (!navigator.geolocation) {
      setGpsError(t('gpsUnavailable'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        handleLocationChange({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          address: `${t('gpsLocation')} (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        });
      },
      () => {
        setGpsError(t('gpsUnavailable'));
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  return (
    <div className="space-y-3">
      {interactive && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseGps}
            className="min-h-[42px] px-3.5 py-2 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition"
          >
            <Crosshair className="w-4 h-4" />
            {t('useGps')}
          </button>

          {KARNATAKA_PRESETS.map((preset) => {
            const active =
              Math.abs(lat - preset.lat) < 0.002 && Math.abs(lng - preset.lng) < 0.002;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() =>
                  handleLocationChange({ lat: preset.lat, lng: preset.lng, address: preset.address })
                }
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 border transition ${
                  active
                    ? 'bg-teal-50 border-[#0F4C5C] text-[#0F4C5C]'
                    : 'bg-white border-[#E2E8F0] text-slate-700 hover:bg-slate-50'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 text-[#DC2626]" />
                {t(preset.key)}
              </button>
            );
          })}
          {gpsError && (
            <p className="basis-full text-xs font-medium text-red-700" role="alert">
              {gpsError}
            </p>
          )}
        </div>
      )}

      <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-[#E2E8F0] bg-slate-100`}>
        <MapContainer center={[lat, lng]} zoom={12} className="w-full h-full">
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapController center={[lat, lng]} markers={combinedMarkers} />

          {interactive ? (
            <InteractivePin
              position={[lat, lng]}
              interactive
              onChange={handleLocationChange}
            />
          ) : (
            combinedMarkers.map((m, idx) => (
              <Marker
                key={m.id || idx}
                position={[m.lat, m.lng]}
                icon={MARKER_ICONS[m.type] || MARKER_ICONS.patient}
              >
                <Popup>
                  <div className="text-xs font-semibold text-slate-900">{m.label}</div>
                  {m.sublabel && <div className="text-[11px] text-slate-600 mt-0.5">{m.sublabel}</div>}
                </Popup>
              </Marker>
            ))
          )}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
        {interactive && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#0F4C5C] shrink-0" />
            <span>
              {location?.address || t('ruralKarnataka')} ({lat.toFixed(4)}, {lng.toFixed(4)}) —{' '}
              {t('dragPinOrTapMap')}
            </span>
          </span>
        )}
        {showLegend && (
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#64748B]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> {t('mapPatient')}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0F4C5C]" /> {t('mapDoctor')}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" /> {t('mapAmbulance')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
