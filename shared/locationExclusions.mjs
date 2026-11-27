function normalize(value) {
  return String(value || "").trim().toUpperCase().replace(/[.,]/g, "").replace(/\s+/g, " ");
}

export function isExcludedTopLocation({ address, city, callType } = {}) {
  if (normalize(callType) === "STATION RESPONSE") return true;
  const town = normalize(city);
  const rockvilleOrUnknown = !town || town === "UNKNOWN" || town === "ROCKVILLE";
  // This public block address represents a reporting station, not an incident hot spot.
  return rockvilleOrUnknown && /^0*1 (?:BLK |BLOCK |BLOCK OF )?W(?:EST)? MONTGOMERY (?:AVE|AVENUE)$/.test(normalize(address));
}
