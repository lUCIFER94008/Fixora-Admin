"use client";

import React, { useState } from "react";
import { Check, Copy, ExternalLink, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getGoogleMapsUrl } from "@/lib/utils";

export function MapPreviewCard({
  latitude,
  longitude,
  address,
  accuracy,
  source,
  emptyLabel = "No GPS coordinates or address recorded for this entry.",
}: {
  latitude?: number;
  longitude?: number;
  address?: string;
  accuracy?: number;
  source?: string;
  emptyLabel?: string;
}) {
  const [copied, setCopied] = useState(false);
  const hasCoords =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const mapsUrl = getGoogleMapsUrl(latitude, longitude, address);

  if (!hasCoords && (!address || address === "Unspecified Location")) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
        <MapPin className="h-4 w-4 shrink-0" />
        <span>{emptyLabel}</span>
      </div>
    );
  }

  const copyPayload = hasCoords
    ? `${latitude!.toFixed(6)}, ${longitude!.toFixed(6)}${address ? ` — ${address}` : ""}`
    : address || "";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyPayload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const osmEmbedUrl = hasCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${longitude! - 0.01}%2C${latitude! - 0.01}%2C${longitude! + 0.01}%2C${latitude! + 0.01}&layer=mapnik&marker=${latitude}%2C${longitude}`
    : null;

  return (
    <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#2563EB]" />
          <span className="text-xs font-semibold text-[#0F172A]">
            Location Telemetry
          </span>
          {source ? <Badge variant="default">{source.toUpperCase()}</Badge> : null}
          {typeof accuracy === "number" ? (
            <Badge variant="secondary">±{Math.round(accuracy)}m</Badge>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleCopy}>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#16A34A]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied" : "Copy Location"}
          </Button>
          {mapsUrl ? (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#2563EB] px-3 text-xs font-medium text-white hover:bg-[#1D4ED8]"
            >
              Open in Google Maps
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
        </div>
      </div>

      {address ? (
        <p className="text-sm text-[#0F172A]">{address}</p>
      ) : null}

      {hasCoords ? (
        <p className="font-mono text-xs text-[#64748B]">
          Lat: {latitude!.toFixed(6)} · Lng: {longitude!.toFixed(6)}
        </p>
      ) : null}

      {osmEmbedUrl ? (
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <iframe
            title="Location Map Preview"
            src={osmEmbedUrl}
            className="h-48 w-full border-0"
            loading="lazy"
          />
        </div>
      ) : null}
    </div>
  );
}
