import { useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { joinTable } from '@td/core';

/** Abre um link de convite (/join/CODIGO): entra na mesa e vai para ela. */
export function JoinRoute() {
  const { code = '' } = useParams();
  const [state, setState] = useState<{ id: string } | 'bad' | 'net' | null>(null);
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return; once.current = true;
    joinTable(code).then((id) => setState(id ? { id } : 'bad')).catch(() => setState('net'));
  }, [code]);
  if (state && typeof state === 'object') return <Navigate to={`/tables/${state.id}`} replace />;
  return (
    <Box sx={{ display: 'grid', placeItems: 'center', p: 4, gap: 2 }}>
      {!state && <CircularProgress aria-label="entrando na mesa" />}
      {state === 'bad' && <Alert severity="error">Convite inválido, vencido ou esgotado. Peça um novo link ao mestre.</Alert>}
      {state === 'net' && <Alert severity="warning">Sem conexão com o servidor. Tente de novo.</Alert>}
      {state && <Button href="/app/">Ir para minhas mesas</Button>}
    </Box>
  );
}
