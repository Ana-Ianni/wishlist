import { describe, expect, it } from 'vitest';
import { addDays, drawCycle, finishedWhere, isOngoing, publicExchange, todayIso } from '../src/exchanges/routes.js';

describe('drawCycle (sorteo)', () => {
  it('nadie se toca a sí mismo y cada persona regala y recibe una sola vez', () => {
    for (let n = 3; n <= 12; n++) {
      const ids = Array.from({ length: n }, (_, i) => `u${i}`);
      const pairs = drawCycle(ids);
      expect(pairs).toHaveLength(n);
      expect(pairs.every(([g, r]) => g !== r)).toBe(true);
      expect(new Set(pairs.map(([g]) => g)).size).toBe(n);
      expect(new Set(pairs.map(([, r]) => r)).size).toBe(n);
    }
  });

  it('forma un solo círculo que pasa por todos', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const next = new Map(drawCycle(ids));
    const seen = new Set<string>();
    let at = 'a';
    while (!seen.has(at)) {
      seen.add(at);
      at = next.get(at)!;
    }
    expect(seen.size).toBe(ids.length);
  });
});

describe('fechas', () => {
  it('todayIso usa el día de Argentina', () => {
    // 2 de enero 02:00 UTC = 1 de enero 23:00 en Argentina.
    expect(todayIso(new Date('2027-01-02T02:00:00Z'))).toBe('2027-01-01');
  });
  it('addDays cruza meses y años', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });
  it('sigue vigente durante todo su último día y no si se canceló', () => {
    const ex = { status: 'active', endsOn: new Date('2026-12-24T00:00:00Z') };
    expect(isOngoing(ex, '2026-12-24')).toBe(true);
    expect(isOngoing(ex, '2026-12-25')).toBe(false);
    expect(isOngoing({ ...ex, status: 'cancelled' }, '2026-12-01')).toBe(false);
  });
});

describe('publicExchange (secreto del sorteo)', () => {
  const user = (id: string) => ({ id, handle: id }) as never;
  const ex = {
    id: 'ex1',
    name: 'Navidad',
    endsOn: new Date('2026-12-24T00:00:00Z'),
    priceLimit: null,
    currency: 'ARS',
    creatorId: 'ana',
    creator: user('ana'),
    participants: [
      { userId: 'ana', recipientId: 'bea', user: user('ana'), recipient: user('bea') },
      { userId: 'bea', recipientId: 'caro', user: user('bea'), recipient: user('caro') },
      { userId: 'caro', recipientId: 'ana', user: user('caro'), recipient: user('ana') },
    ],
  } as never;

  it('cada persona ve solo a quién le regala ella', () => {
    const view = publicExchange(ex, 'bea', new Set(['ana']));
    expect(view.recipient).toEqual({ handle: 'caro', isFriend: false });
    expect(JSON.stringify(view.participants)).not.toContain('recipient');
    expect(view.participants.map((p) => p.handle)).toEqual(['bea', 'ana', 'caro']);
  });

  it('quien lo creó tampoco ve el resto del sorteo', () => {
    const view = publicExchange(ex, 'ana', new Set(['bea', 'caro']));
    expect(view.isCreator).toBe(true);
    expect(view.recipient).toEqual({ handle: 'bea', isFriend: true });
    expect(Object.keys(view)).not.toContain('pairs');
  });
});

describe('finishedWhere (reservas a liberar)', () => {
  it('toma los cancelados y los que terminaron antes de hoy, no los de hoy', () => {
    expect(finishedWhere('2026-12-25')).toEqual({
      OR: [{ status: 'cancelled' }, { endsOn: { lt: new Date('2026-12-25T00:00:00Z') } }],
    });
  });
});
