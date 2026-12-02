import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  RotateCcw,
  RotateCw,
  FlipHorizontal2,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  Check,
  AlertCircle,
  Loader2,
  Upload,
} from 'lucide-react';

export interface AvatarEditorModalProps {
  isOpen: boolean;
  imageSrc: string | null; // Data URL, Object URL, or existing avatar HTTPS URL
  onClose: () => void;
  onSave: (croppedFile: File) => Promise<void> | void;
  onPickNewPhoto?: () => void;
}

interface FilterPreset {
  id: string;
  label: string;
  css: string;
}

const FILTER_PRESETS: FilterPreset[] = [
  { id: 'original', label: 'Original', css: 'none' },
  { id: 'vivid', label: 'Vivid', css: 'contrast(1.12) saturate(1.22)' },
  { id: 'warm', label: 'Warm', css: 'sepia(0.18) saturate(1.18) brightness(1.04)' },
  { id: 'cool', label: 'Cool', css: 'contrast(1.05) saturate(0.95) hue-rotate(-10deg) brightness(1.03)' },
  { id: 'bw', label: 'B&W', css: 'grayscale(1) contrast(1.12)' },
];

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const EXPORT_SIZE = 512;

export const AvatarEditorModal: React.FC<AvatarEditorModalProps> = ({
  isOpen,
  imageSrc,
  onClose,
  onSave,
  onPickNewPhoto,
}) => {
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoadingImage, setIsLoadingImage] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [flipX, setFlipX] = useState(false);
  const [filterId, setFilterId] = useState<string>('original');

  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [viewportSize, setViewportSize] = useState<number>(264);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const cropBoxRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Pointer tracking for single-pointer pan + two-finger pinch-to-zoom
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  const activeFilter = FILTER_PRESETS.find((f) => f.id === filterId) || FILTER_PRESETS[0];

  // Measure actual circular crop viewport size (240px mobile, 264px desktop)
  useEffect(() => {
    if (!isOpen) return;
    const el = cropBoxRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setViewportSize(rect.width);
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isOpen]);

  // Reset editing state and load image whenever modal opens or imageSrc changes
  useEffect(() => {
    if (!isOpen || !imageSrc) {
      setNaturalSize(null);
      setLoadError(null);
      setSaveError(null);
      imgRef.current = null;
      return;
    }

    let cancelled = false;
    setIsLoadingImage(true);
    setLoadError(null);
    setSaveError(null);
    setNaturalSize(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setRotation(0);
    setFlipX(false);
    setFilterId('original');

    const img = new Image();
    const isLocalUrl = imageSrc.startsWith('data:') || imageSrc.startsWith('blob:');
    if (!isLocalUrl) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      if (cancelled) return;
      imgRef.current = img;
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
      setIsLoadingImage(false);
    };

    img.onerror = () => {
      if (cancelled) return;
      imgRef.current = null;
      setIsLoadingImage(false);
      setLoadError(
        isLocalUrl
          ? 'Could not load the selected image. Please try another photo.'
          : 'This existing remote photo cannot be cropped due to cross-origin (CORS) restrictions. Please pick a fresh photo from your device.'
      );
    };

    img.src = imageSrc;

    return () => {
      cancelled = true;
    };
  }, [isOpen, imageSrc]);

  // Compute effective oriented dimensions and base scale to cover the circular viewport
  const getBaseScale = useCallback(
    (rot: number, vpSize: number) => {
      if (!naturalSize) return 1;
      const isQuarterTurn = rot % 180 !== 0;
      const effW = isQuarterTurn ? naturalSize.height : naturalSize.width;
      const effH = isQuarterTurn ? naturalSize.width : naturalSize.height;
      if (effW <= 0 || effH <= 0) return 1;
      return Math.max(vpSize / effW, vpSize / effH);
    },
    [naturalSize]
  );

  // Clamp pan offset so the image always covers the circular crop area with zero gaps
  const clampOffset = useCallback(
    (x: number, y: number, zoomVal: number, rot: number, vpSize: number) => {
      if (!naturalSize) return { x: 0, y: 0 };
      const isQuarterTurn = rot % 180 !== 0;
      const effW = isQuarterTurn ? naturalSize.height : naturalSize.width;
      const effH = isQuarterTurn ? naturalSize.width : naturalSize.height;
      const baseScale = getBaseScale(rot, vpSize);
      const displayW = effW * baseScale * zoomVal;
      const displayH = effH * baseScale * zoomVal;

      const maxOffsetX = Math.max(0, (displayW - vpSize) / 2);
      const maxOffsetY = Math.max(0, (displayH - vpSize) / 2);

      return {
        x: Math.max(-maxOffsetX, Math.min(maxOffsetX, x)),
        y: Math.max(-maxOffsetY, Math.min(maxOffsetY, y)),
      };
    },
    [naturalSize, getBaseScale]
  );

  // Re-clamp offset if viewportSize changes (e.g. window resize / orientation change)
  useEffect(() => {
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, rotation, viewportSize));
  }, [viewportSize, zoom, rotation, clampOffset]);

  const applyZoom = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoomRaw.toFixed(3))));
      setZoom(nextZoom);
      setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom, rotation, viewportSize));
    },
    [clampOffset, rotation, viewportSize]
  );

  // Non-passive wheel listener on stage so mouse wheel zoom works without scrolling the modal
  useEffect(() => {
    if (!isOpen) return;
    const stage = stageRef.current;
    if (!stage) return;

    const handleWheel = (e: WheelEvent) => {
      if (!naturalSize) return;
      e.preventDefault();
      const delta = -e.deltaY * 0.0018;
      setZoom((prevZoom) => {
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((prevZoom + delta).toFixed(3))));
        setOffset((prevOffset) => clampOffset(prevOffset.x, prevOffset.y, nextZoom, rotation, viewportSize));
        return nextZoom;
      });
    };

    stage.addEventListener('wheel', handleWheel, { passive: false });
    return () => stage.removeEventListener('wheel', handleWheel);
  }, [isOpen, naturalSize, clampOffset, rotation, viewportSize]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize || isSaving) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      setIsDragging(true);
      pinchStartDistRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartDistRef.current = dist;
      pinchStartZoomRef.current = zoom;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId) || !naturalSize) return;

    const prevPoint = pointersRef.current.get(e.pointerId)!;
    const nextPoint = { x: e.clientX, y: e.clientY };

    if (pointersRef.current.size === 1) {
      const dx = nextPoint.x - prevPoint.x;
      const dy = nextPoint.y - prevPoint.y;
      pointersRef.current.set(e.pointerId, nextPoint);

      setOffset((prev) => clampOffset(prev.x + dx, prev.y + dy, zoom, rotation, viewportSize));
    } else if (pointersRef.current.size === 2) {
      pointersRef.current.set(e.pointerId, nextPoint);
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);

      if (pinchStartDistRef.current && pinchStartDistRef.current > 0) {
        const scaleFactor = dist / pinchStartDistRef.current;
        applyZoom(pinchStartZoomRef.current * scaleFactor);
      }
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    }

    if (pointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      setIsDragging(false);
    }
  };

  const handleRotateLeft = () => {
    const nextRot = (rotation + 270) % 360;
    setRotation(nextRot);
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, nextRot, viewportSize));
  };

  const handleRotateRight = () => {
    const nextRot = (rotation + 90) % 360;
    setRotation(nextRot);
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, nextRot, viewportSize));
  };

  const handleFlipHorizontal = () => {
    setFlipX((prev) => !prev);
  };

  const handleReset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setRotation(0);
    setFlipX(false);
    setFilterId('original');
  };

  const handleSave = async () => {
    const img = imgRef.current;
    if (!img || !naturalSize || isSaving) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      const canvas = document.createElement('canvas');
      canvas.width = EXPORT_SIZE;
      canvas.height = EXPORT_SIZE;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not initialize image export canvas.');
      }

      // Solid backdrop in case source PNG has transparency
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);

      const exportRatio = EXPORT_SIZE / viewportSize;
      const baseScale = getBaseScale(rotation, viewportSize);
      const drawScale = baseScale * zoom * exportRatio;
      const drawW = naturalSize.width * drawScale;
      const drawH = naturalSize.height * drawScale;

      ctx.save();
      ctx.filter = activeFilter.css;
      ctx.translate(EXPORT_SIZE / 2 + offset.x * exportRatio, EXPORT_SIZE / 2 + offset.y * exportRatio);
      if (flipX) {
        ctx.scale(-1, 1);
      }
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92)
      );

      if (!blob) {
        throw new Error('Failed to export cropped avatar image.');
      }

      const file = new File([blob], `avatar-${Date.now()}.jpg`, { type: 'image/jpeg' });
      await onSave(file);
    } catch (err: any) {
      setSaveError(
        err?.message || 'Unable to export cropped image. Try picking a photo directly from your device.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen || !imageSrc) return null;

  const baseScale = getBaseScale(rotation, viewportSize);
  const previewScale = baseScale * zoom;
  const previewW = naturalSize ? naturalSize.width * previewScale : 0;
  const previewH = naturalSize ? naturalSize.height * previewScale : 0;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Profile Picture"
    >
      <div className="w-full max-w-md rounded-2xl bg-slate-950 text-white border border-white/10 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div>
            <h3 className="text-sm font-bold text-white">Edit Profile Picture</h3>
            <p className="text-[11px] text-slate-400">Drag to reposition, pinch or slide to zoom</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
            aria-label="Close editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Error Banner */}
          {(loadError || saveError) && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-200 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{loadError || saveError}</span>
              </div>
              {onPickNewPhoto && (
                <button
                  type="button"
                  onClick={onPickNewPhoto}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium text-[11px] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Choose Photo from Device
                </button>
              )}
            </div>
          )}

          {/* Interactive Circular Crop Stage */}
          <div className="flex justify-center">
            <div
              ref={stageRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              style={{ touchAction: 'none' }}
              className={`relative w-[280px] h-[280px] sm:w-[312px] sm:h-[312px] rounded-2xl bg-zinc-950 border border-white/10 overflow-hidden select-none flex items-center justify-center ${
                naturalSize ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
              }`}
            >
              {isLoadingImage && (
                <div className="flex flex-col items-center gap-2 text-slate-400 text-xs z-20">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
                  <span>Loading photo...</span>
                </div>
              )}

              {naturalSize && (
                <img
                  src={imageSrc}
                  alt="Crop preview"
                  draggable={false}
                  crossOrigin={
                    imageSrc.startsWith('data:') || imageSrc.startsWith('blob:')
                      ? undefined
                      : 'anonymous'
                  }
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: `${previewW}px`,
                    height: `${previewH}px`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    transformOrigin: '0 0',
                    transform: `translate(${offset.x}px, ${offset.y}px) scaleX(${flipX ? -1 : 1}) rotate(${rotation}deg) translate(-50%, -50%)`,
                    filter: activeFilter.css,
                    willChange: 'transform, filter',
                  }}
                  className="pointer-events-none select-none"
                />
              )}

              {/* Circular Cutout Mask + Rule-of-Thirds Grid */}
              <div
                ref={cropBoxRef}
                style={{ boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.65)' }}
                className="relative w-[240px] h-[240px] sm:w-[264px] sm:h-[264px] rounded-full border-2 border-white/80 pointer-events-none z-10 overflow-hidden"
              >
                {/* Rule-of-thirds overlay shown while dragging */}
                <div
                  className={`absolute inset-0 transition-opacity duration-150 ${
                    isDragging ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <div className="absolute left-1/3 top-0 bottom-0 border-l border-dashed border-white/40" />
                  <div className="absolute left-2/3 top-0 bottom-0 border-l border-dashed border-white/40" />
                  <div className="absolute top-1/3 left-0 right-0 border-t border-dashed border-white/40" />
                  <div className="absolute top-2/3 left-0 right-0 border-t border-dashed border-white/40" />
                </div>
              </div>
            </div>
          </div>

          {/* Zoom Slider & Stepper */}
          <div className="flex items-center gap-2.5 px-1">
            <button
              type="button"
              onClick={() => applyZoom(zoom - 0.15)}
              disabled={!naturalSize || zoom <= MIN_ZOOM || isSaving}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white disabled:opacity-40 transition-colors"
              aria-label="Zoom out"
              title="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={!naturalSize || isSaving}
              onChange={(e) => applyZoom(parseFloat(e.target.value))}
              aria-label="Zoom level"
              className="flex-1 h-1.5 bg-white/15 rounded-lg appearance-none cursor-pointer accent-indigo-500 disabled:opacity-40"
            />

            <button
              type="button"
              onClick={() => applyZoom(zoom + 0.15)}
              disabled={!naturalSize || zoom >= MAX_ZOOM || isSaving}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white disabled:opacity-40 transition-colors"
              aria-label="Zoom in"
              title="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <span className="text-[11px] font-mono text-slate-400 w-10 text-right tabular-numbers">
              {zoom.toFixed(1)}x
            </span>
          </div>

          {/* Rotate, Flip & Reset Controls */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleRotateLeft}
              disabled={!naturalSize || isSaving}
              className="flex flex-col items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-[11px] font-medium disabled:opacity-40 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Left</span>
            </button>
            <button
              type="button"
              onClick={handleRotateRight}
              disabled={!naturalSize || isSaving}
              className="flex flex-col items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-[11px] font-medium disabled:opacity-40 transition-colors"
            >
              <RotateCw className="w-4 h-4" />
              <span>Right</span>
            </button>
            <button
              type="button"
              onClick={handleFlipHorizontal}
              disabled={!naturalSize || isSaving}
              className={`flex flex-col items-center justify-center gap-1 py-2 px-2 rounded-xl text-[11px] font-medium disabled:opacity-40 transition-colors ${
                flipX
                  ? 'bg-indigo-600/30 border border-indigo-500/60 text-indigo-300'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <FlipHorizontal2 className="w-4 h-4" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={!naturalSize || isSaving}
              className="flex flex-col items-center justify-center gap-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-[11px] font-medium disabled:opacity-40 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reset</span>
            </button>
          </div>

          {/* Photo Filters Strip */}
          <div>
            <div className="text-[11px] font-medium text-slate-400 mb-2">Photo Filter</div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {FILTER_PRESETS.map((preset) => {
                const isSelected = filterId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!naturalSize || isSaving}
                    onClick={() => setFilterId(preset.id)}
                    className={`flex flex-col items-center gap-1 shrink-0 p-1.5 rounded-xl border transition-all disabled:opacity-40 ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/40'
                        : 'border-white/10 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden bg-zinc-900 border border-white/10">
                      {naturalSize ? (
                        <img
                          src={imageSrc}
                          alt={preset.label}
                          draggable={false}
                          crossOrigin={
                            imageSrc.startsWith('data:') || imageSrc.startsWith('blob:')
                              ? undefined
                              : 'anonymous'
                          }
                          style={{ filter: preset.css }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-zinc-800" />
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-medium ${
                        isSelected ? 'text-indigo-300' : 'text-slate-400'
                      }`}
                    >
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-white/10 bg-black/30 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl border border-white/10 text-slate-300 hover:text-white hover:bg-white/5 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!naturalSize || !!loadError || isSaving}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-indigo-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Save Photo</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
