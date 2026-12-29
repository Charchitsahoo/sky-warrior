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
  const rows = [
    ['Score', result.score.toLocaleString('en-US')],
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
              <dt>{name}</dt>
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
