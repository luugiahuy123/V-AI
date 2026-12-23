import React, { useEffect, useState } from 'react';
import { cn } from '@/utils/cn';

export interface AvatarProps {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeMap = {
  sm: 'h-7 w-7 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 sm:h-20 sm:w-20 text-xl sm:text-2xl',
};

export const Avatar: React.FC<AvatarProps> = ({ name, src, size = 'md', className }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const trimmedSrc = src?.trim();

  if (trimmedSrc && !imgError) {
    return (
      <img
        src={trimmedSrc}
        alt={name}
        onError={() => setImgError(true)}
        className={cn(
          'rounded-full object-cover shrink-0 border border-border bg-primary-light',
          sizeMap[size],
          className,
        )}
      />
    );
  }

  return (
    <div
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-primary-light font-semibold text-primary border border-primary/15',
        sizeMap[size],
        className,
      )}
      aria-label={name}
    >
      {initials || 'VG'}
    </div>
  );
};
