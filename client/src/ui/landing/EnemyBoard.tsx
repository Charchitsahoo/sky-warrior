import { BOSS_BATTLE, BOSSES } from '../../game/config/bosses';
import { ENEMIES } from '../../game/config/enemies';
import './EnemyBoard.css';

interface Entry {
  /** Name of the picture in `assets/combat`. It holds one frame per bank angle. */
  picture: string;
  name: string;
  text: string;
  wave: number;
  points: number;
  /** Size of one frame, and the place of the level one in the picture. */
  frame: { width: number; height: number; columns: number; rows: number; column: number; row: number };
}

const middle = (width: number, height: number): Entry['frame'] =>
  ({ width, height, columns: 3, rows: 3, column: 1, row: 1 });

const ENTRIES: readonly Entry[] = [
  {
    picture: 'scout', name: 'Scout', text: 'Flies in tidy lines and shoots straight ahead.',
    wave: ENEMIES.scout.firstWave, points: ENEMIES.scout.score, frame: middle(240, 132),
  },
  {
    picture: 'interceptor', name: 'Interceptor', text: 'Fast, never flies straight, and fires short bursts at you.',
    wave: ENEMIES.interceptor.firstWave, points: ENEMIES.interceptor.score, frame: middle(330, 181),
  },
  {
    picture: 'kamikaze', name: 'Kamikaze', text: 'Has no guns. It lines up with you and dives. Dodge late.',
    wave: ENEMIES.kamikaze.firstWave, points: ENEMIES.kamikaze.score, frame: middle(210, 116),
  },
  {
    picture: 'bomber', name: 'Bomber', text: 'Slow, tough, and fills the sky with heavy shells.',
    wave: ENEMIES.bomber.firstWave, points: ENEMIES.bomber.score, frame: middle(480, 307),
  },
  {
    picture: 'elite', name: 'Elite', text: 'Keeps its distance, dodges, and waits for your mistake.',
    wave: ENEMIES.elite.firstWave, points: ENEMIES.elite.score, frame: middle(360, 215),
  },
  {
    picture: 'ironclad', name: 'Ironclad', text: 'Boss. A flying fortress that brings its own storm.',
    wave: BOSS_BATTLE.every, points: BOSSES.ironclad.score,
    frame: { width: 900, height: 382, columns: 2, rows: 3, column: 0, row: 1 },
  },
  {
    picture: 'obsidian', name: 'Obsidian', text: 'Boss. A prototype hunter that crosses the screen in a blink.',
    wave: BOSS_BATTLE.every * 2, points: BOSSES.obsidian.score, frame: middle(660, 450),
  },
];

/** Who the player will meet, laid out like an airport arrivals board. */
export function EnemyBoard() {
  return (
    <table className="board">
      <thead>
        <tr>
          <th scope="col">Enemy</th>
          <th scope="col">First seen</th>
          <th scope="col">Points</th>
        </tr>
      </thead>
      <tbody>
        {ENTRIES.map(({ picture, name, text, wave, points, frame }) => (
          <tr key={picture}>
            <th scope="row">
              <span className="board__picture" style={{ aspectRatio: `${frame.width} / ${frame.height}` }}>
                <img
                  src={`${import.meta.env.BASE_URL}assets/combat/${picture}.webp`}
                  width={frame.width * frame.columns}
                  height={frame.height * frame.rows}
                  loading="lazy"
                  decoding="async"
                  alt=""
                  style={{
                    width: `${frame.columns * 100}%`,
                    transform: `translate(${(-100 * frame.column) / frame.columns}%, ${(-100 * frame.row) / frame.rows}%)`,
                  }}
                />
              </span>
              <span>
                <strong>{name}</strong>
                <small>{text}</small>
              </span>
            </th>
            <td data-label="First seen">Wave {wave}</td>
            <td data-label="Points" className="board__points">
              {points.toLocaleString('en-US')}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
