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
  const { pdf } = usePdf(url);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [pageSize, setPageSize] = useState<{ w: number; h: number } | null>(
    null
  );

  useEffect(() => {
    let mounted = true;
    const canvas = canvasRef.current;
    if (!canvas || !pdf) return;

    (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale });
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("No 2D context");

        const dpr = window.devicePixelRatio || 1;

        // ✅ Backing store size (high DPI)
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);

        // ✅ CSS display size
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        canvas.style.display = "block";
        canvas.style.margin = "0 auto";

        // ✅ Reset + clear before applying transform
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);

        // ✅ Apply device pixel ratio transform
        context.setTransform(dpr, 0, 0, dpr, 0, 0);

        // ✅ Cancel any previous render in progress
        if ((canvas as any).__renderTask) {
          try {
            (canvas as any).__renderTask.cancel();
          } catch {}
        }

        // ✅ Render page
        const renderTask = page.render({
          canvasContext: context,
          viewport,
          canvas, // required for PDF.js v4+
        });
        (canvas as any).__renderTask = renderTask;

        await renderTask.promise;
        (canvas as any).__renderTask = null;

        if (!mounted) return;

        // ✅ Update size for wrapper alignment
        setPageSize({ w: viewport.width, h: viewport.height });
        if (wrapperRef.current) {
          wrapperRef.current.style.width = `${Math.round(viewport.width)}px`;
          wrapperRef.current.style.height = `${Math.round(viewport.height)}px`;
        }

        onRendered?.({ width: viewport.width, height: viewport.height });
      } catch (err) {
        if ((err as any)?.name === "RenderingCancelledException") return;
        console.error("❌ Error rendering PDF page:", err);
      }
    })();

    return () => {
      mounted = false;
      const canvas = canvasRef.current;
      if (canvas && (canvas as any).__renderTask) {
        try {
          (canvas as any).__renderTask.cancel();
        } catch {}
      }
    };
  }, [url, pageNumber, scale, pdf, onRendered]);

  return (
    <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
      <div
        ref={wrapperRef}
        style={{
          position: "relative",
          width: "100%",
          maxWidth: pageSize?.w,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            display: "block",
            background: "#fff",
            boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
            borderRadius: "4px",
          }}
        />
      </div>
    </div>
  );
}