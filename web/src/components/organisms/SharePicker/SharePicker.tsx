import { useState } from 'react';
import { IconButton } from '../../atoms';
import type { Item, Section } from '../../../lib/list';

interface Props {
  sections: Section[];
  items: Item[];
  picked: Set<string>;
  onChange: (picked: Set<string>) => void;
}

// Qué se comparte en un link: la casilla de cada sección marca todos sus productos, y al abrirla
// se eligen de a uno. Lo que no tiene sección va en su propio grupo.
export function SharePicker({ sections, items, picked, onChange }: Props) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const groups = [
    ...sections.map((s) => ({ id: s.id, title: s.name, items: items.filter((i) => i.sectionId === s.id) })),
    { id: 'sin-seccion', title: 'Sin sección', items: items.filter((i) => i.sectionId === null) },
  ].filter((g) => g.items.length > 0);

  const set = (ids: string[], on: boolean) => {
    const next = new Set(picked);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    onChange(next);
  };

  const toggleOpen = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <ul className="ws-share">
      {groups.map((group) => {
        const ids = group.items.map((i) => i.id);
        const count = ids.filter((id) => picked.has(id)).length;
        const all = count === ids.length;
        const expanded = open.has(group.id);
        return (
          <li key={group.id}>
            <div className="ws-share__row">
              <label className="ws-check">
                <input
                  type="checkbox"
                  checked={all}
                  ref={(el) => {
                    if (el) el.indeterminate = count > 0 && !all;
                  }}
                  onChange={() => set(ids, !all)}
                />
                <span className="ws-share__name">
                  {group.title}
                  <span className="ws-muted">
                    {' · '}
                    {count > 0 && !all ? `${count} de ${ids.length}` : ids.length === 1 ? '1 producto' : `${ids.length} productos`}
                  </span>
                </span>
              </label>
              <IconButton
                icon="down"
                label={`Elegir productos de ${group.title}`}
                aria-expanded={expanded}
                onClick={() => toggleOpen(group.id)}
              />
            </div>
            {expanded && (
              <ul className="ws-share__items" aria-label={`Productos de ${group.title}`}>
                {group.items.map((item) => (
                  <li key={item.id}>
                    <label className="ws-check">
                      <input type="checkbox" checked={picked.has(item.id)} onChange={() => set([item.id], !picked.has(item.id))} />
                      <span className="ws-share__name">{item.title}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
