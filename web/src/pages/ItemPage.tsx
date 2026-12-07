import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, IconButton } from '../components/atoms';
import { AppBar, AppLoader, FormSkeleton, ItemForm, type AuthFailure, type ItemValues } from '../components/organisms';
import { isFirstLoad } from '../lib/loading';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import type { Item, Metadata, Section } from '../lib/list';

function failure(err: unknown): AuthFailure {
  return err instanceof ApiError ? { message: err.message, field: err.field } : { message: 'Algo falló. Probá de nuevo.' };
}

// /agregar y /producto/:id. Pantalla de tarea: sin pestañas, con X para volver.
export function ItemPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const isAdd = !id;
  const [sections, setSections] = useState<Section[]>();
  const [item, setItem] = useState<Item>();
  const [error, setError] = useState<string>();
  const [first] = useState(isFirstLoad);

  useEffect(() => {
    (async () => {
      try {
        const list = await api<{ sections: Section[] }>('/list');
        if (id) setItem((await api<{ item: Item }>(`/list/items/${id}`)).item);
        setSections(list.sections);
      } catch (err) {
        setError(failure(err).message);
      }
    })();
  }, [id]);

  const back = () => navigate(-1);
  const toList = (sectionId?: string | null) => navigate(sectionId ? `/?seccion=${sectionId}` : '/', { replace: true });

  return (
    <ScreenTemplate
      tabs={false}
      appBar={
        <AppBar
          title={isAdd ? 'Agregar producto' : 'Editar producto'}
          start={<IconButton icon="close" label="Cerrar sin guardar" onClick={back} />}
        />
      }
    >
      <div className="ws-screen__pad">
        {error && (
          <>
            <div className="ws-alert" role="alert">
              {error}
            </div>
            <Button onClick={() => toList()}>Volver a mi lista</Button>
          </>
        )}
        {!error && !sections &&
          (first ? <AppLoader /> : <FormSkeleton preview={!isAdd} fields={isAdd ? 3 : 4} label="Cargando el producto" />)}
        {sections && (isAdd || item) && (
          <ItemForm
            mode={isAdd ? 'add' : 'edit'}
            sections={sections}
            item={item}
            defaultSectionId={params.get('seccion')}
            onLookup={async (url) => {
              try {
                return (await api<{ metadata: Metadata }>('/list/preview', { method: 'POST', body: { url } })).metadata;
              } catch (err) {
                return failure(err);
              }
            }}
            onCreateSection={async (name) => {
              try {
                return (await api<{ section: Section }>('/list/sections', { method: 'POST', body: { name } })).section;
              } catch (err) {
                return failure(err);
              }
            }}
            onSubmit={async (values: ItemValues) => {
              try {
                if (isAdd) await api('/list/items', { method: 'POST', body: values });
                else
                  await api(`/list/items/${id}`, {
                    method: 'PATCH',
                    body: {
                      url: values.url,
                      title: values.title,
                      price: values.price,
                      currency: values.currency,
                      note: values.note,
                      sectionId: values.sectionId,
                      fields: values.fields,
                    },
                  });
                toList(values.sectionId);
              } catch (err) {
                return failure(err);
              }
            }}
            onRefresh={async () => {
              try {
                return await api<{ item: Item; title?: string }>(`/list/items/${id}/refresh`, { method: 'POST' });
              } catch (err) {
                return failure(err);
              }
            }}
            onDelete={async () => {
              try {
                await api(`/list/items/${id}`, { method: 'DELETE' });
                toList();
              } catch (err) {
                return failure(err);
              }
            }}
          />
        )}
      </div>
    </ScreenTemplate>
  );
}
