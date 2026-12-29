import { useEffect, useEffectEvent, useRef } from 'react';
import type { GameProfile } from './gameProfile';
import type { GameStatus } from './mountGame';
import { mountGame } from './mountGame';
import './PhaserGame.css';

interface PhaserGameProps {
  /** Which game to run. Pass a stable value: a new object restarts the game. */
  profile: GameProfile;
  /** Called whenever the game starts loading, becomes ready or fails. */
  onStatusChange: (status: GameStatus) => void;
}

/**
 * The bridge between React and Phaser. The game starts when this component appears
 * and is destroyed when it is removed. It fills its parent element.
 */
export function PhaserGame({ profile, onStatusChange }: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reportStatus = useEffectEvent(onStatusChange);

  useEffect(() => {
    if (!containerRef.current) return;
    return mountGame(containerRef.current, (status) => reportStatus(status), profile);
  }, [profile]);

  return <div ref={containerRef} className="phaser-game" />;
}
