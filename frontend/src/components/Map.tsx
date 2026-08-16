'use client';
import { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const courierIcon = new L.Icon({
  iconUrl: 'https://cdn-icons-png.flaticon.com/512/3063/3063822.png',
  iconSize: [44, 44],
  iconAnchor: [22, 44],
  popupAnchor: [0, -44],
  className: 'courier-marker-anim' // for smooth css animation
});

const storeIcon = new L.Icon({
  iconUrl: 'https://cdn-icons-png.flaticon.com/512/3081/3081986.png',
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -40],
});

const customerIcon = new L.Icon({
  iconUrl: 'https://cdn-icons-png.flaticon.com/512/10041/10041793.png',
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -40],
});

interface MapProps {
  courierLocation: { lat: number; lng: number } | null;
  customerAddress?: string;
  onEtaCalculated?: (distanceText: string, durationText: string) => void;
}

const STORE_LOCATION = { lat: 38.417539, lng: 27.069450 };

function calculateHaversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function MapUpdater({ courierLocation, customerLocation, onEtaCalculated }: any) {
  const map = useMap();
  const lastCourierPos = useRef<{lat: number, lng: number} | null>(null);

  useEffect(() => {
    if (!courierLocation) return;

    // Bounds logic
    if (customerLocation) {
      const bounds = L.latLngBounds(
        [courierLocation.lat, courierLocation.lng],
        [customerLocation.lat, customerLocation.lng]
      );
      bounds.extend([STORE_LOCATION.lat, STORE_LOCATION.lng]);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });

      const dist = calculateHaversine(courierLocation.lat, courierLocation.lng, customerLocation.lat, customerLocation.lng);
      // avg speed 30km/h -> dist / 30 * 60 = dist * 2 mins
      let mins = Math.ceil(dist * 2.5);
      if (mins < 1) mins = 1;
      const distanceText = dist < 1 ? (dist * 1000).toFixed(0) + ' m' : dist.toFixed(1) + ' km';
      const durationText = mins + ' dk';
      if (onEtaCalculated) onEtaCalculated(distanceText, durationText);
    } else {
      map.setView([courierLocation.lat, courierLocation.lng], 15);
    }

    lastCourierPos.current = courierLocation;
  }, [courierLocation, customerLocation, map]);

  return null;
}

export default function TrackingMap({ courierLocation, customerAddress, onEtaCalculated }: MapProps) {
  const [customerLocation, setCustomerLocation] = useState<{lat: number, lng: number} | null>(null);

  useEffect(() => {
    if (customerAddress) {
       setCustomerLocation({
         lat: STORE_LOCATION.lat + 0.015,
         lng: STORE_LOCATION.lng + 0.015
       });
    }
  }, [customerAddress]);

  return (
    <>
      <style dangerouslySetInnerHTML={{__html: `
        .courier-marker-anim {
          transition: margin 1s linear; /* leaflet marker move anim */
        }
      `}} />
      <div style={{ height: '100%', width: '100%', borderRadius: '0', overflow: 'hidden' }}>
        <MapContainer
          center={courierLocation ? [courierLocation.lat, courierLocation.lng] : [STORE_LOCATION.lat, STORE_LOCATION.lng]}
          zoom={14}
          style={{ height: '100%', width: '100%', zIndex: 1 }}
        >
          <TileLayer
            attribution='&copy; OpenStreetMap'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />

          <Marker position={[STORE_LOCATION.lat, STORE_LOCATION.lng]} icon={storeIcon}>
            <Popup>Midyevim Şubesi</Popup>
          </Marker>

          {customerLocation && (
            <Marker position={[customerLocation.lat, customerLocation.lng]} icon={customerIcon}>
              <Popup>Teslimat Adresi</Popup>
            </Marker>
          )}

          {courierLocation && (
            <Marker position={[courierLocation.lat, courierLocation.lng]} icon={courierIcon}>
              <Popup>Kuryeniz burada</Popup>
            </Marker>
          )}

          {courierLocation && customerLocation && (
            <Polyline
              positions={[
                [courierLocation.lat, courierLocation.lng],
                [customerLocation.lat, customerLocation.lng]
              ]}
              pathOptions={{ color: '#0ea5e9', weight: 4, dashArray: '10, 10' }}
            />
          )}

          <MapUpdater
            courierLocation={courierLocation}
            customerLocation={customerLocation}
            onEtaCalculated={onEtaCalculated}
          />
        </MapContainer>
      </div>
    </>
  );
}
