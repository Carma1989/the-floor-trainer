import React, { useState, useEffect, useRef } from 'react';
import { resolveAssetUrl } from '../utils/assets';

export const LOGO_CATS = new Set(['fashion', 'ai_tools', 'content_tools', 'polish_food_logos']);

export function getCardBg(categoryId) {
  return LOGO_CATS.has(categoryId) ? 'bg-white' : 'bg-[#0a1128]';
}

export function SmartImage({
  src,
  alt = '',
  className = '',
  cardBg = 'bg-[#0a1128]',
  onReady
}) {
  const resolvedSrc = resolveAssetUrl(src);
  const isDataSvg = typeof resolvedSrc === 'string' && resolvedSrc.startsWith('data:image/svg+xml');
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(isDataSvg);
  const imgRef = useRef(null);

  useEffect(() => {
    setError(false);
    const svgNow = typeof resolvedSrc === 'string' && resolvedSrc.startsWith('data:image/svg+xml');
    if (svgNow) {
      setLoaded(true);
      if (onReady) onReady(true);
      return;
    }

    const imgEl = imgRef.current;
    const alreadyCached = Boolean(imgEl && imgEl.complete && imgEl.naturalWidth > 0);
    setLoaded(alreadyCached);
    if (onReady) onReady(alreadyCached);
  }, [resolvedSrc, onReady]);

  const effectiveBg = isDataSvg ? 'bg-[#0a1128]' : cardBg;

  if (!resolvedSrc || error) {
    return (
      <div className={`flex items-center justify-center rounded-3xl select-none ${effectiveBg} ${className}`}>
        <div className="w-16 h-16 rounded-2xl bg-slate-900/10 flex items-center justify-center text-slate-800 font-black text-2xl">
          ?
        </div>
      </div>
    );
  }

  return (
    <div className={`relative flex items-center justify-center rounded-3xl overflow-hidden select-none ${effectiveBg} ${className}`}>
      {!loaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0a1128]">
          <div className="w-8 h-8 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ładowanie...</span>
        </div>
      )}
      <img
        ref={imgRef}
        src={resolvedSrc}
        alt={alt}
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => {
          setLoaded(true);
          if (onReady) onReady(true);
        }}
        onError={() => {
          setError(true);
          if (onReady) onReady(true);
        }}
        className={`w-full h-full object-contain p-0 transition-all duration-200 ${
          loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      />
    </div>
  );
}
