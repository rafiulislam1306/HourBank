import { useEffect, useState } from 'react';
import { GlassToaster } from '@/components/liquid-glass/glass-toast';

export function ToastContainer() {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <GlassToaster
      side="bottom"
      align="end"
      offset={isDesktop ? 20 : 80}
      title="Activity"
    />
  );
}
