import { z } from 'zod';

export const handleSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/^@/, '').toLowerCase())
  .pipe(
    z
      .string()
      .regex(
        /^[a-z0-9_.]{3,20}$/,
        'El usuario tiene que tener entre 3 y 20 caracteres: letras, números, punto o guion bajo.',
      ),
  );

export const emailSchema = z.string().trim().toLowerCase().email('Revisá el email: le falta algo.');

export const passwordSchema = z
  .string()
  .min(8, 'La contraseña tiene que tener al menos 8 caracteres.')
  .max(200, 'La contraseña es demasiado larga.');

export const displayNameSchema = z.string().trim().max(60, 'El nombre puede tener hasta 60 caracteres.').optional();

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  handle: handleSchema,
  displayName: displayNameSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Escribí tu contraseña.'),
});

export const chooseHandleSchema = z.object({
  handle: handleSchema,
  displayName: displayNameSchema,
});

// Devuelve el primer error de zod como { message, field } para mostrar junto al campo.
export function firstIssue(error: z.ZodError): { message: string; field?: string } {
  const issue = error.issues[0];
  const field = issue?.path[0];
  return { message: issue?.message ?? 'Revisá los datos.', field: typeof field === 'string' ? field : undefined };
}

// Destino interno después de entrar: solo rutas propias, nunca otro sitio.
export function safeNext(next: unknown): string {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')
    ? next
    : '/';
}
