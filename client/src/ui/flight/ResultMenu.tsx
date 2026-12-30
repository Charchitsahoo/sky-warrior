import type { FlightResult } from '../../game/FlightLink';
import { goTo, links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import { FlightDialog } from './FlightDialog';
import './ResultMenu.css';

interface ResultMenuProps {
  result: FlightResult;
  onRestart: () => void;
}

/** Shown after the player's aircraft was destroyed. */
export function ResultMenu({ result, onRestart }: ResultMenuProps) {
  const { sounds } = usePreferences();
  const { score, best } = result;
  const record = best > 0 && score > best;
  const rows = [
    ['Score', score.toLocaleString('en-US')],
    ...(best > 0 && !record ? [['Best this session', best.toLocaleString('en-US')] as const] : []),
    ['Enemies destroyed', String(result.kills)],
    ['Wave reached', String(result.wave)],
    ['Bosses defeated', String(result.bosses)],
  ] as const;
  return (
    <FlightDialog
      title="Shot down"
      guard={450}
      details={
        <dl className="result">
          {rows.map(([name, value]) => (
            <div key={name}>
              <dt>
                {name}
                {name === 'Score' && record && <strong className="result__record">New best</strong>}
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      }
    >
      <button type="button" onClick={onRestart}>
        Fly again
      </button>
      <button
        type="button"
        onClick={() => {
          sounds.back();
          goTo(links.menu);
        }}
      >
        Main menu
      </button>
    </FlightDialog>
  );
}
