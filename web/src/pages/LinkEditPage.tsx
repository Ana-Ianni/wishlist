import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, IconButton } from '../components/atoms';
import { AppBar, AppLoader, FormSkeleton, LinkForm, type LinkFailure, type LinkValues } from '../components/organisms';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import type { ShareLink } from '../lib/links';
import type { Item, Section } from '../lib/list';
import { isFirstLoad } from '../lib/loading';

interface Loaded {
  sections: Section[];
  items: Item[];
  initial: LinkValues;
}

// /compartir/:id: editar un link activo (ocasión, fecha, productos, notas) sin cambiar el link.
export function LinkEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [first] = useState(isFirstLoad);
  const [data, setData] = useState<Loaded>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    Promise.all([
      api<{ sections: Section[]; items: Item[] }>('/list'),
      api<{ link: ShareLink; itemIds: string[] }>(`/links/${id}`),
    ])
      .then(([list, { link, itemIds }]) => {
        const shared = new Set(itemIds);
        setData({
          sections: list.sections,
          // Lo ya regalado no se ofrece, salvo que ya esté en el link.
          items: list.items.filter((i) => !i.gifted || shared.has(i.id)),
          initial: { occasion: link.occasion, endsOn: link.endsOn, showNotes: link.showNotes, itemIds },
        });
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'No pudimos cargar el link.'));
  }, [id]);

  async function save(values: LinkValues): Promise<LinkFailure | undefined> {
    try {
      const { link } = await api<{ link: ShareLink }>(`/links/${id}`, { method: 'PATCH', body: values });
      navigate('/compartir', { replace: true, state: { toast: `Guardaste los cambios del link “${link.occasion}”.` } });
    } catch (err) {
      return err instanceof ApiError ? { message: err.message, field: err.field } : { message: 'Algo falló. Probá de nuevo.' };
    }
  }

  return (
    <ScreenTemplate
      tabs={false}
      appBar={
        <AppBar title="Editar link" start={<IconButton icon="close" label="Cerrar sin guardar" onClick={() => navigate('/compartir')} />} />
      }
    >
      <div className="ws-screen__pad ws-screen__pad--fill">
        {error && (
          <>
            <div className="ws-alert" role="alert">
              {error}
            </div>
            <Button onClick={() => navigate('/compartir', { replace: true })}>Volver a mis links</Button>
          </>
        )}
        {!error && !data && (first ? <AppLoader /> : <FormSkeleton fields={4} label="Cargando el link" />)}
        {data && (
          <LinkForm
            sections={data.sections}
            items={data.items}
            initial={data.initial}
            submitLabel="Guardar cambios"
            busyLabel="Guardando…"
            onSubmit={save}
          />
        )}
      </div>
    </ScreenTemplate>
  );
}
