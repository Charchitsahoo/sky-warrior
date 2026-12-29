import type { Telemetry } from '../../game/FlightLink';

export interface InstrumentHandle {
  show(now: Telemetry): void;
}

/**
 * Writes values into the page, but only where they have changed. Instruments get new
 * values on every frame, so they do not go through React.
 */
export class InstrumentWriter {
  private readonly last = new WeakMap<Element, Map<string, string>>();

  text(element: Element | null | undefined, value: string): void {
    if (element && this.changed(element, 'text', value)) element.textContent = value;
  }

  data(element: HTMLElement, name: string, value: string): void {
    if (this.changed(element, `data ${name}`, value)) element.dataset[name] = value;
  }

  style(element: HTMLElement, name: `--${string}`, value: string): void {
    if (this.changed(element, name, value)) element.style.setProperty(name, value);
  }

  attribute(element: Element, name: string, value: string): void {
    if (this.changed(element, `attribute ${name}`, value)) element.setAttribute(name, value);
  }

  private changed(element: Element, what: string, value: string): boolean {
    let values = this.last.get(element);
    if (!values) {
      values = new Map();
      this.last.set(element, values);
    }
    if (values.get(what) === value) return false;
    values.set(what, value);
    return true;
  }
}
