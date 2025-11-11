"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePdf } from "@/hooks/usePdf";

export default function PdfPage({
  url,
  pageNumber,
  scale = 1,
  onRendered,
}: {
  url: string;
  pageNumber: number;
  scale?: number;
  onRendered?: (info: { width: number; height: number }) => void;
}) {
  const { renderPageToCanvas } = usePdf(url);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [pageSize, setPageSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    let mounted = true;
    const canvas = canvasRef.current;
    if (!canvas) return;

    (async () => {
      try {
        const dims = await renderPageToCanvas(pageNumber, canvas, scale);
        if (!mounted) return;

        setPageSize({ w: dims.width, h: dims.height });

        // Match wrapper to canvas CSS size
        if (wrapperRef.current) {
          wrapperRef.current.style.width = `${Math.round(dims.width)}px`;
          wrapperRef.current.style.height = `${Math.round(dims.height)}px`;
        }

        onRendered?.({ width: dims.width, height: dims.height });
      } catch (err) {
        console.error("❌ Error rendering PDF page:", err);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [url, pageNumber, scale, renderPageToCanvas, onRendered]);

  return (
    <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
      <div ref={wrapperRef} style={{ position: "relative", width: "100%", maxWidth: pageSize?.w }}>
        <canvas
          ref={canvasRef}
          style={{
            display: "block",
            width: "100%",
            height: "auto",
            background: "#fff",
            boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
          }}
        />
      </div>
    </div>
  );
}
