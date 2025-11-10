"use client";
import { useEffect, useState, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist";

// ✅ Use the same worker for both local and deployed builds
pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

export function usePdf(url: string) {
  const [pdf, setPdf] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // 🔹 Load the PDF file when URL changes
  useEffect(() => {
    if (!url) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    const loadingTask = pdfjsLib.getDocument(url);

    loadingTask.promise
      .then((doc) => {
        if (!cancelled) setPdf(doc);
      })
      .catch((err) => {
        if (!cancelled) setError(String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Cleanup
    return () => {
      cancelled = true;
      try {
        loadingTask?.destroy?.();
      } catch {
        /* ignore */
      }
    };
  }, [url]);

  // ✅ Safely render a specific PDF page to a canvas
  const renderPageToCanvas = useCallback(
    async (pageNum: number, canvasEl: HTMLCanvasElement, scale = 1) => {
      if (!pdf) throw new Error("PDF not loaded yet");

      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale });

      const context = canvasEl.getContext("2d", { alpha: false });
      if (!context) throw new Error("Failed to get 2D context");

      const devicePixelRatio = window.devicePixelRatio || 1;

      // 🧱 Set up high-resolution buffer
      canvasEl.width = Math.floor(viewport.width * devicePixelRatio);
      canvasEl.height = Math.floor(viewport.height * devicePixelRatio);

      // CSS size (what user sees)
      canvasEl.style.width = `${viewport.width}px`;
      canvasEl.style.height = `${viewport.height}px`;

      // Reset and apply scale for HiDPI
      context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);

      // 🧹 Clear the entire canvas before drawing
      context.fillStyle = "white";
      context.fillRect(0, 0, canvasEl.width, canvasEl.height);

      // Cancel any ongoing render task on this canvas
      if ((canvasEl as any).__renderTask) {
        try {
          (canvasEl as any).__renderTask.cancel();
        } catch {
          /* ignore */
        }
      }

      // Start new render
      const renderTask = page.render({ canvas: canvasEl, canvasContext: context, viewport });
      (canvasEl as any).__renderTask = renderTask;

      await renderTask.promise.catch((err) => {
        if (err?.name === "RenderingCancelledException") {
          console.warn("Render cancelled for page", pageNum);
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