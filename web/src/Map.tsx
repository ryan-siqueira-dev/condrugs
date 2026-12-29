import {
  MapContainer,
  TileLayer,
  CircleMarker,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
type Point = [number, number];
function Picker({ change }: { change: (p: Point) => void }) {
  useMapEvents({ click: ({ latlng }) => change([latlng.lat, latlng.lng]) });
  return null;
}
export default function MapView({
  point,
  change,
}: {
  point?: Point;
  change?: (p: Point) => void;
}) {
  return (
    <MapContainer
      className="location-map"
      center={point ?? [-14, -51]}
      zoom={point ? 14 : 3}
      scrollWheelZoom={false}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
      />
      {point && (
        <CircleMarker
          center={point}
          radius={8}
          pathOptions={{ color: "white", fillColor: "#007aff", fillOpacity: 1 }}
        />
      )}
      {change && <Picker change={change} />}
    </MapContainer>
  );
}
