import { distanceMeters, shouldSendPosition } from './heartbeat';

describe('signal de vie du partage en direct', () => {
  const paris = { lat: 48.8566, lng: 2.3522 };

  it('mesure les distances', () => {
    expect(Math.round(distanceMeters(paris, { lat: 48.8576, lng: 2.3522 }))).toBe(111);
    expect(distanceMeters(paris, paris)).toBe(0);
  });

  it('envoie la première position', () => {
    expect(shouldSendPosition(null, paris, 0)).toBe(true);
  });

  it('n’envoie pas une position immobile récente', () => {
    expect(shouldSendPosition({ ...paris, at: 0 }, paris, 60_000)).toBe(false);
  });

  it('envoie après un déplacement de 50 m', () => {
    expect(shouldSendPosition({ ...paris, at: 0 }, { lat: 48.8571, lng: 2.3522 }, 30_000)).toBe(
      true,
    );
  });

  it('envoie un signal de vie toutes les 4 minutes à l’arrêt', () => {
    expect(shouldSendPosition({ ...paris, at: 0 }, paris, 4 * 60_000)).toBe(true);
  });
});
