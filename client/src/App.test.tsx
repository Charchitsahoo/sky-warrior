// @vitest-environment happy-dom
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createGame } from './game/createGame';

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

    await click(find('a', 'Play now'));
    await until(() => text().includes('Aircraft hangar'));

    await press('Escape');
    await until(() => host.querySelector('h1')?.textContent === 'Rule the skies.');
    expect(createGameMock).toHaveBeenCalledTimes(1);
  });

  it('moves through the menu with the arrow keys and wraps around', async () => {
    await openAt('#/menu');
    const active = (): string | undefined =>
      host.querySelector('.is-active .menu-list__label')?.textContent;
    expect(active()).toBe('Campaign');

    await press('ArrowDown');
    expect(active()).toBe('Endless survival');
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
