import { priceLabel } from './list';

// Amigo invisible (SPEC § Amigo invisible). Cada participante solo conoce a quién le regala.
export interface Exchange {
  id: string;
  name: string;
  // Último día, "AAAA-MM-DD".
  endsOn: string;
  priceLimit: number | null;
  currency: string;
  creator: { handle: string };
  isCreator: boolean;
  participants: { handle: string; isYou: boolean }[];
  recipient: { handle: string; isFriend: boolean } | null;
}

// Lo que la lista de una persona sabe de los amigos invisibles en los que le regalás.
export interface ExchangeLimit {
  id: string;
  name: string;
  endsOn: string;
  priceLimit: number | null;
  currency: string;
}

export const MIN_PARTICIPANTS = 3;
export const MAX_DAYS = 90;

const asDate = (iso: string) => new Date(`${iso}T12:00:00`);

// "24 de diciembre".
export const longDate = (iso: string) => asDate(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });

// "24 dic".
export const shortDate = (iso: string) =>
  asDate(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');

// "AAAA-MM-DD" de hoy (en el dispositivo) más `days`.
export function isoFromToday(days = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// "Hasta $20.000".
export const limitLabel = (limit: number, currency: string) => `Hasta ${priceLabel(limit, currency)}`;

// Entra en el límite: precio cargado, en la misma moneda y no más caro. Sin precio o en otra
// moneda no se puede comparar, así que queda afuera del filtro.
export function withinLimit(item: { price: number | null; currency: string }, limit: number, currency: string): boolean {
  return item.price !== null && item.currency === currency && item.price <= limit;
}
