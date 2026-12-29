import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import type { GameError } from '../../game/events/gameError';
import { toGameError } from '../../game/events/gameError';
import { ErrorScreen } from '../screens/ErrorScreen';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: GameError | null;
}

/** Shows the error screen instead of a blank page when the React UI fails. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(cause: unknown): ErrorBoundaryState {
    return { error: toGameError('crash', cause) };
  }

  override componentDidCatch(cause: unknown, info: ErrorInfo): void {
    console.error('[ui] Rendering failed', cause, info.componentStack);
  }

  override render(): ReactNode {
    return this.state.error ? <ErrorScreen error={this.state.error} /> : this.props.children;
  }
}
