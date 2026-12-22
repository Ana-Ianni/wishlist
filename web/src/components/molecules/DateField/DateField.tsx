import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Icon, IconButton } from '../../atoms';
import { addDaysIso, addMonthsIso, fieldDate, monthOf, monthTitle, monthWeeks, spokenDate, weekdayOf } from '../../../lib/dates';
import { isoFromToday } from '../../../lib/exchanges';

interface Props {
  label: string;
  // "AAAA-MM-DD", o vacío si todavía no se eligió.
  value: string;
  onChange: (iso: string) => void;
  min: string;
  max: string;
  helper?: string;
  error?: string;
}

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

// Calendario propio de la app: flota debajo del campo sin mover lo que sigue, lunes primero. Con el teclado: flechas
// para moverse por día o semana, RePág/AvPág por mes, Inicio/Fin por semana, Escape para cerrar.
export function DateField({ label, value, onChange, min, max, helper, error }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  // Día con el foco; define también el mes que se ve.
  const [cursor, setCursor] = useState(value || min);
  const moveFocus = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const hint = error ?? helper;
  const month = monthOf(cursor);
  const today = isoFromToday(0);

  useEffect(() => {
    if (!open || !moveFocus.current) return;
    moveFocus.current = false;
    grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
  }, [open, cursor]);

  // Flota sobre el formulario: se cierra al tocar afuera, y si no entra en la pantalla se acomoda.
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector('.ws-cal')?.scrollIntoView({ block: 'nearest' });
    const onPointerDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const clamp = (iso: string) => (iso < min ? min : iso > max ? max : iso);

  function toggle() {
    if (!open) {
      setCursor(clamp(value || min));
      moveFocus.current = true;
    }
    setOpen((o) => !o);
  }

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function pick(iso: string) {
    if (iso < min || iso > max) return;
    onChange(iso);
    close();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (!grid.current?.contains(event.target as Node)) return;
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDaysIso(cursor, -1),
      ArrowRight: () => addDaysIso(cursor, 1),
      ArrowUp: () => addDaysIso(cursor, -7),
      ArrowDown: () => addDaysIso(cursor, 7),
      Home: () => addDaysIso(cursor, -weekdayOf(cursor)),
      End: () => addDaysIso(cursor, 6 - weekdayOf(cursor)),
      PageUp: () => addMonthsIso(cursor, -1),
      PageDown: () => addMonthsIso(cursor, 1),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    const next = clamp(move());
    if (next === cursor) return;
    moveFocus.current = true;
    setCursor(next);
  }

  return (
    <div className="ws-field">
      <span id={`${id}-label`}>{label}</span>
      <div
        ref={box}
        className="ws-datefield"
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
      >
        <button
          ref={trigger}
          id={`${id}-value`}
          type="button"
          className="ws-select"
          aria-labelledby={`${id}-label ${id}-value`}
          aria-describedby={hint ? `${id}-hint` : undefined}
          aria-expanded={open}
          onClick={toggle}
        >
          <span className={value ? undefined : 'ws-datefield__value--empty'}>{value ? fieldDate(value) : 'Elegí una fecha'}</span>
          <Icon name="calendar" size={20} />
        </button>
        {open && (
          <div className="ws-cal" role="group" aria-label={`Calendario: ${label}`} onKeyDown={onKeyDown}>
            <div className="ws-cal__head">
              <IconButton
                icon="back"
                label="Mes anterior"
                disabled={month <= monthOf(min)}
                onClick={() => setCursor(clamp(addMonthsIso(cursor, -1)))}
              />
              <span className="ws-cal__title" aria-live="polite">
                {monthTitle(month)}
              </span>
              <IconButton
                icon="right"
                label="Mes siguiente"
                disabled={month >= monthOf(max)}
                onClick={() => setCursor(clamp(addMonthsIso(cursor, 1)))}
              />
            </div>
            <div ref={grid} className="ws-cal__grid">
              {/* Cada día ya dice su nombre completo a los lectores de pantalla. */}
              {WEEKDAYS.map((day, i) => (
                <span key={i} className="ws-cal__dow" aria-hidden="true">
                  {day}
                </span>
              ))}
              {monthWeeks(month).flat().map((day, i) =>
                day ? (
                  <button
                    key={day}
                    type="button"
                    className="ws-cal__day"
                    tabIndex={day === cursor ? 0 : -1}
                    aria-label={spokenDate(day)}
                    aria-pressed={day === value}
                    aria-current={day === today ? 'date' : undefined}
                    aria-disabled={day < min || day > max || undefined}
                    onClick={() => pick(day)}
                  >
                    {Number(day.slice(8))}
                  </button>
                ) : (
                  <span key={i} />
                ),
              )}
            </div>
          </div>
        )}
      </div>
      {hint && (
        <span id={`${id}-hint`} className={error ? 'ws-error' : 'ws-helper'} role={error ? 'alert' : undefined}>
          {hint}
        </span>
      )}
    </div>
  );
}
