"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, ImageOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ImageGallery({
  images,
  emptyLabel = "No photos uploaded for this record.",
}: {
  images: string[];
  emptyLabel?: string;
}) {
  const validImages = images.filter((src) => typeof src === "string" && src.trim().length > 0);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % validImages.length
        );
      }
      if (e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + validImages.length) % validImages.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, validImages.length]);

  if (validImages.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
        <ImageOff className="h-4 w-4 shrink-0" />
        <span>{emptyLabel}</span>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {validImages.map((src, idx) => (
          <button
            key={`${src}-${idx}`}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className="group relative aspect-video overflow-hidden rounded-xl border border-[#E2E8F0] bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`Attachment ${idx + 1}`}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
            <span className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/70 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <Expand className="h-3.5 w-3.5" />
            </span>
          </button>
        ))}
      </div>

      {activeIndex !== null && validImages[activeIndex] ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full screen image preview"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 p-4"
        >
          <div className="mb-3 flex w-full max-w-5xl items-center justify-between text-white">
            <span className="text-xs font-medium text-slate-300">
              Photo {activeIndex + 1} of {validImages.length}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setActiveIndex(null)}
            >
              <X className="h-4 w-4" />
              Close
            </Button>
          </div>
          <div className="relative flex max-h-[80vh] w-full max-w-5xl items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={validImages[activeIndex]}
              alt={`Preview ${activeIndex + 1}`}
              className="max-h-[78vh] max-w-full rounded-xl object-contain"
            />
          </div>
          {validImages.length > 1 ? (
            <div className="mt-4 flex items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setActiveIndex(
                    (activeIndex - 1 + validImages.length) % validImages.length
                  )
                }
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setActiveIndex((activeIndex + 1) % validImages.length)
                }
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
