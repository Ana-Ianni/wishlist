// Misma regla que valida la API (api/src/auth/validation.ts).
export const PASSWORD_RULES = [
  { id: 'length', label: 'Al menos 8 caracteres', test: (v: string) => v.length >= 8 },
  { id: 'number', label: 'Un número', test: (v: string) => /\d/.test(v) },
  { id: 'symbol', label: 'Un símbolo, como ! # $ o *', test: (v: string) => /[^\p{L}\p{N}\s]/u.test(v) },
] as const;

export function passwordIsStrong(value: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(value));
}
