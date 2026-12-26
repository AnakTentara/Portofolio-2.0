import React, { useState, useRef, useEffect, forwardRef } from 'react';

/**
 * SkeletonImg — drop-in <img> replacement with shimmer skeleton while loading.
 * Supports intrinsic width/height for zero CLS (Cumulative Layout Shift),
 * ref forwarding, and graceful error fallback (never stuck invisible).
 */
const SkeletonImg = forwardRef(function SkeletonImg(
  {
    src,
    alt = '',
    className = '',
    style,
    wrapClassName = '',
    wrapStyle,
    skeletonClass = '',
    fetchPriority,
    loading = 'lazy',
    width,
    height,
    onLoad,
    onError,
    ...rest
  },
  ref
) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const internalRef = useRef(null);
  const imgRef = ref || internalRef;

  // Reset state if src changes dynamically (e.g., inside modal switching projects)
  useEffect(() => {
    setErrored(false);
    const el = typeof imgRef === 'function' ? null : imgRef?.current;
    if (el?.complete && el?.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src, imgRef]);

  return (
    <div
      className={`relative overflow-hidden ${wrapClassName}`}
      style={wrapStyle}
    >
      {/* Shimmer — disappears once image finishes loading */}
      {!loaded && !errored && (
        <div
          className={`absolute inset-0 skeleton-shimmer ${skeletonClass}`}
          aria-hidden="true"
        />
      )}

      {!errored && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          decoding="async"
          fetchpriority={fetchPriority}
          className={`transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'} ${className}`}
          style={style}
          onLoad={(e) => {
            setLoaded(true);
            onLoad?.(e);
          }}
          onError={(e) => {
            setErrored(true);
            setLoaded(true);
            onError?.(e);
          }}
          {...rest}
        />
      )}
    </div>
  );
});

export default SkeletonImg;
