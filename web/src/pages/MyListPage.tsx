import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Fab, IconButton } from '../components/atoms';
import { SectionHeader, ViewToggle, type ListView } from '../components/molecules';
import { AppBar, AppLoader, ListSkeleton, ProductCard, SectionPills } from '../components/organisms';
import { isFirstLoad } from '../lib/loading';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import type { Item, Section } from '../lib/list';

const VIEW_KEY = 'mi-lista:vista';

interface ListData {
  sections: Section[];
  items: Item[];
}

// Cada cuenta tiene una sola lista: se arma agregando productos y, si querés, ordenándolos en secciones.
export function MyListPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const selected = params.get('seccion');
  const [data, setData] = useState<ListData>();
  const [error, setError] = useState<string>();
  const [first] = useState(isFirstLoad);
  // La vista elegida se recuerda en este dispositivo.
  const [view, setView] = useState<ListView>(() => (localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'list'));
  const changeView = (value: ListView) => {
    setView(value);
    localStorage.setItem(VIEW_KEY, value);
  };

  async function load() {
    setError(undefined);
    try {
      setData(await api<ListData>('/list'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos cargar tu lista.');
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const groups = useMemo(() => {
    if (!data) return [];
    const bySection = data.sections
      .filter((s) => selected === null || s.id === selected)
      .map((s) => ({ id: s.id, title: s.name, section: s as Section | undefined, items: data.items.filter((i) => i.sectionId === s.id) }));
    const loose = data.items.filter((i) => i.sectionId === null);
    if (selected === null && loose.length > 0) bySection.push({ id: 'sin-seccion', title: 'Sin sección', section: undefined, items: loose });
    // En "Todo" se ocultan las secciones vacías; elegida a mano, se muestra aunque esté vacía.
    return selected === null ? bySection.filter((g) => g.items.length > 0) : bySection;
  }, [data, selected]);

  const select = (id: string | null) => setParams(id ? { seccion: id } : {}, { replace: true });
  const editSection = (id: string) => navigate(`/seccion/${id}`);
  const add = () => navigate(selected ? `/agregar?seccion=${selected}` : '/agregar');

  async function createSection(name: string) {
    try {
      const res = await api<{ section: Section }>('/list/sections', { method: 'POST', body: { name } });
      setData((d) =>
        d && !d.sections.some((s) => s.id === res.section.id) ? { ...d, sections: [...d.sections, res.section] } : d,
      );
      select(res.section.id);
    } catch (err) {
      return err instanceof ApiError ? err.message : 'No pudimos crear la sección.';
    }
  }

  async function remove(id: string) {
    try {
      await api(`/list/items/${id}`, { method: 'DELETE' });
      setData((d) => d && { ...d, items: d.items.filter((i) => i.id !== id) });
    } catch (err) {
      return err instanceof ApiError ? err.message : 'No pudimos eliminar el producto.';
    }
  }

  const empty = data && data.items.length === 0;

  return (
    <ScreenTemplate
      appBar={
        <AppBar
          root
          title="Mi"
          accent="lista"
          end={
            <>
              {/* En el teléfono el selector de vista va acá; en pantallas grandes, junto a las pills. */}
              {data && !empty && (
                <span className="ws-mobile-only">
                  <ViewToggle value={view} onChange={changeView} />
                </span>
              )}
              <IconButton icon="link" label="Compartir con un link" onClick={() => navigate('/compartir')} />
            </>
          }
        />
      }
      overlay={data && !empty ? <Fab onClick={add}>Agregar</Fab> : undefined}
    >
      {error && (
        <div className="ws-screen__pad">
          <div className="ws-alert" role="alert">
            {error}
          </div>
          <Button onClick={load}>Probar de nuevo</Button>
        </div>
      )}

      {!data && !error && (first ? <AppLoader /> : <ListSkeleton view={view} label="Cargando tu lista" />)}

      {data && (
        <>
          <SectionPills
            sections={data.sections}
            selected={selected}
            onSelect={select}
            onCreate={createSection}
            end={
              !empty && (
                <span className="ws-desktop-only">
                  <ViewToggle value={view} onChange={changeView} />
                </span>
              )
            }
          />

          {empty ? (
            <div className="ws-empty">
              <strong>Tu lista está vacía</strong>
              <span>Pegá el link de algo que te guste, de cualquier tienda, y tus amigos lo van a ver acá.</span>
              <div>
                <Button variant="primary" icon="plus" onClick={add}>
                  Agregar mi primer producto
                </Button>
              </div>
            </div>
          ) : groups.length === 0 || groups.every((g) => g.items.length === 0) ? (
            <div className="ws-empty">
              <span>Esta sección todavía está vacía. Tocá “Agregar” para sumar un producto.</span>
              {selected && (
                <div>
                  <Button icon="edit" onClick={() => editSection(selected)}>
                    Editar sección y sus campos
                  </Button>
                </div>
              )}
            </div>
          ) : (
            groups.map((group) => (
              <section key={group.id} className="ws-screen__pad ws-group" aria-labelledby={`grupo-${group.id}`}>
                <SectionHeader
                  id={`grupo-${group.id}`}
                  title={group.title}
                  count={group.items.length}
                  action={
                    group.section && (
                      <IconButton icon="edit" label={`Editar la sección ${group.title}`} onClick={() => editSection(group.id)} />
                    )
                  }
                />
                <div className={view === 'grid' ? 'ws-items ws-items--grid' : 'ws-items'}>
                  {group.items.map((item) => (
                    <ProductCard
                      key={item.id}
                      item={item}
                      section={group.section}
                      onOpen={() => navigate(`/producto/${item.id}`)}
                      onDelete={() => remove(item.id)}
                      layout={view}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </>
      )}
    </ScreenTemplate>
  );
}
