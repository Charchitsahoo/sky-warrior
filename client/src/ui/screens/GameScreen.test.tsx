// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '../../game/createGame';
import type { GameEventBus } from '../../game/events/GameEventBus';
import { GameScreen } from './GameScreen';

// The real engine needs a real browser, so these tests replace it and check the
// logic around it. Rendering itself is checked by hand in a browser.
vi.mock('../../game/createGame', () => ({ createGame: vi.fn() }));

const createGameMock = vi.mocked(createGame);
const destroy = vi.fn();
let host: HTMLDivElement;
let root: Root;

function currentBus(): GameEventBus {
  const call = createGameMock.mock.lastCall;
  if (!call) throw new Error('The game was not created');
  return call[1];
}

async function render(): Promise<void> {
  await act(async () => {
    root.render(
      <StrictMode>
        <GameScreen />
      </StrictMode>,
    );
  });
  await act(() => vi.waitFor(() => expect(createGameMock).toHaveBeenCalled()));
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  destroy.mockReset();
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

describe('GameScreen', () => {
  it('creates one game in StrictMode and destroys it on unmount', async () => {
    await render();
    expect(createGameMock).toHaveBeenCalledTimes(1);

    await act(async () => root.unmount());
    expect(destroy).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('never creates a game when it is removed before the engine arrives', async () => {
    await act(async () => {
      root.render(<GameScreen />);
      root.unmount();
    });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(createGameMock).not.toHaveBeenCalled();
  });

  it('shows progress, then hides the loading screen when ready', async () => {
    await render();
    await act(async () => currentBus().emit('progress', 0.42));
    expect(host.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('42');

    await act(async () => currentBus().emit('ready'));
    expect(host.querySelector('.screen--done')).not.toBeNull();
  });

  it('shows the error screen, and a late "ready" does not hide it', async () => {
    await render();
    await act(async () => {
      currentBus().emit('error', { kind: 'assets', detail: 'emblem.svg' });
      currentBus().emit('ready');
    });

    expect(host.querySelector('[role="alert"]')?.textContent).toContain('emblem.svg');
  });

  it('shows the error screen when the engine cannot start', async () => {
    createGameMock.mockImplementation(() => {
      throw new Error('No renderer');
    });
    await render();

    expect(host.querySelector('[role="alert"]')?.textContent).toContain('No renderer');
  });
});
