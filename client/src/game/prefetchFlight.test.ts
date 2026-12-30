// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('prefetchFlight', () => {
  const fetched = vi.fn<(url: string) => Promise<Response>>(() => Promise.resolve(new Response()));
  /** A fresh copy each time, because the module remembers that it has begun. */
  const load = async () => (await import('./prefetchFlight')).prefetchFlight;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    fetched.mockClear();
    vi.stubGlobal('fetch', fetched);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('downloads the pictures of the battle after a while, and only once', async () => {
    const prefetchFlight = await load();
    const callOff = prefetchFlight();
    vi.advanceTimersByTime(3000);
    expect(fetched).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    const urls = fetched.mock.calls.map(([url]) => url);
    expect(urls).toContain('/assets/combat/ironclad.webp');
    expect(new Set(urls).size).toBe(urls.length);

    callOff();
    prefetchFlight();
    vi.advanceTimersByTime(20_000);
    expect(fetched).toHaveBeenCalledTimes(urls.length);
  });

  it('downloads nothing if the flight starts first, and tries again later', async () => {
    const prefetchFlight = await load();
    prefetchFlight()();
    vi.advanceTimersByTime(20_000);
    expect(fetched).not.toHaveBeenCalled();
    prefetchFlight();
    vi.advanceTimersByTime(20_000);
    expect(fetched).toHaveBeenCalled();
  });

  it('downloads nothing for visitors who save data', async () => {
    vi.stubGlobal('navigator', { connection: { saveData: true } });
    (await load())();
    vi.advanceTimersByTime(20_000);
    expect(fetched).not.toHaveBeenCalled();
  });
});
