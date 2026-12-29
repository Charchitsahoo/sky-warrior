import type { GameError } from './gameError';

/** Every message Phaser can send to React, with the data it carries. */
export interface GameEvents {
  /** Asset loading progress from 0 to 1. */
  progress: number;
  /** The first playable scene is on screen. */
  ready: undefined;
  /** The game cannot continue. */
  error: GameError;
}

type Listener<T> = (payload: T) => void;

/**
 * A small typed event emitter that connects Phaser and React.
 *
 * It does not import Phaser, so React can use it before the engine has been
 * downloaded. Each game gets its own bus, so nothing is shared between restarts.
 */
export class GameEventBus {
  private readonly listeners = new Map<keyof GameEvents, Set<Listener<never>>>();

  /** Subscribes to an event and returns a function that unsubscribes. */
  on<K extends keyof GameEvents>(event: K, listener: Listener<GameEvents[K]>): () => void {
    const group = this.listeners.get(event) ?? new Set<Listener<never>>();
    group.add(listener);
    this.listeners.set(event, group);
    return () => {
      group.delete(listener);
    };
  }

  emit<K extends keyof GameEvents>(
    event: K,
    ...args: GameEvents[K] extends undefined ? [] : [payload: GameEvents[K]]
  ): void {
    const group = this.listeners.get(event);
    if (!group) return;
    const payload = args[0] as GameEvents[K];
    // Copy first, so a listener may unsubscribe while the event is being sent.
    for (const listener of [...group]) {
      (listener as Listener<GameEvents[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
