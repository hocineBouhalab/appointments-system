/**
 * Service to manage and sync server time to avoid relying on user device time.
 * Uses HTTP Date header from basic fetch requests to calculate an offset.
 */

let timeOffsetMs = 0;
let isInitialized = false;

/**
 * Initializes the server time offset by fetching from a reliable endpoint.
 * This should be called once when the booking app loads.
 */
export const initServerTime = async () => {
  if (isInitialized) return;
  
  try {
    // Fetch a tiny, cache-busting request to the current domain to get the HTTP Date header
    const startTime = Date.now();
    const response = await fetch(window.location.origin + '/?_t=' + startTime, { 
      method: 'HEAD',
      cache: 'no-store'
    });
    
    const dateHeader = response.headers.get('Date');
    
    if (dateHeader) {
      const serverTime = new Date(dateHeader).getTime();
      const endTime = Date.now();
      // Estimate the exact server time by accounting for half the network latency
      const estimatedServerTime = serverTime + ((endTime - startTime) / 2);
      
      // Calculate offset: serverTime - deviceTime
      timeOffsetMs = estimatedServerTime - endTime;
      isInitialized = true;
      console.log('Server time offset initialized:', timeOffsetMs, 'ms');
    }
  } catch (error) {
    console.warn('Failed to fetch server time, falling back to device time.', error);
    // If it fails, offset remains 0, falling back to device time
  }
};

/**
 * Returns a new Date object adjusted to the server's estimated time.
 * If initialization failed or hasn't happened, returns standard new Date().
 */
export const getServerNow = () => {
  return new Date(Date.now() + timeOffsetMs);
};

/**
 * Returns the current adjusted server date as a string in 'YYYY-MM-DD' format.
 */
export const getServerTodayStr = () => {
  const now = getServerNow();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

/**
 * Exposes the raw offset in milliseconds if needed
 */
export const getServerTimeOffset = () => timeOffsetMs;

export const getTimezoneForCountry = (country) => {
  const map = {
    SA: "Asia/Riyadh",
    AE: "Asia/Dubai",
    KW: "Asia/Kuwait",
    QA: "Asia/Qatar",
    BH: "Asia/Bahrain",
    OM: "Asia/Muscat",
    EG: "Africa/Cairo",
  };
  return map[String(country || "").toUpperCase()] || "Asia/Riyadh";
};

export const getNowInTimezone = (timeZone = "Asia/Riyadh") => {
  try {
    const dtf = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const parts = dtf.formatToParts(getServerNow()).reduce((acc, part) => {
      if (part.type !== "literal") acc[part.type] = part.value;
      return acc;
    }, {});
    return new Date(
      `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`,
    );
  } catch {
    return getServerNow();
  }
};

export const getSalonTodayStr = (country) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: getTimezoneForCountry(country),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(getServerNow()).reduce((acc, part) => {
    if (part.type !== "literal") acc[part.type] = part.value;
    return acc;
  }, {});
  return `${parts.year}-${parts.month}-${parts.day}`;
};
