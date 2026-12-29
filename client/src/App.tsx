import type { Route } from './navigation/routes';
import { useRoute } from './navigation/useRoute';
import { PreferencesProvider } from './settings/PreferencesProvider';
import { ErrorBoundary } from './ui/components/ErrorBoundary';
import { FrontEnd } from './ui/screens/FrontEnd';
import { GameScreen } from './ui/screens/GameScreen';
import { PlayScreen } from './ui/screens/PlayScreen';

export function App() {
  const route = useRoute();
  return (
    <ErrorBoundary>
      <PreferencesProvider>
        <Screen route={route} />
      </PreferencesProvider>
    </ErrorBoundary>
  );
}

function Screen({ route }: { route: Route }) {
  switch (route.screen) {
    case 'play':
      return <PlayScreen />;
    case 'engine-test':
      return <GameScreen />;
    default:
      return <FrontEnd route={route} />;
  }
}
