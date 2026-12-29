import { describe, expect, it, vi } from 'vitest';
import { GameEventBus } from './GameEventBus';

describe('GameEventBus', () => {
  it('delivers the payload to every listener', () => {
    const bus = new GameEventBus();
    const first = vi.fn();
    const second = vi.fn();
    bus.on('progress', first);
    bus.on('progress', second);

    bus.emit('progress', 0.5);

    expect(first).toHaveBeenCalledExactlyOnceWith(0.5);
    expect(second).toHaveBeenCalledExactlyOnceWith(0.5);
  });

  it('stops delivering after unsubscribe and after clear', () => {
    const bus = new GameEventBus();
    const removed = vi.fn();
    const cleared = vi.fn();
    const unsubscribe = bus.on('ready', removed);
    bus.on('ready', cleared);

    unsubscribe();
    bus.emit('ready');
    bus.clear();
    bus.emit('ready');

    expect(removed).not.toHaveBeenCalled();
    expect(cleared).toHaveBeenCalledTimes(1);
  });

  it('still reaches later listeners when one unsubscribes itself', () => {
    const bus = new GameEventBus();
    const later = vi.fn();
    const unsubscribe = bus.on('ready', () => unsubscribe());
    bus.on('ready', later);

    bus.emit('ready');

    expect(later).toHaveBeenCalledTimes(1);
  });
});
