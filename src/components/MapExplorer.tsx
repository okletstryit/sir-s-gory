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
  anchorId?: string;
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
  actionLabel = "Читать историю →",
}: {
  points: MapPoint[];
  note?: string;
  ariaLabel?: string;
  actionLabel?: string;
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
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 18,
      },
    ).addTo(map);

    const bounds: [number, number][] = [];
    const markersByAnchor = new Map<string, L.Marker>();
    let activeMarker: L.Marker | undefined;
    let pendingPopupOpen: (() => void) | undefined;

    const activateMarker = (marker: L.Marker) => {
      activeMarker?.getElement()?.classList.remove("route-marker-wrap--active");
      activeMarker = marker;
      marker.getElement()?.classList.add("route-marker-wrap--active");

      const targetZoom = Math.max(map.getZoom(), 15);
      const target = marker.getLatLng();
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const alreadyFocused = map.getZoom() === targetZoom && map.getCenter().equals(target);

      if (pendingPopupOpen) {
        map.off("moveend", pendingPopupOpen);
        pendingPopupOpen = undefined;
      }

      if (reduceMotion || alreadyFocused) {
        map.setView(marker.getLatLng(), targetZoom);
        marker.openPopup();
      } else {
        pendingPopupOpen = () => {
          pendingPopupOpen = undefined;
          if (activeMarker === marker) marker.openPopup();
        };
        map.once("moveend", pendingPopupOpen);
        map.flyTo(target, targetZoom, { duration: 0.65 });
      }
    };

    const activateMarkerFromHash = () => {
      const anchorId = decodeURIComponent(window.location.hash.slice(1));
      const marker = markersByAnchor.get(anchorId);
      if (marker) activateMarker(marker);
    };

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
      const externalLinkAttributes = /^(?:https?:)?\/\//.test(point.url)
        ? ' target="_blank" rel="noreferrer"'
        : "";

      const marker = L.marker([point.lat, point.lng], { icon })
        .addTo(map)
        .bindPopup(`
          <article class="map-popup">
            ${image}
            <div>
              <span>${escapeHtml(point.country)} · ${escapeHtml(point.date)}</span>
              <h3>${escapeHtml(point.title)}</h3>
              <p>${escapeHtml(point.label)}</p>
              <a href="${escapeHtml(point.url)}"${externalLinkAttributes}>${escapeHtml(actionLabel)}</a>
            </div>
          </article>
        `, { maxWidth: 310, minWidth: 250 });

      if (point.anchorId) markersByAnchor.set(point.anchorId, marker);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [38, 38] });
    }

    const handleHashChange = () => activateMarkerFromHash();
    const handleCoordinateLinkClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const link = target.closest<HTMLAnchorElement>("a.geo-coordinate-link, a[data-map-point]");
      const anchorId = link?.hash ? decodeURIComponent(link.hash.slice(1)) : "";
      const marker = markersByAnchor.get(anchorId);
      if (marker) window.setTimeout(() => activateMarker(marker), 0);
    };

    window.addEventListener("hashchange", handleHashChange);
    document.addEventListener("click", handleCoordinateLinkClick);
    activateMarkerFromHash();

    return () => {
      if (pendingPopupOpen) map.off("moveend", pendingPopupOpen);
      window.removeEventListener("hashchange", handleHashChange);
      document.removeEventListener("click", handleCoordinateLinkClick);
      map.remove();
    };
  }, [actionLabel, points]);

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
