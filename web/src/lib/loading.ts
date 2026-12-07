import { useEffect, useState } from 'react';

// "Primera carga": desde que arranca la app (o se entra a la cuenta) hasta que la primera pantalla
// con datos los trae. Solo ahí va el loader con frases; en el resto, el esqueleto de la pantalla.
let firstLoad = true;

export const isFirstLoad = () => firstLoad;

// Al entrar con email o elegir usuario (sin recargar la página) vuelve a ser primera carga.
// Entrar con Google recarga la app, así que ya arranca así.
export function startFirstLoad() {
  firstLoad = true;
}

// La primera pantalla que se muestra con la cuenta ya lista la cierra (aunque no cargue datos).
export function endFirstLoad() {
  firstLoad = false;
}

// Los loaders esperan un poco antes de aparecer: si los datos llegan rápido, no parpadean.
export function useDelayed(ms = 300): boolean {
  const [shown, setShown] = useState(ms <= 0);
  useEffect(() => {
    if (ms <= 0) return;
    const timer = setTimeout(() => setShown(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return shown;
}
