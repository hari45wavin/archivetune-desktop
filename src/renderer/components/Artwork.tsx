import React, { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';

interface ArtworkProps {
  src?: string;
  alt?: string;
  videoId?: string;
  className?: string;
  iconSize?: number;
}

/**
 * Shared artwork renderer with referrerPolicy="no-referrer" and automatic
 * YouTube thumbnail fallback so tracks never get stuck showing placeholder icons.
 */
export default function Artwork({
  src,
  alt = '',
  videoId,
  className = 'w-full h-full object-cover',
  iconSize = 20,
}: ArtworkProps) {
  const [activeSrc, setActiveSrc] = useState<string>(src || '');
  const [triedFallback, setTriedFallback] = useState(false);

  useEffect(() => {
    setActiveSrc(src || '');
    setTriedFallback(false);
  }, [src, videoId]);

  const handleError = () => {
    if (!triedFallback && videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      const mqUrl = `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
      if (activeSrc !== mqUrl) {
        setTriedFallback(true);
        setActiveSrc(mqUrl);
        return;
      }
    }
    setActiveSrc('');
  };

  if (!activeSrc) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-surface-container-high text-on-surface-variant/50">
        <Disc3 size={iconSize} />
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={handleError}
      className={className}
    />
  );
}
