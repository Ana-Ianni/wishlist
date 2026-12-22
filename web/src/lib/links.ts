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
