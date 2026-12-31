const isGoogleMapsHost = (hostname) =>
  hostname === "maps.app.goo.gl" ||
  hostname === "goo.gl" ||
  hostname === "google.com" ||
  hostname.endsWith(".google.com");

const coordinateQueryPattern =
  /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;

const getCoordinates = (url) => {
  const match =
    url.href.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ||
    url.href.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);

  if (match) return [match[1], match[2]];

  const query = url.searchParams.get("q") || url.searchParams.get("query") || "";
  const queryMatch = query.match(coordinateQueryPattern);
  return queryMatch ? [queryMatch[1], queryMatch[2]] : null;
};

const getPlaceQuery = (url) => {
  const query = url.searchParams.get("q") || url.searchParams.get("query");
  if (query && !coordinateQueryPattern.test(query)) {
    return query.trim();
  }

  const pathMatch = url.pathname.match(/\/maps\/(?:place|search)\/([^/]+)/i);
  if (!pathMatch) return null;

  return decodeURIComponent(pathMatch[1].replace(/\+/g, " ")).trim();
};

const isValidCoordinates = (coordinates) => {
  if (!coordinates) return false;
  const latitude = Number(coordinates[0]);
  const longitude = Number(coordinates[1]);
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
};

export const getGoogleMapsAddress = (value) => {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value.trim());
    if (!/^https?:$/.test(url.protocol) || !isGoogleMapsHost(url.hostname)) {
      return null;
    }
    return getPlaceQuery(url);
  } catch {
    return null;
  }
};

export const getGoogleMapsEmbedUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value.trim());
    if (
      !/^https?:$/.test(url.protocol) ||
      !isGoogleMapsHost(url.hostname)
    ) {
      return null;
    }

    if (
      url.pathname.startsWith("/maps/embed") &&
      (url.searchParams.has("pb") || url.searchParams.has("key"))
    ) {
      url.protocol = "https:";
      return url.toString();
    }

    const coordinates = getCoordinates(url);
    const query = isValidCoordinates(coordinates)
      ? `${coordinates[0]},${coordinates[1]}`
      : getPlaceQuery(url);
    if (!query) return null;

    const embedUrl = new URL("https://www.google.com/maps");
    embedUrl.searchParams.set("output", "embed");
    embedUrl.searchParams.set("q", query);
    return embedUrl.toString();
  } catch {
    return null;
  }
};
