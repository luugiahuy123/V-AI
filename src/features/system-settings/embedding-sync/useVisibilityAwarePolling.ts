import { useEffect, useState } from 'react';

export function useVisibilityAwarePolling(enabled: boolean, intervalMs = 7000): number | false {
  const [isVisible, setIsVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible',
  );

  useEffect(() => {
    const handleVisibility = () => {
      setIsVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  return enabled && isVisible ? intervalMs : false;
}
