import { useEffect, useState } from 'react';
import { api } from './api';

export function useCatalog() {
  const [c, setC] = useState(null);
  useEffect(() => {
    api('/catalog').then(setC).catch(() => setC(null));
  }, []);
  return c;
}
