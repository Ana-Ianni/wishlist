import { describe, expect, it } from 'vitest';
import { canRelease, friendItemState, relationOf } from '../src/friends/routes.js';
import { publicNotice } from '../src/notices/routes.js';

describe('relationOf (perfiles privados)', () => {
  const row = (requesterId: string, addresseeId: string, status: 'pending' | 'accepted' | 'rejected') => ({
    requesterId,
    addresseeId,
    status,
  });

  it('distingue a uno mismo, sin relación, enviada, recibida y amigos', () => {
    expect(relationOf('a', 'a', [])).toBe('self');
    expect(relationOf('a', 'b', [])).toBe('none');
    expect(relationOf('a', 'b', [row('a', 'b', 'pending')])).toBe('requested');
    expect(relationOf('a', 'b', [row('b', 'a', 'pending')])).toBe('incoming');
    expect(relationOf('a', 'b', [row('b', 'a', 'accepted')])).toBe('friends');
  });

  it('quien mandó una solicitud rechazada la sigue viendo como enviada', () => {
    expect(relationOf('a', 'b', [row('a', 'b', 'rejected')])).toBe('requested');
  });

  it('quien rechazó puede volver a mandar una solicitud', () => {
    expect(relationOf('b', 'a', [row('a', 'b', 'rejected')])).toBe('none');
  });
});

describe('friendItemState (Tomado es anónimo)', () => {
  it('lo de otra persona es "Tomado", reservado o regalado', () => {
    expect(friendItemState(null, 'yo')).toBe('free');
    expect(friendItemState({ claimerId: 'otra', status: 'reserved', via: 'friend' }, 'yo')).toBe('taken');
    expect(friendItemState({ claimerId: 'otra', status: 'gifted', via: 'friend' }, 'yo')).toBe('taken');
  });

  it('lo mío: reservado o ya regalado', () => {
    expect(friendItemState({ claimerId: 'yo', status: 'reserved', via: 'friend' }, 'yo')).toBe('mine');
    expect(friendItemState({ claimerId: 'yo', status: 'gifted', via: 'friend' }, 'yo')).toBe('given');
  });

  it('lo que tomé desde un link temporal no se puede pasar a "Ya lo compré" acá', () => {
    expect(friendItemState({ claimerId: 'yo', status: 'reserved', via: 'link' }, 'yo')).toBe('taken');
  });
});

describe('canRelease (Liberar)', () => {
  const mine = { claimerId: 'yo', via: 'friend' as const, status: 'reserved' as const };
  it('libera solo una reserva propia hecha desde la lista de amigos', () => {
    expect(canRelease(mine, 'yo')).toBe(true);
  });
  it('no libera lo que ya regalaste: el dueño ya recibió el aviso', () => {
    expect(canRelease({ ...mine, status: 'gifted' }, 'yo')).toBe(false);
  });
  it('no libera lo que tomó otra persona ni lo tomado desde un link', () => {
    expect(canRelease(mine, 'otra')).toBe(false);
    expect(canRelease({ ...mine, via: 'link' }, 'yo')).toBe(false);
    expect(canRelease(null, 'yo')).toBe(false);
  });
});

describe('publicNotice', () => {
  it('el aviso de regalo lleva el producto y nada de quién lo regaló', () => {
    const notice = publicNotice({
      id: 'n1',
      userId: 'duena',
      type: 'gift_received',
      payload: { itemId: 'i1', title: 'Taza', claimerId: 'no-deberia-salir' },
      readAt: null,
      createdAt: new Date('2026-12-07T10:00:00Z'),
    });
    expect(notice).toEqual({
      id: 'n1',
      type: 'gift_received',
      createdAt: new Date('2026-12-07T10:00:00Z'),
      read: false,
      itemId: 'i1',
      title: 'Taza',
      handle: null,
      exchangeId: null,
      name: null,
      count: null,
      endsOn: null,
    });
  });
});
