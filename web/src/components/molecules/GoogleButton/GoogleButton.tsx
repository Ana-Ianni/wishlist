import { useState } from 'react';

// El logo es el archivo oficial de Google, sin recolorear ni redibujar: va en public/brand/google-g.svg.
// Mientras no esté, el botón se muestra solo con el texto.
export function GoogleButton({ href }: { href: string }) {
  const [logoOk, setLogoOk] = useState(true);
  return (
    <a className="ws-google" href={href}>
      {logoOk && (
        <img className="ws-google__logo" src="/brand/google-g.svg" alt="" width={18} height={18} onError={() => setLogoOk(false)} />
      )}
      Continuar con Google
    </a>
  );
}
