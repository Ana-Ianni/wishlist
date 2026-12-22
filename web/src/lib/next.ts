// A dónde volver después de entrar. Solo rutas de la app: nada de otros sitios.
export function safeNext(next: string | null): string {
  return next && /^\/(?![/\\])/.test(next) ? next : '/';
}
