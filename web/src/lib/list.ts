export interface Section {
  id: string;
  name: string;
}

export interface Item {
  id: string;
  url: string;
  title: string;
  store: string | null;
  price: number | null;
  currency: string;
  note: string | null;
  imageUrl: string | null;
  sectionId: string | null;
  // Para el dueño: tomado/regalado sin saber por quién. Lo tomado desde un link activo no aparece.
  taken: boolean;
  gifted: boolean;
}

export interface Metadata {
  title?: string;
  store: string;
  price?: number;
  currency?: string;
  imageUrl?: string;
  // Propuesto desde el link cuando la tienda no deja leer la página.
  suggestedTitle?: string;
}

const amount = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

// Precio discreto: "$24.900"; otras monedas con su código ("USD 30").
export function priceLabel(price: number | null | undefined, currency = 'ARS'): string | null {
  if (price === null || price === undefined) return null;
  return currency === 'ARS' ? `$${amount.format(price)}` : `${currency} ${amount.format(price)}`;
}

// "tienda · $24.900", o lo que haya.
export function itemMeta(store: string | null | undefined, price: number | null | undefined, currency?: string): string {
  return [store, priceLabel(price, currency)].filter(Boolean).join(' · ');
}
