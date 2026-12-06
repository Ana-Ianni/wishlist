import { Icon } from '../../atoms';
import { PASSWORD_RULES } from '../../../lib/password';

// Requisitos de la contraseña nueva, tildados a medida que se escribe.
// Lo anuncia el campo con aria-describedby; no es una región viva para no interrumpir cada tecla.
export function PasswordChecklist({ id, value }: { id: string; value: string }) {
  return (
    <ul id={id} className="ws-rules" aria-label="La contraseña necesita">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(value);
        return (
          <li key={rule.id} className={met ? 'ws-rules__item ws-rules__item--met' : 'ws-rules__item'}>
            {met ? <Icon name="check" size={16} /> : <span className="ws-rules__dot" aria-hidden="true" />}
            {rule.label}
            <span className="ws-sr-only">{met ? ': listo' : ': falta'}</span>
          </li>
        );
      })}
    </ul>
  );
}
