import { useEffect, useState } from 'react';
import { useDelayed } from '../../../lib/loading';

const PHRASES = ['Contando regalos…', 'Espiando vidrieras…', 'Sacudiendo paquetes…', 'Alisando el papel…', 'Buscando la cinta…'];
const STEP_MS = 1800;
// La frase sale del reloj y no de un contador: si el loader se monta de nuevo (de la cuenta a la
// pantalla), sigue la misma frase en vez de volver a la primera.
const started = Date.now();
const phraseNow = () => Math.floor((Date.now() - started) / STEP_MS) % PHRASES.length;
// Cuándo se vio por última vez: si el loader pasa de la cuenta a la pantalla, aparece sin esperar.
let lastSeen = 0;

// Loader de primera carga: pantalla entera, tres puntos y frases que rotan.
// Las frases son decorativas (aria-hidden); el lector anuncia una sola vez "Cargando".
export function AppLoader() {
  const [continues] = useState(() => Date.now() - lastSeen < 1000);
  const shown = useDelayed(continues ? 0 : 300);
  const [phrase, setPhrase] = useState(phraseNow);
  useEffect(() => {
    const timer = setInterval(() => setPhrase(phraseNow()), 300);
    return () => {
      clearInterval(timer);
      lastSeen = Date.now();
    };
  }, []);
  return (
    <div className="ws-splash" role="status">
      <span className="ws-sr-only">Cargando</span>
      {shown && (
        <>
          <span className="ws-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <p key={phrase} className="ws-splash__phrase" aria-hidden="true">
            {PHRASES[phrase]}
          </p>
        </>
      )}
    </div>
  );
}
