"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface OptimizedImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  sizes?: string;
  priority?: boolean;
  className?: string;
  containerClassName?: string;
  objectFit?: "cover" | "contain" | "fill" | "none" | "scale-down";
  placeholder?: "blur" | "empty";
  blurDataURL?: string;
  quality?: number;
  loading?: "eager" | "lazy";
  onLoad?: () => void;
  onError?: () => void;
}

/**
 * OptimizedImage wraps Next.js Image with additional optimizations:
 * - Lazy loading for below-fold images
 * - Blur placeholder for better LCP
 * - Proper sizing and srcset
 * - Accessibility attributes
 * - Loading state handling
 * 
 * Usage:
 * ```tsx
 * // Hero image (above fold)
 * <OptimizedImage
 *   src="/hero.jpg"
 *   alt="Event venue"
 *   priority
 *   width={1200}
 *   height={600}
 * />
 * 
 * // Card image (below fold)
 * <OptimizedImage
 *   src="/vendor.jpg"
 *   alt="Vendor photo"
 *   width={400}
 *   height={300}
 *   sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
 * />
 * ```
 */
export function OptimizedImage({
  src,
  alt,
  width,
  height,
  fill = false,
  sizes,
  priority = false,
  className,
  containerClassName,
  objectFit = "cover",
  placeholder = "empty",
  blurDataURL,
  quality = 75,
  loading,
  onLoad,
  onError,
}: OptimizedImageProps) {
  const [isLoading, setIsLoading] = useState(!priority);
  const [hasError, setHasError] = useState(false);

  const handleLoad = () => {
    setIsLoading(false);
    onLoad?.();
  };

  const handleError = () => {
    setIsLoading(false);
    setHasError(true);
    onError?.();
  };

  // Determine loading strategy
  const loadingStrategy = loading ?? (priority ? "eager" : "lazy");

  return (
    <div
      className={cn(
        "relative overflow-hidden",
        fill && "h-full w-full",
        containerClassName
      )}
      style={!fill ? { width, height } : undefined}
    >
      {/* Loading placeholder */}
      {isLoading && (
        <div
          className="absolute inset-0 animate-pulse bg-zinc-200"
          aria-hidden="true"
        />
      )}
      
      {/* Error fallback */}
      {hasError ? (
        <div
          className="flex h-full w-full items-center justify-center bg-zinc-100 text-zinc-400"
          role="img"
          aria-label={`Failed to load: ${alt}`}
        >
          <svg
            className="size-8"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </div>
      ) : (
        <Image
          src={src}
          alt={alt}
          width={fill ? undefined : width}
          height={fill ? undefined : height}
          fill={fill}
          sizes={sizes}
          priority={priority}
          quality={quality}
          loading={loadingStrategy}
          placeholder={placeholder}
          blurDataURL={blurDataURL}
          onLoad={handleLoad}
          onError={handleError}
          className={cn(
            "transition-opacity duration-300",
            objectFit === "cover" && "object-cover",
            objectFit === "contain" && "object-contain",
            objectFit === "fill" && "object-fill",
            objectFit === "none" && "object-none",
            objectFit === "scale-down" && "object-scale-down",
            isLoading && "opacity-0",
            className
          )}
        />
      )}
    </div>
  );
}
