import { useState } from 'react';
import { Icon } from '../Icon/Icon';

// Miniatura del producto. La imagen es decorativa: el nombre ya está en la card.
export function Thumb({ src }: { src?: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="ws-thumb" aria-hidden="true">
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <Icon name="image" size={22} />
      )}
    </span>
  );
}
