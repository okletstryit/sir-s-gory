export function geoAnchorId(lat: number, lng: number) {
  return `geo:${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function openStreetMapPointUrl(lat: number, lng: number) {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=14/${lat}/${lng}`;
}
