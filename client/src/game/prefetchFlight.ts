import { BACKDROP_ASSETS, FLIGHT_ASSETS } from './config/assets';

/** Milliseconds after which the landing page and its aircraft are certainly there. */
const DELAY = 4000;

/** Once per visit is enough. After that the browser has the files in its cache. */
let begun = false;

/**
 * Downloads the pictures of the battle while the visitor still looks around, so the first
 * flight starts sooner. Returns a function that calls it off.
 */
export function prefetchFlight(): () => void {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (begun || connection?.saveData) return () => undefined;
  const timer = window.setTimeout(() => {
    begun = true;
    const present = new Set(BACKDROP_ASSETS.map(({ path }) => path));
    for (const { path } of FLIGHT_ASSETS) {
      if (present.has(path)) continue;
      fetch(import.meta.env.BASE_URL + path, { priority: 'low' })
        // Only a picture that was read to its end stays in the cache.
        .then((response) => response.arrayBuffer())
        // Not important. The game loads it again and reports a problem if there is one.
        .catch(() => undefined);
    }
  }, DELAY);
  // Downloads that are already running go on, because the flight needs the same files next.
  return () => window.clearTimeout(timer);
}
