import { Icon } from '../../atoms';

export type ListView = 'list' | 'grid';

interface Props {
  value: ListView;
  onChange: (value: ListView) => void;
}

const OPTIONS: { value: ListView; icon: 'list' | 'grid'; label: string }[] = [
  { value: 'list', icon: 'list', label: 'Ver como lista' },
  { value: 'grid', icon: 'grid', label: 'Ver como grilla' },
];

// Selector de vista de los productos: dos botones, el elegido queda marcado (aria-pressed).
export function ViewToggle({ value, onChange }: Props) {
  return (
    <div className="ws-segmented" role="group" aria-label="Vista de los productos">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          className="ws-segmented__option"
          aria-pressed={value === o.value}
          aria-label={o.label}
          title={o.label}
          onClick={() => onChange(o.value)}
        >
          <Icon name={o.icon} size={20} />
        </button>
      ))}
    </div>
  );
}
