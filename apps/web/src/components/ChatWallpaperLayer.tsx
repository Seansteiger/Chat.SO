import React from 'react';
import { WallpaperConfig, getPresetById } from '../hooks/useWallpaper.js';

export interface ChatWallpaperLayerProps {
  wallpaper: WallpaperConfig | null;
}

export const ChatWallpaperLayer: React.FC<ChatWallpaperLayerProps> = ({ wallpaper }) => {
  if (!wallpaper) return null;

  const blurPx = Math.min(12, Math.max(0, wallpaper.blur || 0));
  const dimmingPct = Math.min(80, Math.max(0, wallpaper.dimming || 0));
  const filterStyle: React.CSSProperties = {
    filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
    transform: blurPx > 0 ? 'scale(1.06)' : undefined,
  };

  let backgroundNode: React.ReactNode = null;

  if (wallpaper.type === 'custom') {
    const safeUrl = wallpaper.value.replace(/"/g, '%22').replace(/\n|\r/g, '');
    backgroundNode = (
      <div
        className="absolute inset-0 transition-all duration-300"
        style={{
          backgroundImage: `url("${safeUrl}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          ...filterStyle,
        }}
      />
    );
  } else if (wallpaper.type === 'preset') {
    const preset = getPresetById(wallpaper.value);
    if (!preset) return null;
    backgroundNode = (
      <div
        className="absolute inset-0 transition-all duration-300"
        style={{
          ...preset.previewStyle,
          ...filterStyle,
        }}
      />
    );
  } else {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {backgroundNode}
      <div
        className="absolute inset-0 transition-opacity duration-200"
        style={{ backgroundColor: `rgba(0, 0, 0, ${dimmingPct / 100})` }}
      />
    </div>
  );
};
