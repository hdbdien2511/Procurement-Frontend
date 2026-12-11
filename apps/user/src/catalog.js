import { useEffect, useState } from 'react';
import { api } from './api';

export function useCatalog() {
  const [c, setC] = useState(null);
  useEffect(() => {
    Promise.all([api('/catalog'), api('/currencies')])
      .then(([catalog, currencies]) => setC({ ...catalog, currencies }))
      .catch(() => setC(null));
  }, []);
  return c;
}
