import type { FlightLink } from '../FlightLink';
import type { Commands, ControlSource } from './ControlSource';
import { NO_COMMANDS } from './ControlSource';

/** Buttons of the interface that act on the battle, for the mouse and for touch. */
export class ButtonSource implements ControlSource {
  private readonly link: FlightLink;

  constructor(link: FlightLink) {
    this.link = link;
  }

  read(): Commands {
    const abilities = this.link.takeRequests();
    return abilities.length > 0 ? { ...NO_COMMANDS, abilities } : NO_COMMANDS;
  }

  destroy(): void {
    this.link.takeRequests();
  }
}
