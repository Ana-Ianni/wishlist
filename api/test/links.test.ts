import { describe, expect, it } from 'vitest';
import { endsOnIssue, linkSchema } from '../src/links/routes.js';
import { allTaken, endsOnOf, expiresAtOf, isOpen } from '../src/links/settle.js';
import { sharedState } from '../src/links/shared.js';

describe('vencimiento del link', () => {
  it('vale hasta el final de su último día en Argentina', () => {
    const expiresAt = expiresAtOf('2026-12-31');
    expect(expiresAt.toISOString()).toBe('2027-01-01T03:00:00.000Z');
    expect(endsOnOf(expiresAt)).toBe('2026-12-31');
    expect(isOpen({ status: 'active', expiresAt }, new Date('2027-01-01T02:59:00Z'))).toBe(true);
    expect(isOpen({ status: 'active', expiresAt }, new Date('2027-01-01T03:00:00Z'))).toBe(false);
    expect(isOpen({ status: 'annulled', expiresAt }, new Date('2026-12-30T00:00:00Z'))).toBe(false);
  });

  it('va de mañana a 90 días', () => {
    expect(endsOnIssue('2026-12-22', '2026-12-22')?.field).toBe('endsOn');
    expect(endsOnIssue('2026-12-23', '2026-12-22')).toBeUndefined();
    expect(endsOnIssue('2027-03-22', '2026-12-22')).toBeUndefined();
    expect(endsOnIssue('2027-03-23', '2026-12-22')?.field).toBe('endsOn');
  });

  it('necesita al menos un producto', () => {
    const base = { occasion: 'Cumple', endsOn: '2026-12-31', showNotes: true };
    expect(linkSchema.safeParse({ ...base, itemIds: [] }).success).toBe(false);
    expect(linkSchema.safeParse({ ...base, itemIds: ['a'] }).success).toBe(true);
  });
});

describe('sharedState (quién puede liberar)', () => {
  const claim = { claimerId: 'yo', via: 'link' as const, linkId: 'l1' };
  it('es tuyo solo con tu cuenta y si lo tomaste desde este link', () => {
    expect(sharedState(null, 'yo', 'l1')).toBe('free');
    expect(sharedState(claim, 'yo', 'l1')).toBe('mine');
    expect(sharedState(claim, null, 'l1')).toBe('taken');
    expect(sharedState(claim, 'otra', 'l1')).toBe('taken');
    expect(sharedState(claim, 'yo', 'l2')).toBe('taken');
    expect(sharedState({ claimerId: 'yo', via: 'friend', linkId: null }, 'yo', 'l1')).toBe('taken');
  });
});

describe('allTaken (cierre anticipado)', () => {
  it('cuenta lo tomado desde este link y lo ya regalado', () => {
    expect(allTaken('l1', [{ linkId: 'l1', status: 'reserved' }, { linkId: null, status: 'gifted' }])).toBe(true);
  });
  it('no cierra si queda algo libre, solo reservado por un amigo o tomado desde otro link activo', () => {
    const mine = { linkId: 'l1', status: 'reserved' };
    expect(allTaken('l1', [mine, null])).toBe(false);
    expect(allTaken('l1', [mine, { linkId: null, status: 'reserved' }])).toBe(false);
    expect(allTaken('l1', [mine, { linkId: 'l2', status: 'reserved' }])).toBe(false);
    expect(allTaken('l1', [])).toBe(false);
  });
});
