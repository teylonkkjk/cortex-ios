import { useEffect } from 'react';

export function useVisualViewport(): void {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const root = document.documentElement;
    const vv = window.visualViewport;

    const syncViewport = () => {
      const height = vv ? vv.height : window.innerHeight;
      const fullHeight = window.innerHeight;
      const keyboardOpen = vv ? fullHeight - vv.height > 120 : false;
      root.style.setProperty('--app-height', `${Math.round(height)}px`);
      root.setAttribute('data-keyboard-open', keyboardOpen ? 'true' : 'false');
    };

    syncViewport();

    if (vv) {
      vv.addEventListener('resize', syncViewport);
      vv.addEventListener('scroll', syncViewport);
    }
    window.addEventListener('resize', syncViewport);

    return () => {
      if (vv) {
        vv.removeEventListener('resize', syncViewport);
        vv.removeEventListener('scroll', syncViewport);
      }
      window.removeEventListener('resize', syncViewport);
    };
  }, []);
}
