import type { UpcomingId } from './menuItems';
import { UPCOMING } from './menuItems';
import { MenuPanel } from './MenuPanel';

/** An honest "not yet" for parts of the game that later phases will add. */
export function UpcomingPanel({ id }: { id: UpcomingId }) {
  const { title, intro, plans } = UPCOMING[id];
  return (
    <MenuPanel title={title}>
      <p className="panel__intro">{intro}</p>
      <div className="upcoming">
        <p className="upcoming__status">Coming soon</p>
        <p>This part of the game is still being built. Here is what is planned:</p>
        <ul>
          {plans.map((plan) => (
            <li key={plan}>{plan}</li>
          ))}
        </ul>
      </div>
    </MenuPanel>
  );
}
