"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import PdfPage from "@/components/pdf/PdfPage";
import { usePdf } from "@/hooks/usePdf";

type Props = {
  url: string;
  documentId?: string;
};

export default function PdfViewer({ url, documentId }: Props) {
  const { pdf, loading, error, numPages } = usePdf(url);
  const [scale, setScale] = useState<number>(1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [basePageWidth, setBasePageWidth] = useState<number | null>(null);

  // ------------------------------------------------------------------
  // Capture first page natural width (at scale=1) so we can fit-to-width
  // ------------------------------------------------------------------
  const handleFirstPageRendered = useCallback(
    (dims: { width: number }) => {
      if (!basePageWidth) setBasePageWidth(dims.width);
    },
    [basePageWidth]
  );

  // ------------------------------------------------------------------
  // Fit-to-width: compute scale so page CSS width == container inner width
  // ------------------------------------------------------------------
  const fitToWidth = useCallback(() => {
    if (!containerRef.current || !basePageWidth) return;

    // compute inner available width (account for padding)
    const style = getComputedStyle(containerRef.current);
    const padLeft = parseFloat(style.paddingLeft || "0");
    const padRight = parseFloat(style.paddingRight || "0");
    const innerWidth = Math.max(
      0,
      containerRef.current.clientWidth - padLeft - padRight
    );

    // newScale so that page CSS width == innerWidth
    const newScale = innerWidth / basePageWidth;
    setScale(newScale);
  }, [basePageWidth]);

  // Fit once after first page width captured
  useEffect(() => {
    if (basePageWidth) fitToWidth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basePageWidth]);

  // ------------------------------------------------------------------
  // Controls to prevent accidental layout resize:
  // - The outer container below is explicitly fixed to 100% width / maxWidth 100%
  // - The inner content uses `display: inline-block` so it grows but does not force the container
  // ------------------------------------------------------------------
  return (
    <div className="flex flex-col w-full h-full min-w-0">
      {/* Controls */}
      <div className="flex items-center gap-2 mb-2 shrink-0">
        <button
          onClick={() => setScale((s) => Math.max(0.25, +(s - 0.25).toFixed(3)))}
          className="px-2 py-1 border rounded"
        >
          -
        </button>

        <span className="text-sm">Zoom {Math.round(scale * 100)}%</span>

        <button
          onClick={() => setScale((s) => Math.min(4, +(s + 0.25).toFixed(3)))}
          className="px-2 py-1 border rounded"
        >
          +
        </button>

        <button onClick={fitToWidth} className="px-2 py-1 border rounded bg-gray-100">
          Fit
        </button>
      </div>

      {/* Viewer box: fixed box that NEVER resizes on zoom.
          - IMPORTANT: parent must allow shrink (add `min-w-0` to the parent flex container)
          - This div provides internal scrollbars when the content is larger.
      */}
      <div
        ref={containerRef}
        className="flex-1 bg-gray-100 rounded-md shadow-inner p-4"
        style={{
          height: "80vh", // fixed viewer height; adjust as needed
          maxHeight: "80vh",
          width: "100%",
          maxWidth: "100%",
          boxSizing: "border-box",
          overflowX: "auto",
          overflowY: "auto",
        }}
      >
        {/* Inner content wrapper:
            - display: inline-block keeps content from forcing container width.
            - margin: 0 auto centers the content in the viewer.
            - When PDF pages grow wider than the container, scrollbars appear inside container.
        */}
        <div
          className="flex flex-col items-center"
          style={{
            display: "inline-block",
            textAlign: "center",
            // no width here; PdfPage will set canvas widths via styles, inner content can become wider
            // but because the container has maxWidth:100% the viewer box itself won't grow.
          }}
        >
          {loading && <div>Loading document…</div>}
          {error && <div className="text-red-600">Failed to load PDF: {String(error)}</div>}

          {Array.from({ length: numPages || 0 }).map((_, idx) => (
            <div key={idx} style={{ marginBottom: 16 }}>
              <PdfPage
                url={url}
                pageNumber={idx + 1}
                scale={scale}
                onRendered={idx === 0 ? handleFirstPageRendered : undefined}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
