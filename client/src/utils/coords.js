// client/src/utils/coords.js
// Latitude / longitude inputs on the profile pages.

/** A real map position? (numbers in range, not empty / NaN) */
export function isValidLatLng(lat, lng) {
  if (lat === "" || lat == null || lng === "" || lng == null) return false;
  const a = Number(String(lat).trim());
  const b = Number(String(lng).trim());
  return (
    Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180
  );
}

/**
 * Change of a latitude / longitude field. When a whole "13.0845, 77.5526" pair is
 * pasted (Google Maps copies it like that) into either box, it fills both boxes.
 * Returns the fields to update.
 */
export function coordChange(name, value, latKey = "companyLatitude", lngKey = "companyLongitude") {
  if (name !== latKey && name !== lngKey) return { [name]: value };
  const parts = String(value)
    .replace(/[()°]/g, " ")
    .split(/[,\s;]+/)
    .filter(Boolean);
  if (parts.length === 2 && parts.every((p) => Number.isFinite(Number(p)))) {
    return { [latKey]: parts[0], [lngKey]: parts[1] };
  }
  // Pair pasted next to a number that was already in the box ("77.5526" + "13.08, 77.55"):
  // take the "lat, long" at the end of the text
  if (String(value).includes(",")) {
    const m = String(value).match(
      /(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?\s*$/,
    );
    if (m && isValidLatLng(m[1], m[2])) return { [latKey]: m[1], [lngKey]: m[2] };
  }
  // Single box: keep only what a coordinate can contain
  return { [name]: String(value).replace(/[^0-9.\-]/g, "") };
}
