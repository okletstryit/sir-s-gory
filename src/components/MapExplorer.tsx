import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapPoint = {
  lat: number;
  lng: number;
  label: string;
  postId: string;
  title: string;
  date: string;
  country: string;
  image?: string;
  url: string;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export default function MapExplorer({
  points,
  note,
  ariaLabel = "Карта геопозиций из архива канала",
}: {
  points: MapPoint[];
  note?: string;
  ariaLabel?: string;
}) {
  const mapElement = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mapElement.current) return;

    const map = L.map(mapElement.current, {
      zoomControl: false,
      scrollWheelZoom: false,
    }).setView([42.67, 19.05], 8);

    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution: "© OpenStreetMap",
        maxZoom: 18,
      },
    ).addTo(map);

    const bounds: [number, number][] = [];
    points.forEach((point, index) => {
      bounds.push([point.lat, point.lng]);
      const icon = L.divIcon({
        className: "route-marker-wrap",
        html: `<span class="route-marker"><b>${String(index + 1).padStart(2, "0")}</b></span>`,
        iconSize: [42, 42],
        iconAnchor: [21, 21],
        popupAnchor: [0, -18],
      });

      const image = point.image
        ? `<img src="${escapeHtml(point.image)}" alt="">`
        : "";

      L.marker([point.lat, point.lng], { icon })
        .addTo(map)
        .bindPopup(`
          <article class="map-popup">
            ${image}
            <div>
              <span>${escapeHtml(point.country)} · ${escapeHtml(point.date)}</span>
              <h3>${escapeHtml(point.title)}</h3>
              <p>${escapeHtml(point.label)}</p>
              <a href="${escapeHtml(point.url)}">Читать историю →</a>
            </div>
          </article>
        `, { maxWidth: 310, minWidth: 250 });
    });

    if (bounds.length) {
      map.fitBounds(bounds, { padding: [38, 38] });
    }

    return () => {
      map.remove();
    };
  }, [points]);

  return (
    <div className="map-shell">
      <div ref={mapElement} className="map-canvas" aria-label={ariaLabel} />
      <div className="map-compass" aria-hidden="true">
        <span>N</span>
        <svg viewBox="0 0 40 40">
          <path d="M20 4 26 22 20 19 14 22Z" />
          <path d="M20 36 14 18 20 21 26 18Z" />
        </svg>
      </div>
      <div className="map-note">{note ?? `${points.length} точек из архива`}</div>
    </div>
  );
}
