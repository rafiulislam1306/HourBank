import { useEffect, useState } from 'react';

export interface VisualViewportState {
  /** Visible height in px (shrinks when the Android keyboard opens). */
  height: number;
  /** Offset of the visible region from the layout viewport top. */
  offsetTop: number;
  /** True when the on-screen keyboard is covering a large slice. */
  keyboardOpen: boolean;
}

function readState(): VisualViewportState {
  if (typeof window === 'undefined' || !window.visualViewport) {
    return { height: 0, offsetTop: 0, keyboardOpen: false };
  }
  const vv = window.visualViewport;
  return {
    height: vv.height,
    offsetTop: vv.offsetTop,
    // URL-bar show/hide moves height by ~10%; a keyboard takes 30%+.
    keyboardOpen: vv.height < window.innerHeight * 0.85,
  };
}

/**
 * Track the visual viewport so dialogs can stay above the Android
 * on-screen keyboard. With `interactive-widget=resizes-content` Chrome
 * also shrinks the layout viewport, but visualViewport is the reliable
 * signal across keyboard modes (overlay vs resize) and gesture bars.
 */
export function useVisualViewport(): VisualViewportState {
  const [state, setState] = useState<VisualViewportState>(readState);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setState(readState()));
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  return state;
}
