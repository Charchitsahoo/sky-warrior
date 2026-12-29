import * as m from 'motion/react-m';
import { links } from '../../navigation/routes';
import { usePreferences } from '../../settings/PreferencesContext';
import { ArrowIcon } from '../icons/icons';
import './PlayButton.css';

/** The one bright control on the landing page. It starts a flight at once. */
export function PlayButton() {
  const { sounds } = usePreferences();
  return (
    <m.a
      className="play"
      href={links.play}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
      onPointerEnter={() => sounds.hover()}
      onClick={() => {
        sounds.select();
        sounds.boost();
      }}
    >
      <span>Play now</span>
      <ArrowIcon />
    </m.a>
  );
}
