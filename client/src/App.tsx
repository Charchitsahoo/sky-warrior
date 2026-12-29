import { useRoute } from './navigation/useRoute';
import { PreferencesProvider } from './settings/PreferencesProvider';
import { ErrorBoundary } from './ui/components/ErrorBoundary';
import { FrontEnd } from './ui/screens/FrontEnd';
import { GameScreen } from './ui/screens/GameScreen';

export function App() {
  const route = useRoute();
  return (
    <ErrorBoundary>
      <PreferencesProvider>
        {route.screen === 'engine-test' ? <GameScreen /> : <FrontEnd route={route} />}
      </PreferencesProvider>
    </ErrorBoundary>
  );
}
