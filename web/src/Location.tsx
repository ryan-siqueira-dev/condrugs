import { lazy, Suspense, useState } from "react";
import { MapPin, LocateFixed } from "lucide-react";
import type { Experience } from "./store";
const MapView = lazy(() => import("./Map"));
export type Place = Pick<Experience, "location" | "coordinates">;
export function Location({
  place,
  onChange,
}: {
  place: Place;
  onChange?: (v: Place) => void;
}) {
  const [show, toggle] = useState(false),
    [failed, error] = useState(false);
  const point = place.coordinates;
  return (
    <>
      <section>
        {onChange ? (
          <>
            <label>
              Local
              <input
                placeholder="Nome do local"
                value={place.location ?? ""}
                onChange={(e) => onChange({ location: e.target.value })}
              />
            </label>
            <button
              type="button"
              className="row link"
              onClick={() => {
                error(false);
                if (point) return onChange({ coordinates: undefined });
                if (!navigator.geolocation) return error(true);
                navigator.geolocation.getCurrentPosition(
                  ({ coords }) => {
                    toggle(false);
                    onChange({
                      coordinates: [coords.latitude, coords.longitude],
                    });
                  },
                  () => error(true),
                );
              }}
            >
              <LocateFixed size={18} />
              {point ? "Remover coordenadas" : "Usar localização atual"}
            </button>
          </>
        ) : (
          place.location && <div className="row">{place.location}</div>
        )}
        {point && (
          <div className="row">
            <small>{point.join(", ")}</small>
          </div>
        )}
        <button
          type="button"
          className="row link"
          onClick={() => toggle(!show)}
        >
          <MapPin size={18} />
          {show ? "Fechar mapa" : "Abrir mapa online"}
        </button>
        {show && (
          <Suspense fallback={<p>Carregando mapa…</p>}>
            <MapView
              point={point}
              change={
                onChange ? (p) => onChange({ coordinates: p }) : undefined
              }
            />
          </Suspense>
        )}
      </section>
      {failed && (
        <p role="alert">Localização indisponível. Você pode digitar o local.</p>
      )}
      <p>
        {show
          ? onChange
            ? "Toque no mapa para marcar o local."
            : ""
          : "Abrir o mapa solicita imagens da região ao OpenStreetMap."}
      </p>
    </>
  );
}
