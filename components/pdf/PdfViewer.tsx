"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import PdfPage from "@/components/pdf/PdfPage";
import { usePdf } from "@/hooks/usePdf";

import {
  Type,
  Signature,
  MousePointer,
  CheckSquare,
  Calendar,
  Circle,
  Highlighter,
  Image,
  Undo,
  Redo,
  ZoomIn,
  ZoomOut,
  Save,
  Download,
  Printer,
  Maximize,
} from "lucide-react";

const icons: any = {
  Type,
  Signature,
  MousePointer,
  CheckSquare,
  Calendar,
  Circle,
  Highlighter,
  Image,
  Undo,
  Redo,
  ZoomIn,
  ZoomOut,
  Save,
  Download,
  Printer,
  Maximize,
};

// 🧱 Insert tools definition
const insertTools = [
  { icon: "Type", label: "Text Box" },
  { icon: "Signature", label: "Signature" },
  { icon: "MousePointer", label: "Cursor" },
  { icon: "CheckSquare", label: "Checkbox" },
  { icon: "Calendar", label: "Date" },
  { icon: "Circle", label: "Shape" },
  { icon: "Highlighter", label: "Highlight" },
  { icon: "Image", label: "Image" },
];


function ToolButton({
  icon,
  label,
  onClick,
  group,
  activeTool,
  setActiveTool,
}: {
  icon: keyof typeof icons;
  label: string;
  onClick?: () => void;
  group?: "insert" | "other";
  activeTool?: string | null;
  setActiveTool?: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  const Icon = icons[icon];
  const isActive = group === "insert" && activeTool === label;

  return (
    <button
      onClick={() => {
        if (group === "insert" && setActiveTool) {
          // toggle logic for insert tools
          setActiveTool((prev) => (prev === label ? null : label));
        }
        onClick?.();
      }}
      // remove browser tooltip; custom tooltip handles it
      className={`relative flex items-center justify-center w-8 h-8 rounded-md border transition-colors group
        ${
          isActive
            ? "bg-blue-600 text-white border-blue-500" // active state (no hover)
            : "text-gray-700 border-gray-200 hover:bg-gray-100" // normal hover
        }`}
    >
      <Icon size={16} />

      {/* Custom tooltip */}
      <span
        className="absolute bottom-[-1.75rem] left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black px-2 py-1 text-xs text-white opacity-0 pointer-events-none group-hover:opacity-100 transition"
      >
        {label}
      </span>
    </button>
  );
}



type Props = {
  url: string;
  documentId?: string;
};

export default function PdfViewer({ url, documentId }: Props) {
  const { pdf, loading, error, numPages } = usePdf(url);
  const [scale, setScale] = useState(1);
  const [fitScale, setFitScale] = useState(1); // baseline when fit pressed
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

    const style = getComputedStyle(containerRef.current);
    const padLeft = parseFloat(style.paddingLeft || "0");
    const padRight = parseFloat(style.paddingRight || "0");
    const innerWidth =
      containerRef.current.clientWidth - padLeft - padRight;

    const newScale = innerWidth / basePageWidth;
    setFitScale(newScale);  // establish baseline
    setScale(newScale);
  }, [basePageWidth]);


  // ------------------------------------------------------------------
  // Controls to prevent accidental layout resize:
  // - The outer container below is explicitly fixed to 100% width / maxWidth 100%
  // - The inner content uses `display: inline-block` so it grows but does not force the container
  // ------------------------------------------------------------------
  const [activeInsertTool, setActiveInsertTool] = useState<string | null>(null);

  return (
    <div className="flex flex-col w-full h-full min-w-0">
      {/* Controls */}
      {/* === Top Fixed Toolbar === */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 p-2 mb-2 bg-white border-b shadow-sm sticky top-0 z-20"
      >
        {/* --- Insert Tools --- */}
        <div className="flex items-center gap-2">
          {insertTools.map((tool) => (
            <ToolButton
              key={tool.label}
              icon={tool.icon}
              label={tool.label}
              group="insert"
              activeTool={activeInsertTool}
              setActiveTool={setActiveInsertTool}
            />
          ))}
        </div>

        {/* --- Edit / Navigation Tools --- */}
        <div className="flex items-center gap-2">
          <ToolButton icon="Undo" label="Undo" />
          <ToolButton icon="Redo" label="Redo" />
        </div>

        {/* --- Zoom Controls --- */}
        <div className="flex items-center gap-1">
          <ToolButton
            icon="ZoomOut"
            label="Zoom Out"
            onClick={() => setScale((s) => Math.max(0.25 * fitScale, s / 1.25))}
          />
          <span className="text-sm w-12 text-center">{Math.round((scale / fitScale) * 100)}%</span>
          <ToolButton
            icon="ZoomIn"
            label="Zoom In"
            onClick={() => setScale((s) => Math.min(4 * fitScale, s * 1.25))}
          />
          <ToolButton icon="Maximize" label="Fit" onClick={fitToWidth} />
        </div>

        {/* --- File Tools --- */}
        <div className="flex items-center gap-2">
          <ToolButton icon="Save" label="Save" />
          <ToolButton icon="Download" label="Download" />
          <ToolButton icon="Printer" label="Print" />
        </div>
      </div>

      {/* Viewer box */}
      <div
        ref={containerRef}
        className="flex-1 bg-gray-100 overflow-auto"
        style={{
          height: "100%",
          width: "100%",
          padding: "1rem",
          boxSizing: "border-box",
        }}
      >
        {/* Inner content wrapper */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-start",
            width: "fit-content",
            margin: "0 auto",      // ✅ centers when smaller than container
            minWidth: "100%",      // ✅ ensures left scroll works when zoomed in
          }}
        >
          {loading && <div>Loading document…</div>}
          {error && <div className="text-red-600">Failed to load PDF: {String(error)}</div>}

          {Array.from({ length: numPages || 0 }).map((_, idx) => (
            <div key={idx} style={{ marginBottom: "1rem" }}>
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