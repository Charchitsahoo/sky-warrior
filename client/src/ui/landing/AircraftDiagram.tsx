import './AircraftDiagram.css';

const IMAGE = `${import.meta.env.BASE_URL}assets/menu/kestrel-hero-5.webp`;

/** `line` is drawn in the figure's own 1100 by 760 coordinates. */
const PARTS = [
  {
    id: 'engines',
    title: 'Two engines, real weight',
    text: 'Thrust and drag pull against each other, so you commit to a turn before you make it.',
    line: 'M188 376L120 330V196',
  },
  {
    id: 'special',
    title: 'Three special abilities',
    text: 'Launch a missile strike, knock out everyone nearby with an EMP blast, or raise a shield.',
    line: 'M694 322L742 250V196',
  },
  {
    id: 'missiles',
    title: 'Homing missiles',
    text: 'You carry only a few. Keep them for the targets that guns cannot handle.',
    line: 'M449 470L400 566V604',
  },
  {
    id: 'gun',
    title: 'A gun that overheats',
    text: 'Upgrades turn it from a cannon into a laser. Hold the trigger too long and it stops.',
    line: 'M683 397L742 500V604',
  },
] as const;

/** Explains the main features by pointing at the aircraft that has them. */
export function AircraftDiagram() {
  return (
    <div className="diagram">
      <div className="diagram__figure">
        <img
          src={IMAGE}
          width={1100}
          height={465}
          loading="lazy"
          decoding="async"
          alt="The Kestrel, a white twin-engine fighter with navy and orange markings, seen from its right side."
        />
        <svg viewBox="0 0 1100 760" aria-hidden="true">
          {PARTS.map(({ id, line }) => {
            const [x, y] = line.slice(1).split('L')[0]?.split(' ') ?? [];
            return (
              <g key={id}>
                <path d={line} />
                <circle cx={x} cy={y} r="6" />
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="diagram__parts">
        {PARTS.map(({ id, title, text }) => (
          <li key={id} className={`diagram__part diagram__part--${id}`}>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
