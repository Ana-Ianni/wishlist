import type { FieldValue, Section } from './list';
import type { ExchangeLimit } from './exchanges';

export type Relation = 'self' | 'none' | 'requested' | 'incoming' | 'friends';

export interface FriendSummary {
  handle: string;
  displayName: string | null;
  itemCount: number;
}

export interface FriendsData {
  friends: FriendSummary[];
  incoming: { id: string; handle: string }[];
  outgoing: { handle: string }[];
}

// Estado de un producto visto por un amigo: libre, tomado por otra persona (sin saber quién),
// reservado por vos o ya regalado por vos.
export type FriendItemState = 'free' | 'taken' | 'mine' | 'given';

export interface FriendItem {
  id: string;
  url: string;
  title: string;
  store: string | null;
  price: number | null;
  currency: string;
  note: string | null;
  imageUrl: string | null;
  sectionId: string | null;
  fields: FieldValue[];
  state: FriendItemState;
}

export interface FriendList {
  owner: { handle: string; displayName: string | null };
  // 'exchange': no son amigos, la ves porque te tocó en un amigo invisible vigente.
  access: 'friend' | 'exchange';
  exchanges: ExchangeLimit[];
  sections: Section[];
  items: FriendItem[];
}

export interface Notice {
  id: string;
  type:
    | 'gift_received'
    | 'link_expiring'
    | 'link_settled'
    | 'link_completed'
    | 'friend_request'
    | 'friend_accepted'
    | 'exchange_added'
    | 'exchange_cancelled';
  createdAt: string;
  read: boolean;
  itemId: string | null;
  title: string | null;
  handle: string | null;
  exchangeId: string | null;
  name: string | null;
  // Links temporales: cuántos productos se tomaron y hasta cuándo vale.
  count: number | null;
  endsOn: string | null;
}

// "Hace un momento", "Hace 5 min", "Hace 3 h", "Ayer", "Hace 2 días", y después la fecha.
// Versión corta para el teléfono, a la derecha del aviso: "Ahora", "5 min", "10 h", "Ayer", "3 d".
export function timeAgoShort(iso: string, now = new Date()): string {
  const long = timeAgo(iso, now);
  if (long === 'Hace un momento') return 'Ahora';
  return long.replace(/^Hace (\d+) días$/, '$1 d').replace(/^Hace /, '');
}

export function timeAgo(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return 'Hace un momento';
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24 && date.getDate() === now.getDate()) return `Hace ${hours} h`;
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (days <= 1) return 'Ayer';
  if (days < 7) return `Hace ${days} días`;
  return date.toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });
}
