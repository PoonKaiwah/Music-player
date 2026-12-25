import React, { useEffect, useState } from 'react';
import { generateArtworkPlaceholder } from '@/utils/format';

interface ArtworkImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  title: string;
  seed?: string;
}

/**
 * Resilient cover artwork image that gracefully falls back to a crisp Apple-style
 * gradient SVG monogram if a decentralized Audius node or radio favicon fails to load.
 */
export const ArtworkImg: React.FC<ArtworkImgProps> = ({ src, title, seed = '', alt, ...rest }) => {
  const [imgSrc, setImgSrc] = useState(src || generateArtworkPlaceholder(title, seed));

  useEffect(() => {
    setImgSrc(src || generateArtworkPlaceholder(title, seed));
  }, [src, title, seed]);

  return (
    <img
      {...rest}
      src={imgSrc}
      alt={alt || title}
      referrerPolicy="no-referrer"
      onError={() => {
        const fallback = generateArtworkPlaceholder(title, seed);
        if (imgSrc !== fallback) {
          setImgSrc(fallback);
        }
      }}
    />
  );
};
