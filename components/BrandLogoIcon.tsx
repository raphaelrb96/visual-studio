import React from 'react';

interface BrandLogoIconProps {
  className?: string;
  size?: number;
  color?: string;
}

/**
 * Logomarca oficial do Vídeo Turbo.
 */
export function BrandLogoIcon({
  className = 'w-5 h-5',
  size,
}: BrandLogoIconProps) {
  return (
    <img
      src="/brand/logo.jpg"
      alt="Vídeo Turbo"
      width={size}
      height={size}
      className={`${className} object-cover rounded-lg`}
    />
  );
}
