"use client";

import { useEffect, useState, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist";

// ✅ 2025 – The ONLY way that works reliably in Next.js App Router (v13/v14/v15)
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export function usePdf(url: string) {
  const [pdf, setPdf] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url) {
      setPdf(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const loadingTask = pdfjsLib.getDocument(url);

    loadingTask.promise
      .then((doc) => {
        if (!cancelled) setPdf(doc);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      loadingTask.destroy().catch(() => {});
    };
  }, [url]);

  const renderPageToCanvas = useCallback(
    async (pageNum: number, canvasEl: HTMLCanvasElement, scale = 1.5) => {
      if (!pdf) throw new Error("PDF not loaded yet");

      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale });

      const context = canvasEl.getContext("2d", { alpha: false });
      if (!context) throw new Error("Failed to get 2D context");

      const dpr = window.devicePixelRatio || 1;

      canvasEl.width = Math.floor(viewport.width * dpr);
      canvasEl.height = Math.floor(viewport.height * dpr);
      canvasEl.style.width = `${viewport.width}px`;
      canvasEl.style.height = `${viewport.height}px`;

      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      context.fillStyle = "white";
      context.fillRect(0, 0, canvasEl.width, canvasEl.height);

      // Cancel previous render
      if ((canvasEl as any).__renderTask?._internalRenderTask) {
        try {
          (canvasEl as any).__renderTask.cancel();
        } catch {}
      }

      // Modern API (pdfjs-dist v4+ / v5+ – 2025)
      const renderTask = page.render({
        canvasContext: context,
        viewport,
      });

      (canvasEl as any).__renderTask = renderTask;

      await renderTask.promise.catch((err) => {
        if (err?.name === "RenderingCancelledException") {
          console.warn(`PDF page ${pageNum} rendering cancelled`);
          return;
        }
        throw err;
      });

      return { width: viewport.width, height: viewport.height };
    },
    [pdf]
  );

  return {
    pdf,
    loading,
    error,
    renderPageToCanvas,
    numPages: pdf?.numPages ?? 0,
  };
}