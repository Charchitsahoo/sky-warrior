import { useEffect, useRef } from 'react';
import { PLAYER } from '../../game/config/combat';
import type { FlightLink } from '../../game/FlightLink';
import { AbilityBar } from './AbilityBar';
import { BossBar } from './BossBar';
import { BossWarning } from './BossWarning';
import { BuffList } from './BuffList';
import type { InstrumentHandle } from './instrument';
import { PickupNote } from './PickupNote';
import { usePreferences } from '../../settings/PreferencesContext';
import { IconButton } from '../components/IconButton';
import { useFullscreen } from '../components/useFullscreen';
import { FullscreenIcon, PauseIcon, SoundIcon } from '../icons/icons';
import { ControlKeys } from './ControlKeys';
import type { TapeHandle } from './Tape';
import { Tape } from './Tape';
import { TouchControls } from './TouchControls';
import { VictoryBanner } from './VictoryBanner';
import { WeaponPanel } from './WeaponPanel';
import './Hud.css';

/** The title until the first wave arrives. */
const BATTLE_NAME = 'Quick battle';

interface HudProps {
  link: FlightLink;
  /** True while a menu is open, so the keyboard cannot reach this layer. */
  inert: boolean;
  /** Shows controls for the thumbs instead of the keys. */
  touch: boolean;
  onPause: () => void;
}

/**
 * The instruments. Their values change on every frame, so they are written straight
 * into the page instead of going through React.
 */
export function Hud({ link, inert, touch, onPause }: HudProps) {
  const { settings, update } = usePreferences();
  const fullscreen = useFullscreen();
  const thumbs = useRef<InstrumentHandle>(null);
  const speed = useRef<TapeHandle>(null);
  const altitude = useRef<TapeHandle>(null);
  const hull = useRef<HTMLDivElement>(null);
  const hullText = useRef<HTMLSpanElement>(null);
  const score = useRef<HTMLSpanElement>(null);
  const wave = useRef<HTMLHeadingElement>(null);
  const kills = useRef<HTMLSpanElement>(null);
  const weapons = useRef<InstrumentHandle>(null);
  const abilities = useRef<InstrumentHandle>(null);
  const buffs = useRef<InstrumentHandle>(null);
  const pickup = useRef<InstrumentHandle>(null);
  const bossBar = useRef<InstrumentHandle>(null);
  const warning = useRef<InstrumentHandle>(null);
  const victory = useRef<InstrumentHandle>(null);
  const cinema = useRef<HTMLDivElement>(null);
  const mission = useRef<HTMLDivElement>(null);
  const hurt = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let points = 0;
    return link.onTelemetry((now) => {
      speed.current?.show(now.speedKmh);
      altitude.current?.show(now.altitudeFeet);
      const parts = [weapons, abilities, thumbs, buffs, pickup, bossBar, warning, victory];
      for (const part of parts) part.current?.show(now);
      hull.current?.style.setProperty('--level', now.hull.toFixed(3));
      hull.current?.classList.toggle('is-low', now.hull <= PLAYER.critical);
      hurt.current?.style.setProperty('opacity', now.hurt.toFixed(2));
      cinema.current?.classList.toggle('is-on', now.cinema);
      write(hullText.current, `${Math.round(now.hull * 100)}%`);
      write(score.current, String(now.score).padStart(6, '0'));
      write(kills.current, String(now.kills));
      write(wave.current, now.boss?.name ?? (now.wave > 0 ? `Wave ${now.wave}` : BATTLE_NAME));
      mission.current?.classList.toggle('has-boss', now.boss !== null);
      if (now.score > points && !link.reducedMotion) pop(score.current);
      points = now.score;
    });
  }, [link]);

  const abilityBar = <AbilityBar ref={abilities} onUse={(ability) => link.requestAbility(ability)} />;

  return (
    <div className={touch ? 'hud is-touch' : 'hud'} inert={inert}>
      <div ref={cinema} className="hud__cinema" aria-hidden="true" />
      <div ref={hurt} className="hud__hurt" aria-hidden="true" />
      {touch && (
        <TouchControls ref={thumbs} pad={link.touch} active={!inert}>
          {abilityBar}
        </TouchControls>
      )}
      <div className="hud__status">
        <div ref={hull} className="hud__hull">
          <span>Hull</span>
          <div className="hud__bar">
            <i className="hud__lost" />
            <i className="hud__level" />
          </div>
          <span ref={hullText}>100%</span>
        </div>
        <BuffList ref={buffs} />
      </div>
      <BossWarning ref={warning} />
      <VictoryBanner ref={victory} />
      <div ref={mission} className="hud__mission">
        <h1 ref={wave}>{BATTLE_NAME}</h1>
        <BossBar ref={bossBar} />
        <p>
          <span ref={kills}>0</span> destroyed
        </p>
        <PickupNote ref={pickup} />
      </div>
      <div className="hud__score">
        <span>Score</span>
        <span ref={score} className="hud__digits">
          000000
        </span>
        <div className="hud__sound">
          <IconButton
            label={settings.sound ? 'Turn sound off (M)' : 'Turn sound on (M)'}
            onClick={() => update({ sound: !settings.sound })}
          >
            <SoundIcon on={settings.sound} />
          </IconButton>
        </div>
        {touch && fullscreen.supported && !fullscreen.active && (
          <div className="hud__fullscreen">
            <IconButton label="Full screen" onClick={() => void fullscreen.toggle()}>
              <FullscreenIcon active={false} />
            </IconButton>
          </div>
        )}
        <IconButton label="Pause" immediate onClick={onPause}>
          <PauseIcon />
        </IconButton>
      </div>

      <Tape ref={speed} name="Speed" unit="km/h" side="left" from={400} to={1400} step={100} />
      <div className="hud__middle">
        <ControlKeys touch={touch} />
        <div className="hud__arms">
          <WeaponPanel ref={weapons} />
          {!touch && abilityBar}
        </div>
      </div>
      <Tape
        ref={altitude}
        name="Altitude"
        unit="ft"
        side="right"
        from={14_000}
        to={38_000}
        step={2000}
        rounding={10}
      />
    </div>
  );
}

/** Leaves the page alone when nothing changed. */
function write(element: HTMLElement | null, value: string): void {
  if (element && element.textContent !== value) element.textContent = value;
}

/** The score jumps a little when it grows. */
function pop(element: HTMLElement | null): void {
  // One jump has to end before the next. The list is empty in browsers without animations.
  if (!element?.animate || element.getAnimations().length > 0) return;
  element.animate(
    [{ transform: 'none' }, { transform: 'scale(1.13)', color: '#ffb574', offset: 0.25 }, { transform: 'none' }],
    { duration: 280, easing: 'ease-out' },
  );
}
