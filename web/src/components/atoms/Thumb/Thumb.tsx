import { useState } from 'react';
import { Icon } from '../Icon/Icon';

// Miniatura del producto. `alt` es el nombre del producto: toda imagen lleva texto alternativo.
export function Thumb({ src, alt }: { src?: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="ws-thumb">
      {src && !failed ? (
        <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <Icon name="image" size={22} />
      )}
    </span>
  );
}
