import type { SectionId } from '../../navigation/routes';
import { goTo, links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import { FullscreenIcon, LogoMark, MenuIcon, PilotIcon, SoundIcon } from '../icons/icons';
import { IconButton } from './IconButton';
import { useFullscreen } from './useFullscreen';
import './TopBar.css';

const SECTIONS: readonly { id: SectionId; label: string }[] = [
  { id: 'about', label: 'About' },
  { id: 'features', label: 'Features' },
  { id: 'modes', label: 'Game modes' },
];

interface TopBarProps {
  screen: 'landing' | 'menu';
}

/** Stays in place while the landing page and the menu change below it. */
export function TopBar({ screen }: TopBarProps) {
  const { settings, update, sounds } = usePreferences();
  const fullscreen = useFullscreen();

  return (
    <header className="topbar">
      <a className="logo" href={links.landing} onPointerEnter={() => sounds.hover()}>
        <LogoMark />
        <span className="logo__name">Sky Warriors</span>
      </a>

      {screen === 'landing' && (
        <nav className="topbar__sections" aria-label="Page sections">
          {SECTIONS.map(({ id, label }) => (
            <a key={id} href={links.section(id)} onPointerEnter={() => sounds.hover()}>
              {label}
            </a>
          ))}
        </nav>
      )}

      <div className="topbar__actions">
        {screen === 'menu' && (
          <a
            className="pilot"
            href={links.panel('profile')}
            onPointerEnter={() => sounds.hover()}
            onClick={() => sounds.select()}
          >
            <PilotIcon />
            <span>Guest pilot</span>
          </a>
        )}
        <IconButton
          label={settings.sound ? 'Turn sound off' : 'Turn sound on'}
          onClick={() => update({ sound: !settings.sound })}
        >
          <SoundIcon on={settings.sound} />
        </IconButton>
        {fullscreen.supported && (
          <IconButton
            label={fullscreen.active ? 'Leave full screen' : 'Full screen'}
            onClick={() => void fullscreen.toggle()}
          >
            <FullscreenIcon active={fullscreen.active} />
          </IconButton>
        )}
        <IconButton
          label="Settings"
          onClick={() => {
            sounds.select();
            goTo(links.panel('settings'));
          }}
        >
          <MenuIcon id="settings" />
        </IconButton>
      </div>
    </header>
  );
}
