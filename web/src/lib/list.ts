// Campo propio de una sección (ej.: "Talle" en Ropa). Solo texto corto.
export interface SectionField {
  id: string;
  name: string;
}

export interface Section {
  id: string;
  name: string;
  fields: SectionField[];
}

export interface FieldValue {
  fieldId: string;
  value: string;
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
  // Valores de los campos de su sección.
  fields: FieldValue[];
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

// "Talle: 38", en el orden de los campos de la sección.
export function fieldLabels(section: Section | undefined, values: FieldValue[]): string[] {
  if (!section) return [];
  return section.fields.flatMap((f) => {
    const value = values.find((v) => v.fieldId === f.id)?.value;
    return value ? [`${f.name}: ${value}`] : [];
  });
}

const amount = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

const SYMBOLS: Record<string, string> = { ARS: '$', USD: 'US$ ', EUR: '€ ' };

// Precio discreto: "$24.900", "US$ 129,99"; otras monedas con su código ("BRL 30").
export function priceLabel(price: number | null | undefined, currency = 'ARS'): string | null {
  if (price === null || price === undefined) return null;
  return `${SYMBOLS[currency] ?? `${currency} `}${amount.format(price)}`;
}

// "tienda · $24.900", o lo que haya.
export function itemMeta(store: string | null | undefined, price: number | null | undefined, currency?: string): string {
  return [store, priceLabel(price, currency)].filter(Boolean).join(' · ');
}
