import React, { useId } from 'react';

interface BrandLogoIconProps {
  className?: string;
  size?: number;
  color?: string;
}

/**
 * Official VideoTurbo solid lightning bolt icon with center play-triangle cutout.
 */
export function BrandLogoIcon({
  className = 'w-5 h-5',
  size,
  color = 'currentColor',
}: BrandLogoIconProps) {
  const maskId = useId();

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="5 3 22 26"
      fill="none"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect width="32" height="32" fill="white" />
          {/* Center play triangle cutout */}
          <path d="M14.7 13.7L18.9 16.0L14.7 18.3V13.7Z" fill="black" />
        </mask>
      </defs>
      <path
        d="M19.8 4.2C20.2 3.7 20.9 4.0 20.8 4.7L18.4 13.5H25.2C25.8 13.5 26.2 14.2 25.8 14.7L12.6 27.9C12.1 28.4 11.4 28.0 11.6 27.3L14.2 18.3H7.2C6.6 18.3 6.2 17.6 6.6 17.1L19.8 4.2Z"
        fill={color}
        mask={`url(#${maskId})`}
      />
    </svg>
  );
}
