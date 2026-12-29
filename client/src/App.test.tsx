// @vitest-environment happy-dom
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createGame } from './game/createGame';
import type { FlightLink } from './game/FlightLink';

// As in GameScreen.test.tsx, the engine is replaced. These tests cover the interface.
vi.mock('./game/createGame', () => ({ createGame: vi.fn() }));

const createGameMock = vi.mocked(createGame);
const destroy = vi.fn();
let host: HTMLDivElement;
let root: Root;

const text = (): string => host.textContent;

/** Lets React work in short steps until `check` is true. */
async function until(check: () => unknown): Promise<void> {
  for (let i = 0; i < 100 && !check(); i++) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  }
  expect(check()).toBeTruthy();
}

function find(selector: string, label: string): HTMLElement {
  const found = [...host.querySelectorAll<HTMLElement>(selector)].find((element) =>
    (element.getAttribute('aria-label') ?? element.textContent).startsWith(label),
  );
  if (!found) throw new Error(`No ${selector} called "${label}"`);
  return found;
}

const press = (key: string): Promise<void> =>
  act(async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });

const pressCode = (code: string): Promise<void> =>
  act(async () => {
    (document.activeElement ?? window).dispatchEvent(
      new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }),
    );
  });

const click = (element: HTMLElement): Promise<void> => act(async () => element.click());

async function openAt(hash: string): Promise<void> {
  window.location.hash = hash;
  await act(async () => root.render(<App />));
  await until(() => createGameMock.mock.lastCall);
  await act(async () => createGameMock.mock.lastCall?.[1].emit('ready'));
}

// The test browser has no real animations. Screens change at once instead.
MotionGlobalConfig.skipAnimations = true;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  createGameMock.mockReset();
  createGameMock.mockReturnValue({ destroy } as unknown as ReturnType<typeof createGame>);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('goes from the landing page to the menu and back without restarting the engine', async () => {
    await openAt('#/');
    expect(host.querySelector('h1')?.textContent).toBe('Rule the skies.');

    await click(find('a', 'Main menu'));
    await until(() => text().includes('Aircraft hangar'));

    await press('Escape');
    await until(() => host.querySelector('h1')?.textContent === 'Rule the skies.');
    expect(createGameMock).toHaveBeenCalledTimes(1);
  });

  it('moves through the menu with the arrow keys and wraps around', async () => {
    await openAt('#/menu');
    const active = (): string | undefined =>
      host.querySelector('.is-active .menu-list__label')?.textContent;
    expect(active()).toBe('Free flight');

    await press('ArrowDown');
    expect(active()).toBe('Campaign');
    await press('ArrowUp');
    await press('ArrowUp');
    expect(active()).toBe('Settings');
  });

  it.each(['Campaign', 'Endless survival', 'Aircraft hangar', 'Multiplayer'])(
    'says that %s is not ready yet',
    async (name) => {
      await openAt('#/menu');
      await click(find('.menu-list a', name));
      await until(() => host.querySelector('.panel h2')?.textContent === name);
      expect(host.querySelector('.upcoming__status')?.textContent).toBe('Coming soon');
    },
  );

  it('keeps settings while the app runs, and stores nothing in the browser', async () => {
    await openAt('#/menu/settings');
    await click(find('[role="switch"]', 'Sound'));
    await click(find('.choice label', 'Performance'));
    await press('Escape');
    await until(() => host.querySelector('.menu-list'));
    expect(find('.icon-button', 'Turn sound off')).toBeTruthy();

    await click(find('.menu-list a', 'Settings'));
    await until(() => host.querySelector('.settings'));
    expect(find('[role="switch"]', 'Sound').getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector<HTMLInputElement>('[value="performance"]')?.checked).toBe(true);
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });

  it('shows the error screen when a required file is missing', async () => {
    window.location.hash = '#/';
    await act(async () => root.render(<App />));
    await until(() => createGameMock.mock.lastCall);
    await act(async () =>
      createGameMock.mock.lastCall?.[1].emit('error', { kind: 'assets', detail: 'cirrus.webp' }),
    );
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('cirrus.webp');
  });
});

describe('Free flight', () => {
  /** The link to the scene that the interface passed to the engine. */
  const link = (): FlightLink => {
    const profile = createGameMock.mock.lastCall?.[2];
    if (profile?.kind !== 'flight') throw new Error('No flight has started');
    return profile.link;
  };
  const dialog = (): Element | null => host.querySelector('[role="dialog"]');

  it.each([
    ['#/', 'Play now'],
    ['#/menu', 'Free flight'],
  ])('starts from %s with "%s"', async (hash, label) => {
    await openAt(hash);
    await click(find('a', label));
    await until(() => createGameMock.mock.calls.length === 2);
    await act(async () => createGameMock.mock.lastCall?.[1].emit('ready'));
    expect(host.querySelector('h1')?.textContent).toBe('Free flight');
    expect(document.activeElement).toBe(host.querySelector('main'));
  });

  it('shows what the scene reports', async () => {
    await openAt('#/play');
    link().report({ speedKmh: 1012.4, altitudeFeet: 25_004, hull: 0.4, score: 1250 });
    const readouts = [...host.querySelectorAll('.tape__readout')].map((e) => e.textContent);
    expect(readouts).toEqual(['1,012', '25,000']);
    expect(text()).toContain('40%');
    expect(text()).toContain('001250');
  });

  it('pauses and resumes with Escape, P and the buttons', async () => {
    await openAt('#/play');
    for (const key of ['Escape', 'KeyP']) {
      await pressCode(key);
      expect(link().paused).toBe(true);
      expect(document.activeElement?.textContent).toBe('Resume');
      await pressCode(key);
      expect(link().paused).toBe(false);
      expect(dialog()).toBeNull();
    }
    await click(find('button', 'Pause'));
    expect(link().paused).toBe(true);
    await click(find('button', 'Resume'));
    expect(link().paused).toBe(false);
  });

  it('pauses when the player looks away, and stays paused', async () => {
    await openAt('#/play');
    await act(async () => window.dispatchEvent(new Event('blur')));
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(dialog()).not.toBeNull();
  });

  it('restarts the flight without starting the engine again', async () => {
    await openAt('#/play');
    await pressCode('Escape');
    await click(find('button', 'Restart'));
    expect(link().flightNumber).toBe(2);
    expect(link().paused).toBe(false);
    expect(dialog()).toBeNull();
    expect(createGameMock).toHaveBeenCalledTimes(1);
  });

  it('moves through the pause menu with the keyboard and switches the sound', async () => {
    await openAt('#/play');
    await pressCode('Escape');
    await pressCode('ArrowDown');
    await pressCode('ArrowDown');
    const sound = document.activeElement;
    expect(sound?.getAttribute('aria-checked')).toBe('false');
    await click(sound as HTMLElement);
    expect(sound?.getAttribute('aria-checked')).toBe('true');
    await pressCode('ArrowUp');
    await pressCode('ArrowUp');
    await pressCode('KeyW');
    expect(document.activeElement?.textContent).toBe('Main menu');
  });

  it('returns to the main menu and removes the game', async () => {
    destroy.mockClear();
    await openAt('#/play');
    await pressCode('Escape');
    await click(find('button', 'Main menu'));
    await until(() => createGameMock.mock.lastCall?.[2].kind === 'backdrop');
    expect(destroy).toHaveBeenCalledTimes(1);
    await act(async () => createGameMock.mock.lastCall?.[1].emit('ready'));
    await until(() => host.querySelector('.menu-list'));
  });
});
