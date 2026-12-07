import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, IconButton } from '../components/atoms';
import { AppBar, AppLoader, FormSkeleton, SectionForm, type AuthFailure } from '../components/organisms';
import { isFirstLoad } from '../lib/loading';
import { ScreenTemplate } from '../components/templates';
import { api, ApiError } from '../lib/api';
import type { Section } from '../lib/list';

interface SectionData {
  section: Section;
  usage: Record<string, number>;
  items: number;
}

function failure(err: unknown): AuthFailure {
  return err instanceof ApiError ? { message: err.message, field: err.field } : { message: 'Algo falló. Probá de nuevo.' };
}

// /seccion/:id. Pantalla de tarea: nombre de la sección y sus campos propios.
export function SectionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<SectionData>();
  const [error, setError] = useState<string>();
  const [first] = useState(isFirstLoad);

  useEffect(() => {
    api<SectionData>(`/list/sections/${id}`)
      .then(setData)
      .catch((err) => setError(failure(err).message));
  }, [id]);

  const toList = () => navigate(`/?seccion=${id}`, { replace: true });

  return (
    <ScreenTemplate
      tabs={false}
      appBar={
        <AppBar title="Editar sección" start={<IconButton icon="close" label="Cerrar sin guardar" onClick={() => navigate(-1)} />} />
      }
    >
      <div className="ws-screen__pad ws-screen__pad--fill">
        {error && (
          <>
            <div className="ws-alert" role="alert">
              {error}
            </div>
            <Button onClick={() => navigate('/', { replace: true })}>Volver a mi lista</Button>
          </>
        )}
        {!error && !data && (first ? <AppLoader /> : <FormSkeleton fields={3} label="Cargando la sección" />)}
        {data && (
          <SectionForm
            section={data.section}
            usage={data.usage}
            itemCount={data.items}
            onDelete={async () => {
              try {
                await api(`/list/sections/${id}`, { method: 'DELETE' });
                navigate('/', { replace: true });
              } catch (err) {
                return failure(err).message;
              }
            }}
            onSubmit={async (values) => {
              try {
                await api(`/list/sections/${id}`, { method: 'PATCH', body: values });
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
