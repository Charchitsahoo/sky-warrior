import { ErrorBoundary } from './ui/components/ErrorBoundary';
import { GameScreen } from './ui/screens/GameScreen';

export function App() {
  return (
    <ErrorBoundary>
      <GameScreen />
    </ErrorBoundary>
  );
}
