import { describe, expect, it } from 'vitest';
import { links, parseRoute } from './routes';

describe('parseRoute', () => {
  it('reads every link the interface creates', () => {
    expect(parseRoute(links.landing)).toEqual({ screen: 'landing', section: null });
    expect(parseRoute(links.section('features'))).toEqual({ screen: 'landing', section: 'features' });
    expect(parseRoute(links.menu)).toEqual({ screen: 'menu', panel: null });
    expect(parseRoute(links.panel('hangar'))).toEqual({ screen: 'menu', panel: 'hangar' });
    expect(parseRoute(links.panel('profile'))).toEqual({ screen: 'menu', panel: 'profile' });
    expect(parseRoute(links.play)).toEqual({ screen: 'play' });
    expect(parseRoute(links.engineTest)).toEqual({ screen: 'engine-test' });
  });

  it('falls back to a real screen for unknown addresses', () => {
    expect(parseRoute('')).toEqual({ screen: 'landing', section: null });
    expect(parseRoute('#nonsense')).toEqual({ screen: 'landing', section: null });
    expect(parseRoute('#/menu/nonsense')).toEqual({ screen: 'menu', panel: null });
    expect(parseRoute('#/menu/flight')).toEqual({ screen: 'menu', panel: null });
  });
});
