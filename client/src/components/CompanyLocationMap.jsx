//client/src/components/CompanyLocationMap.jsx

import React from "react";
import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { isValidLatLng } from "../utils/coords";

// Fix default marker icon issue
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// Move the map when the coordinates change (MapContainer only uses its first center)
function Recenter({ position }) {
  const map = useMap();
  useEffect(() => {
    map.setView(position, map.getZoom());
  }, [map, position[0], position[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function CompanyLocationMap({
  latitude,
  longitude,
  companyName,
}) {
  // Prevent crash if values are empty or not a real position (e.g. a pasted "lat, long")
  if (!isValidLatLng(latitude, longitude)) {
    return (
      <div className="p-4 border rounded-xl text-gray-500">
        {latitude || longitude
          ? "Enter a valid latitude (-90 to 90) and longitude (-180 to 180) to see the map"
          : "Location not available"}
      </div>
    );
  }

  const position = [Number(latitude), Number(longitude)];

  return (
    <div className="w-full h-[400px] rounded-2xl overflow-hidden border">
      <MapContainer
        center={position}
        zoom={15}
        scrollWheelZoom={false}
        className="w-full h-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <Recenter position={position} />
        <Marker position={position}>
          <Popup>
            <div>
              <strong>
                {companyName || "Company Name"}
              </strong>

              <br />

              Latitude: {latitude}

              <br />

              Longitude: {longitude}
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}