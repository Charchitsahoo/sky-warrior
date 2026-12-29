import type { MenuItemId } from '../../navigation/routes';
import { MenuIcon } from '../icons/icons';
import './ModeBoard.css';

const MODES: readonly {
  id: MenuItemId;
  name: string;
  text: string;
  pilots: string;
  length: string;
}[] = [
  {
    id: 'campaign',
    name: 'Campaign',
    text: 'Nine missions across three skies. Every third one ends with a boss.',
    pilots: '1',
    length: '3 to 5 minutes a mission',
  },
  {
    id: 'endless',
    name: 'Endless survival',
    text: 'Each wave is stronger than the last, with a boss on every tenth.',
    pilots: '1',
    length: 'As long as you last',
  },
  {
    id: 'multiplayer',
    name: 'Multiplayer',
    text: 'Everyone against everyone. The first pilot to ten kills wins.',
    pilots: '2 to 4',
    length: '5 minutes a match',
  },
];

/** The game modes, laid out like an airport departure board. */
export function ModeBoard() {
  return (
    <table className="board">
      <thead>
        <tr>
          <th scope="col">Mode</th>
          <th scope="col">Pilots</th>
          <th scope="col">Length</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        {MODES.map(({ id, name, text, pilots, length }) => (
          <tr key={id}>
            <th scope="row">
              <MenuIcon id={id} />
              <span>
                <strong>{name}</strong>
                <small>{text}</small>
              </span>
            </th>
            <td data-label="Pilots">{pilots}</td>
            <td data-label="Length">{length}</td>
            <td data-label="Status" className="board__status">
              In development
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
