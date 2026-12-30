import type { ReactNode } from 'react';
import type { PowerUpKind } from '../../game/config/powerups';
import { POWER_UPS } from '../../game/config/powerups';
import { colorOf } from '../flight/powerUpColor';
import { PowerUpIcon } from '../icons/battleIcons';
import { MenuPanel } from './MenuPanel';
import './HelpPanel.css';

const { repair, bonus, duration } = POWER_UPS;

const CONTROLS: readonly { action: string; keys: ReactNode; touch: string }[] = [
  { action: 'Fly', keys: <><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or arrows</>, touch: 'Drag on the left' },
  { action: 'Gun', keys: <><kbd>Space</kbd> hold</>, touch: 'Hold the trigger' },
  { action: 'Missile', keys: <><kbd>Shift</kbd> or <kbd>E</kbd></>, touch: 'Missile button' },
  { action: 'Abilities', keys: <><kbd>Q</kbd> <kbd>R</kbd> <kbd>F</kbd></>, touch: 'Three small buttons' },
  { action: 'Pause', keys: <><kbd>Esc</kbd> or <kbd>P</kbd></>, touch: 'Pause button' },
];

const POWER_UP_LIST: readonly { kind: PowerUpKind; name: string; text: string }[] = [
  { kind: 'health', name: 'Repair', text: `${repair}% of the hull` },
  { kind: 'shield', name: 'Shield', text: `No damage for ${duration.shield} seconds` },
  { kind: 'rapid', name: 'Rapid fire', text: `For ${duration.rapid} seconds` },
  { kind: 'double', name: 'Double damage', text: `For ${duration.double} seconds` },
  { kind: 'weapon', name: 'Upgrade', text: 'The next weapon level' },
  { kind: 'score', name: 'Bonus', text: `${bonus} points` },
];

const ADVICE = [
  'Fire in bursts. An overheated gun stops until it has cooled down.',
  'Watch for pink. Enemy guns glow before they fire, and a pink line shows where a boss will strike.',
  'Keep an EMP blast or a shield for the boss. You get one use of each back after every third wave.',
] as const;

/** Everything a new pilot needs to know, on one page. */
export function HelpPanel() {
  return (
    <MenuPanel title="How to play" wide>
      <div className="settings-groups">
        <section className="settings" aria-label="Controls">
          <h3>Controls</h3>
          <table className="controls">
            <thead>
              <tr>
                <td />
                <th scope="col">Keyboard</th>
                <th scope="col">Touch</th>
              </tr>
            </thead>
            <tbody>
              {CONTROLS.map(({ action, keys, touch }) => (
                <tr key={action}>
                  <th scope="row">{action}</th>
                  <td>{keys}</td>
                  <td>{touch}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="settings" aria-label="Power-ups">
          <h3>Power-ups</h3>
          <ul className="power-list">
            {POWER_UP_LIST.map(({ kind, name, text }) => (
              <li key={kind} style={colorOf(kind)}>
                <PowerUpIcon kind={kind} />
                <span>
                  <strong>{name}</strong> {text}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <ul className="advice">
        {ADVICE.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </MenuPanel>
  );
}
