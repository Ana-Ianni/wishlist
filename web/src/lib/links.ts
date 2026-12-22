import type { FriendItem } from './friends';
import type { Section } from './list';

// Link temporal del dueño. No dice si alguien tomó algo: eso se sabe recién cuando termina.
export interface ShareLink {
  id: string;
  occasion: string;
  token: string;
  // Último día, "AAAA-MM-DD".
  endsOn: string;
  showNotes: boolean;
  itemCount: number;
}

// La lista vista desde el link.
export interface SharedList {
  occasion: string;
  owner: { handle: string };
  endsOn: string;
  ended: boolean;
  isOwner: boolean;
  sections: Section[];
  items: FriendItem[];
}

export const linkUrl = (token: string) => `${window.location.origin}/l/${token}`;

// Copia un texto que todavía se está armando (el link que crea la API). La copia se pide en el
// mismo toque del botón: si se espera la respuesta primero, algunos navegadores la rechazan.
export async function copyWhenReady(text: Promise<string>): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const blob = text.then((t) => new Blob([t], { type: 'text/plain' }));
      blob.catch(() => {});
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      return true;
    }
  } catch {
    // Se intenta de la forma simple.
  }
  try {
    await navigator.clipboard.writeText(await text);
    return true;
  } catch {
    return false;
  }
}
