// @vitest-environment happy-dom
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createGame } from './game/createGame';
import type { FlightLink, Telemetry } from './game/FlightLink';
import { sessionBest } from './game/FlightLink';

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

/** Moves a slider as the browser does it. React only listens to the original setter. */
const slide = (label: string, value: number): Promise<void> =>
  act(async () => {
    const slider = find('input', label);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(slider, String(value));
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });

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
    await until(() => text().includes('How to play'));

    await press('Escape');
    await until(() => host.querySelector('h1')?.textContent === 'Rule the skies.');
    expect(createGameMock).toHaveBeenCalledTimes(1);
  });

  it('moves through the menu with the arrow keys and wraps around', async () => {
    await openAt('#/menu');
    const active = (): string | undefined =>
      host.querySelector('.is-active .menu-list__label')?.textContent;
    expect(active()).toBe('Quick battle');

    await press('ArrowDown');
    expect(active()).toBe('How to play');
    await press('ArrowUp');
    await press('ArrowUp');
    expect(active()).toBe('Settings');
  });

  it('explains the controls and every power-up', async () => {
    await openAt('#/menu');
    await click(find('.menu-list a', 'How to play'));
    await until(() => host.querySelector('.panel h2')?.textContent === 'How to play');
    expect(host.querySelectorAll('.controls tbody tr')).toHaveLength(5);
    expect(host.querySelectorAll('.power-list li')).toHaveLength(6);
    await press('Escape');
    await until(() => host.querySelector('.menu-list'));
  });

  it('has no entry that leads nowhere', async () => {
    await openAt('#/menu');
    const entries = [...host.querySelectorAll('.menu-list__label')].map((e) => e.textContent);
    expect(entries).toEqual(['Quick battle', 'How to play', 'Settings']);
    expect(text()).not.toMatch(/coming soon|in development/i);
  });

  it('keeps settings while the app runs, and stores nothing in the browser', async () => {
    await openAt('#/menu/settings');
    expect(find('[role="switch"]', 'Sound').getAttribute('aria-checked')).toBe('true');
    await slide('Music', 25);
    await click(find('[role="switch"]', 'Sound'));
    await click(find('.choice label', 'Performance'));
    await press('Escape');
    await until(() => host.querySelector('.menu-list'));
    expect(find('.icon-button', 'Turn sound on')).toBeTruthy();

    await click(find('.menu-list a', 'Settings'));
    await until(() => host.querySelector('.settings'));
    expect(find('[role="switch"]', 'Sound').getAttribute('aria-checked')).toBe('false');
    const music = find('input', 'Music') as HTMLInputElement;
    expect([music.value, music.disabled]).toEqual(['25', true]);
    expect(host.querySelector<HTMLInputElement>('[value="performance"]')?.checked).toBe(true);
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });

  it('turns the sound off and on with M, on every screen', async () => {
    await openAt('#/');
    await pressCode('KeyM');
    expect(find('.icon-button', 'Turn sound on')).toBeTruthy();
    await pressCode('KeyM');
    expect(find('.icon-button', 'Turn sound off')).toBeTruthy();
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

describe('Quick battle', () => {
  /** The link to the scene that the interface passed to the engine. */
  const link = (): FlightLink => {
    const profile = createGameMock.mock.lastCall?.[2];
    if (profile?.kind !== 'flight') throw new Error('No flight has started');
    return profile.link;
  };
  const NOW: Telemetry = {
    speedKmh: 900, altitudeFeet: 26_000, hull: 1, hurt: 0, score: 0, kills: 0, wave: 0,
    boss: null, warning: null, victory: null, cinema: false, level: 1, gun: 'ready', heat: 0, missiles: 8, missileReady: 1, pickup: null, refusal: null,
    buffs: { shield: { left: 0, share: 0 }, rapid: { left: 0, share: 0 }, double: { left: 0, share: 0 } },
    abilities: {
      strike: { left: 2, readiness: 1, waiting: 0 },
      emp: { left: 2, readiness: 1, waiting: 0 },
      shield: { left: 2, readiness: 1, waiting: 0 },
    },
  };
  const dialog = (): Element | null => host.querySelector('[role="dialog"]');

  it.each([
    ['#/', 'Play now'],
    ['#/menu', 'Quick battle'],
  ])('starts from %s with "%s"', async (hash, label) => {
    await openAt(hash);
    await click(find('a', label));
    await until(() => createGameMock.mock.calls.length === 2);
    await act(async () => createGameMock.mock.lastCall?.[1].emit('ready'));
    expect(host.querySelector('h1')?.textContent).toBe('Quick battle');
    expect(document.activeElement).toBe(host.querySelector('main'));
  });

  it('shows what the scene reports', async () => {
    await openAt('#/play');
    link().report({ ...NOW, speedKmh: 1012.4, altitudeFeet: 25_004, hull: 0.4, score: 1250, kills: 7, wave: 3 });
    const readouts = [...host.querySelectorAll('.tape__readout')].map((e) => e.textContent);
    expect(readouts).toEqual(['1,012', '25,000']);
    expect(text()).toContain('40%');
    expect(text()).toContain('001250');
    expect(text()).toContain('7 destroyed');
    expect(host.querySelector('h1')?.textContent).toBe('Wave 3');
  });

  it('shows the weapons and warns when there are no missiles left', async () => {
    await openAt('#/play');
    const used = (): number => host.querySelectorAll('.weapons__rack .is-used').length;
    const states = (): (string | null)[] =>
      [...host.querySelectorAll('.weapons__state')].map((element) => element.textContent);
    link().report(NOW);
    expect([states(), used()]).toEqual([['Ready', '8 Ready'], 0]);
    link().report({ ...NOW, gun: 'firing', heat: 0.5, missiles: 5, missileReady: 0.2 });
    expect([states(), used()]).toEqual([['Firing', '5 Reloading'], 3]);
    link().report({ ...NOW, gun: 'overheated', missiles: 0, missileReady: 0,
      refusal: { what: 'missile', why: 'empty' },
    });
    expect([states(), used()]).toEqual([['Overheated', '0 None left'], 8]);
    expect(host.querySelector('[role="status"].weapons__warning')?.textContent).toBe('No missiles left');
    link().report(NOW);
    expect(host.querySelector('.weapons__warning')?.textContent).toBe('');
  });

  it('announces a boss, and shows its name and health until it is gone', async () => {
    await openAt('#/play');
    const bar = (): HTMLElement | null => host.querySelector('[role="meter"].boss-bar');
    const report = (values: Partial<Telemetry>): Promise<void> =>
      act(async () => link().report({ ...NOW, wave: 5, ...values }));
    await report({});
    expect(host.querySelector('.boss-warning')).toBeNull();
    expect(bar()?.hidden).toBe(true);

    await report({ warning: { name: 'Ironclad', title: 'Flying fortress' } });
    expect(host.querySelector('[role="alert"].boss-warning')?.textContent).toContain('Ironclad');

    const boss = { name: 'Ironclad', health: 0.5, marks: [0.66, 0.33], entering: false, staggered: false };
    await report({ boss });
    expect(host.querySelector('.boss-warning')).toBeNull();
    expect(host.querySelector('h1')?.textContent).toBe('Ironclad');
    expect([bar()?.hidden, bar()?.getAttribute('aria-valuenow')]).toEqual([false, '50']);
    expect(bar()?.querySelectorAll('.boss-bar__mark')).toHaveLength(2);

    await report({ wave: 6 });
    expect(bar()?.hidden).toBe(true);
    expect(host.querySelector('h1')?.textContent).toBe('Wave 6');
  });

  it('celebrates a victory, and darkens the edges only while a boss arrives or falls', async () => {
    await openAt('#/play');
    const bars = (): boolean | undefined => host.querySelector('.hud__cinema')?.classList.contains('is-on');
    await act(async () => link().report({ ...NOW, cinema: true }));
    expect([bars(), host.querySelector('.victory')]).toEqual([true, null]);
    const victory = { name: 'Obsidian', points: 10_000 };
    await act(async () => link().report({ ...NOW, victory }));
    expect(bars()).toBe(false);
    expect(host.querySelector('[role="status"].victory')?.textContent).toBe('VictoryObsidian destroyed +10,000');
    await act(async () => link().report(NOW));
    expect(host.querySelector('.victory')).toBeNull();
  });

  it('shows weapon levels, power-ups that are active, and what was collected', async () => {
    await openAt('#/play');
    const buffs = (): string[] =>
      [...host.querySelectorAll<HTMLElement>('.buffs li')]
        .filter(({ dataset }) => dataset.state !== 'off')
        .map(({ textContent }) => textContent);
    link().report(NOW);
    expect(text()).toContain('Cannon');
    expect(buffs()).toEqual([]);
    await act(async () =>
      link().report({
        ...NOW, level: 3,
        buffs: { ...NOW.buffs, rapid: { left: 5.2, share: 0.65 }, double: { left: 1.4, share: 0.2 } },
        pickup: { kind: 'weapon', useful: true, number: 1 },
      }),
    );
    expect(host.querySelector('.weapons__gun')?.textContent).toContain('Triple spread');
    expect(host.querySelector('.weapons__level')?.textContent).toBe('Level 3');
    expect(buffs()).toEqual(['Rapid fire6 s', 'Double damage2 s']);
    expect(host.querySelector('.pickup')?.textContent).toBe('Weapon level 3: Triple spread');
    await act(async () => link().report({ ...NOW, pickup: { kind: 'health', useful: false, number: 2 } }));
    expect(host.querySelector('.pickup')?.textContent).toBe('+150 points');
    expect(buffs()).toEqual([]);
    // A new flight starts without the note of the last one.
    await act(async () => link().report(NOW));
    expect(host.querySelector('.pickup')?.textContent).toBe('');
  });

  it('has ability buttons with cooldown and remaining uses that reach the battle', async () => {
    await openAt('#/play');
    const button = (name: string): HTMLButtonElement => {
      const found = host.querySelector<HTMLButtonElement>(`.ability[title="${name}"]`);
      if (!found) throw new Error(name);
      return found;
    };
    link().report({
      ...NOW,
      buffs: { ...NOW.buffs, shield: { left: 3, share: 0.7 } },
      abilities: {
        strike: { left: 1, readiness: 0.25, waiting: 10.4 },
        emp: { left: 0, readiness: 0, waiting: 3 },
        shield: { left: 1, readiness: 0.2, waiting: 15 },
      },
      refusal: { what: 'strike', why: 'recharging' },
    });
    expect(button('Missile strike').getAttribute('aria-label')).toBe('Missile strike, 1 left, recharging');
    expect(button('Missile strike').querySelector('.ability__seconds')?.textContent).toBe('11');
    expect(button('Missile strike').style.getPropertyValue('--ready')).toBe('0.25');
    expect(button('EMP blast').dataset.state).toBe('empty');
    expect(button('Shield').dataset.state).toBe('active');
    expect(host.querySelector('.weapons__warning')?.textContent).toBe('Missile strike is recharging');

    await click(button('EMP blast'));
    expect(link().takeRequests()).toEqual(['emp']);
    expect(link().takeRequests()).toEqual([]);
    act(() => link().setPaused(true));
    link().requestAbility('strike');
    expect(link().takeRequests()).toEqual([]);
  });

  it('shows the result, cannot be paused then, and flies again', async () => {
    await openAt('#/play');
    await act(async () => link().finish({ score: 12_350, kills: 21, wave: 7, bosses: 1 }));
    expect(dialog()?.textContent).toContain('Shot down');
    expect([...host.querySelectorAll('dd')].map((e) => e.textContent)).toEqual(['12,350', '21', '7', '1']);
    // Nothing to compare the first flight with.
    expect(host.querySelector('.result__record')).toBeNull();
    await pressCode('Escape');
    expect(link().paused).toBe(false);

    await click(find('button', 'Fly again'));
    expect(link().result).toBeNull();
    expect(link().flightNumber).toBe(2);
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(host.querySelector('main'));
  });

  it('remembers the best score until the page is closed', async () => {
    await openAt('#/play');
    const before = sessionBest();
    const end = (score: number): Promise<void> =>
      act(async () => {
        link().restart();
        link().finish({ score, kills: 1, wave: 1, bosses: 0 });
      });
    await end(before + 500);
    expect(sessionBest()).toBe(before + 500);
    await end(before + 20);
    expect(host.querySelector('.result__record')).toBeNull();
    expect(dialog()?.textContent).toContain(`Best this session${(before + 500).toLocaleString('en-US')}`);
    await end(before + 900);
    expect(host.querySelector('.result__record')?.textContent).toBe('New best');
    expect(window.localStorage.length).toBe(0);
  });

  it('shows controls for the thumbs once the screen is touched, and keys once a key is pressed', async () => {
    await openAt('#/play');
    const thumbs = (): Element | null => host.querySelector('.touch');
    const pointer = (target: Element, type: string, x: number, y: number, pointerId = 1): Promise<void> =>
      act(async () => {
        const init = { bubbles: true, pointerType: 'touch', pointerId, clientX: x, clientY: y };
        target.dispatchEvent(new PointerEvent(type, init));
      });
    expect(thumbs()).toBeNull();
    await pointer(host, 'pointerdown', 5, 5);
    expect(thumbs()).not.toBeNull();
    expect(host.querySelectorAll('.abilities')).toHaveLength(1);

    const zone = host.querySelector<HTMLElement>('.touch__zone');
    const trigger = host.querySelector<HTMLElement>('.touch__trigger');
    const missile = host.querySelector<HTMLElement>('.touch__missile');
    if (!zone || !trigger || !missile) throw new Error('No controls');
    // The test browser knows no pointer capture.
    zone.setPointerCapture = trigger.setPointerCapture = () => undefined;
    await pointer(zone, 'pointerdown', 100, 100, 1);
    await pointer(zone, 'pointermove', 100, 300, 1);
    // A second finger on the same side does not take over the stick.
    await pointer(zone, 'pointermove', 900, 100, 7);
    await pointer(trigger, 'pointerdown', 700, 300, 2);
    await pointer(missile, 'pointerdown', 600, 300, 3);
    expect(link().touch.read()).toEqual({ x: 0, y: 1, fire: true, missile: true, abilities: [] });
    const ability = host.querySelector<HTMLElement>('.ability[title="EMP blast"]');
    if (ability) await pointer(ability, 'pointerdown', 700, 200, 4);
    expect(link().takeRequests()).toEqual(['emp']);

    link().report({ ...NOW, heat: 0.5, missiles: 0, gun: 'overheated' });
    expect(missile.dataset.state).toBe('empty');
    expect([trigger.dataset.gun, trigger.style.getPropertyValue('--heat')]).toEqual(['overheated', '0.50']);

    // Pausing lets go of everything, also while the thumbs stay down.
    await pointer(find('button', 'Pause'), 'pointerdown', 780, 20, 5);
    expect(link().paused).toBe(true);
    await click(find('button', 'Resume'));
    expect(link().touch.read()).toMatchObject({ x: 0, y: 0, fire: false, missile: false });

    await pressCode('KeyW');
    expect(thumbs()).toBeNull();
    expect(host.querySelectorAll('.abilities')).toHaveLength(1);
  });

  it('does not press a button with a key that is still held from the battle', async () => {
    await openAt('#/play');
    await act(async () => link().finish({ score: 0, kills: 0, wave: 1, bosses: 0 }));
    const send = (type: string, init: KeyboardEventInit): boolean => {
      const event = new KeyboardEvent(type, { code: 'Space', bubbles: true, cancelable: true, ...init });
      return (document.activeElement as HTMLElement).dispatchEvent(event);
    };
    // `false` means that the browser will not press the button.
    expect(send('keydown', { repeat: true })).toBe(false);
    expect(send('keyup', {})).toBe(false);
    expect(send('keydown', {})).toBe(false);
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(send('keydown', {})).toBe(true);
    expect(send('keyup', {})).toBe(true);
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
    expect(sound?.getAttribute('aria-checked')).toBe('true');
    await pressCode('ArrowDown');
    expect(document.activeElement).toBe(find('input', 'Master volume'));
    await pressCode('ArrowDown');
    await slide('Music', 0);
    expect(find('input', 'Music').getAttribute('aria-valuetext')).toBe('0%');
    await pressCode('ArrowUp');
    await pressCode('ArrowUp');
    // Without sound the sliders do nothing, so the keyboard skips them.
    await click(sound as HTMLElement);
    expect(sound?.getAttribute('aria-checked')).toBe('false');
    await pressCode('ArrowDown');
    expect(document.activeElement?.textContent).toBe('Main menu');
    await pressCode('ArrowUp');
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
