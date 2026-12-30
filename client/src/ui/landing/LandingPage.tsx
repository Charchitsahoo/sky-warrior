import { stagger } from 'motion/react';
import type { Variants } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useEffectEvent, useRef } from 'react';
import type { ReactNode } from 'react';
import type { BackdropControls } from '../../game/backdrop/BackdropControls';
import type { SectionId } from '../../navigation/routes';
import { links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import { PlayButton } from '../components/PlayButton';
import { AircraftDiagram } from './AircraftDiagram';
import { Altimeter, altitudeText } from './Altimeter';
import { EnemyBoard } from './EnemyBoard';
import './LandingPage.css';

const page: Variants = {
  hidden: {},
  shown: { transition: { delayChildren: stagger(0.12, { startDelay: 0.9 }) } },
  gone: { opacity: 0, transition: { duration: 0.35 } },
};

const rise: Variants = {
  hidden: { opacity: 0, y: 28 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.9, ease: [0.16, 1, 0.3, 1] } },
};

interface LandingPageProps {
  controls: BackdropControls;
  section: SectionId | null;
}

export function LandingPage({ controls, section }: LandingPageProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const altitudeRef = useRef<HTMLSpanElement>(null);

  const followScroll = useEffectEvent(() => {
    const element = pageRef.current;
    const frame = frameRef.current;
    if (!element || !frame) return;
    const { scrollTop, scrollHeight, clientHeight } = element;
    const progress = scrollTop / Math.max(1, scrollHeight - clientHeight);
    const pages = scrollTop / Math.max(1, clientHeight);
    controls.setScroll(progress, pages);
    frame.style.setProperty('--progress', progress.toFixed(4));
    frame.style.setProperty('--pages', pages.toFixed(3));
    if (altitudeRef.current) altitudeRef.current.textContent = altitudeText(progress);
  });

  useEffect(() => {
    const element = pageRef.current;
    if (!element) return;
    const onScroll = (): void => followScroll();
    element.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
    return () => {
      element.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      controls.setScroll(0, 0);
    };
  }, [controls]);

  useEffect(() => {
    const target = section ? document.getElementById(section) : null;
    if (target) target.scrollIntoView();
    else pageRef.current?.scrollTo({ top: 0 });
  }, [section]);

  return (
    <m.div
      ref={frameRef}
      className="landing-frame"
      initial="hidden"
      animate="shown"
      exit="gone"
      variants={page}
    >
      <div ref={pageRef} className="landing">
        <main>
          <section className="hero">
            {/* Phaser draws these words, so the aircraft can fly in front of them. */}
            <h1 className="visually-hidden">Rule the skies.</h1>
            <div className="hero__brief">
              <m.p variants={rise} className="hero__subtitle">
                Climb into a twin-engine fighter and take on everything that flies. Slip through
                the formation, line up the shot and bring down the boss behind it.
              </m.p>
              <m.div variants={rise} className="landing__start">
                <PlayButton />
                <MenuLink />
              </m.div>
            </div>
            <m.a variants={rise} className="scroll-cue" href={links.section('about')}>
              <span className="scroll-cue__text">Scroll to descend</span>
              <svg viewBox="0 0 24 34" aria-hidden="true">
                <path d="M4 4l8 7 8-7" />
                <path d="M4 14l8 7 8-7" />
                <path d="M4 24l8 7 8-7" />
              </svg>
            </m.a>
          </section>

          <Section id="about" title="Arcade air combat, flown in your browser">
            <div className="about">
              <p className="about__lead">
                Enemies arrive in formations you can learn to read. Find the gap, take the shot,
                and get out before the next wave closes in.
              </p>
              <div>
                <p>
                  Sky Warriors is a 2D side-scrolling shooter in the tradition of the great arcade
                  cabinets. There is nothing to install and no account to create. Play it with the
                  keyboard, or with both thumbs on a phone.
                </p>
                <p>
                  While you fight, the sun sets, storms roll in and the waves get harder. Six
                  power-ups, four weapon levels and three special abilities help you to hold out.
                </p>
              </div>
            </div>
          </Section>

          <Section
            id="features"
            title="Meet the Kestrel"
            note="Your aircraft, and how it fights."
          >
            <AircraftDiagram />
          </Section>

          <Section
            id="enemies"
            title="Now arriving"
            note="Five kinds of aircraft and two bosses. They get tougher with every wave."
          >
            <EnemyBoard />
            <div className="landing__finale landing__start">
              <PlayButton />
              <MenuLink />
            </div>
          </Section>
        </main>
        <footer className="landing__footer">
          <span>Sky Warriors, version {__APP_VERSION__}</span>
          <span>All aircraft and scenery are original artwork made for this game.</span>
        </footer>
      </div>
      <Altimeter readoutRef={altitudeRef} />
    </m.div>
  );
}

function MenuLink() {
  const { sounds } = usePreferences();
  return (
    <a
      className="landing__menu"
      href={links.menu}
      onPointerEnter={() => sounds.hover()}
      onClick={() => {
        sounds.select();
        sounds.boost();
      }}
    >
      Main menu
    </a>
  );
}

interface SectionProps {
  id: SectionId;
  title: string;
  note?: string;
  children: ReactNode;
}

function Section({ id, title, note, children }: SectionProps) {
  return (
    <section id={id} className="section" aria-labelledby={`${id}-title`}>
      <m.div
        initial={{ opacity: 0, y: 48 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      >
        <h2 id={`${id}-title`}>{title}</h2>
        {note && <p className="section__note">{note}</p>}
        {children}
      </m.div>
    </section>
  );
}
