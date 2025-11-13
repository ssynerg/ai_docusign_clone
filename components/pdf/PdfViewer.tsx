"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import PdfPage from "@/components/pdf/PdfPage";
import { usePdf } from "@/hooks/usePdf";
import { Rnd } from "react-rnd";

import {Type, Signature, MousePointer, CheckSquare, Calendar, Circle, Highlighter, Image, Undo, Redo, ZoomIn, ZoomOut, Save, Download, Printer, Maximize, X,} from "lucide-react";

const icons: any = {Type, Signature, MousePointer, CheckSquare, Calendar, Circle, Highlighter, Image, Undo, Redo, ZoomIn, ZoomOut, Save, Download, Printer, Maximize, X,};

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
          setActiveTool((prev) => (prev === label ? null : label));
        }
        onClick?.();
      }}
      className={`relative flex items-center justify-center w-8 h-8 rounded-md border transition-colors group ${
        isActive
          ? "bg-blue-600 text-white border-blue-600"
          : "text-gray-700 border-gray-200 hover:bg-gray-100"
      }`}
    >
      <Icon size={16} />
      <span className="absolute bottom-[-1.75rem] left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black px-2 py-1 text-xs text-white opacity-0 pointer-events-none group-hover:opacity-100 transition">
        {label}
      </span>
    </button>
  );
}

type OverlayItem = {
  id: string;
  type: "text" | "signature";
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  value?: string;
  isEditing?: boolean;
};

type Props = {
  url: string;
  documentId?: string;
};

export default function PdfViewer({ url, documentId }: Props) {
  const { pdf, loading, error, numPages } = usePdf(url);
  const [scale, setScale] = useState(1);
  const [fitScale, setFitScale] = useState(1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [basePageWidth, setBasePageWidth] = useState<number | null>(null);
  const [activeInsertTool, setActiveInsertTool] = useState<string | null>(null);
  const [overlays, setOverlays] = useState<OverlayItem[]>([]);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);

  const handleFirstPageRendered = useCallback(
    (dims: { width: number }) => {
      if (!basePageWidth) setBasePageWidth(dims.width);
    },
    [basePageWidth]
  );

  const fitToWidth = useCallback(() => {
    if (!containerRef.current || !basePageWidth) return;
    const style = getComputedStyle(containerRef.current);
    const padLeft = parseFloat(style.paddingLeft || "0");
    const padRight = parseFloat(style.paddingRight || "0");
    const innerWidth =
      containerRef.current.clientWidth - padLeft - padRight;
    const newScale = innerWidth / basePageWidth;
    setFitScale(newScale);
    setScale(newScale);
  }, [basePageWidth]);

  useEffect(() => {
    if (basePageWidth) fitToWidth();
  }, [basePageWidth, fitToWidth]);

  // Handle Escape key to cancel tool selection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveInsertTool(null);
        setMousePos(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Handle PDF click for adding overlays
  const handleCanvasClick = (e: React.MouseEvent) => {
    if (!activeInsertTool) return;
    const target = pdfContentRef.current || e.currentTarget;
    const rect = target.getBoundingClientRect();
    const x = e.clientX - rect.left + target.scrollLeft;
    const y = e.clientY - rect.top + target.scrollTop;

    const newOverlay: OverlayItem = {
      id: crypto.randomUUID(),
      type: activeInsertTool === "Text Box" ? "text" : "signature",
      x,
      y,
      width: 120,
      height: 40,
      zIndex: overlays.length + 1,
      value: "",
    };

    setOverlays((prev) => [...prev, newOverlay]);

    // ✅ auto-deselect tool after placing one
    setActiveInsertTool(null);
  };

  const pdfContentRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLTextAreaElement | null>(null);

  // Determine cursor based on active tool
  const cursorStyle = activeInsertTool && (activeInsertTool === "Text Box" || activeInsertTool === "Signature") ? "crosshair" : "default";

  return (
    <div className="flex flex-col w-full h-full min-w-0">
      {/* === Toolbar === */}
      <div className="flex flex-nowrap items-center justify-between gap-3 p-2 mb-2 bg-white border-b shadow-sm sticky top-0 z-20">
        {/* Insert Tools */}
        <div className="flex items-center gap-2 flex-shrink min-w-0">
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

        {/* Edit / Navigation */}
        <div className="flex items-center gap-2 flex-shrink min-w-0">
          <ToolButton icon="Undo" label="Undo" />
          <ToolButton icon="Redo" label="Redo" />
        </div>

        {/* Zoom */}
        <div className="flex items-center gap-1 flex-shrink min-w-0">
          <ToolButton
            icon="ZoomOut"
            label="Zoom Out"
            onClick={() =>
              setScale((s) => Math.max(0.25 * fitScale, s / 1.25))
            }
          />
          <span className="text-sm w-12 text-center">
            {Math.round((scale / fitScale) * 100)}%
          </span>
          <ToolButton
            icon="ZoomIn"
            label="Zoom In"
            onClick={() =>
              setScale((s) => Math.min(4 * fitScale, s * 1.25))
            }
          />
          <ToolButton icon="Maximize" label="Fit" onClick={fitToWidth} />
        </div>

        {/* File Tools */}
        <div className="flex items-center gap-2 flex-shrink min-w-0">
          <ToolButton icon="Save" label="Save" />
          <ToolButton icon="Download" label="Download" />
          <ToolButton icon="Printer" label="Print" />
        </div>
      </div>

      {/* === PDF Viewer === */}
      <div
        ref={containerRef}
        className="flex-1 bg-gray-100 overflow-auto relative"
        style={{ height: "100%", width: "100%", padding: "1rem", cursor: cursorStyle }}
        onMouseMove={(e) => {
          if (!activeInsertTool) return;
          const rect = e.currentTarget.getBoundingClientRect();
          setMousePos({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
        }}
        onMouseLeave={() => setMousePos(null)} // hide ghost when leaving
        onClick={handleCanvasClick}
      >
        {/* PDF Pages */}
        <div
          ref = {pdfContentRef}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "flex-start",
            width: "fit-content",
            margin: "0 auto",
            minWidth: "100%",
          }}
        >
          {loading && <div>Loading document…</div>}
          {error && (
            <div className="text-red-600">
              Failed to load PDF: {String(error)}
            </div>
          )}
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

        {/* === Ghost Preview (follows cursor) === */}
        {activeInsertTool && mousePos && (
          <div
            style={{
              position: "absolute",
              left: mousePos.x,
              top: mousePos.y,
              width: 120,
              height: 40,
              border:
                activeInsertTool === "Text Box"
                  ? "1px solid rgba(0, 122, 255, 0.5)"
                  : "2px solid rgba(255, 174, 0, 0.5)",
              backgroundColor: 
                activeInsertTool === "Text Box"
                  ? "rgba(0, 122, 255, 0.1)"
                  : "rgba(255, 174, 0, 0.1)",
              pointerEvents: "none", // prevents block clicks
              zIndex: 9999,
            }}
          />
        )}

        {/* === Overlay Items (Text / Signature) === */}
        {overlays.map((item) => (
          <Rnd
            key={item.id}
            bounds={pdfContentRef.current || undefined}
            default={{
              x: item.x,
              y: item.y,
              width: item.width,
              height: item.height,
            }}
            className="group"
            style={{
              zIndex: item.zIndex,
              position: "absolute",
              border:
                item.type === "text"
                  ? "1px solid #007aff"
                  : "1px solid #ffae00",
              backgroundColor: "transparent",
              cursor: "move",
            }}
            onDragStop={(e, d) => {
              setOverlays((prev) =>
                prev.map((o) =>
                  o.id === item.id ? { ...o, x: d.x, y: d.y } : o
                )
              );
            }}
            disableDragging={item.isEditing}
            onResizeStop={(e, dir, ref, delta, position) => {
              setOverlays((prev) =>
                prev.map((o) =>
                  o.id === item.id
                    ? {
                        ...o,
                        width: parseFloat(ref.style.width),
                        height: parseFloat(ref.style.height),
                        ...position,
                      }
                    : o
                )
              );
            }}
          >
            {/* TEXT FIELD */}
            {item.type === "text" ? (
              <textarea
                ref={textRef}
                className={`w-full h-full resize-none border-0 justify-center outline-none p-1 text-xs bg-transparent text-gray-900
                  ${item.isEditing ? "cursor-text" : "cursor-move select-none"} `}
                placeholder="Double-click to edit..."
                readOnly={!item.isEditing} // ✅ prevents typing until editing
                value={item.value || ""}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setOverlays((prev) =>
                    prev.map((o) =>
                      o.id === item.id ? { ...o, isEditing: true } : o
                    )
                  );
                  setTimeout(() => {
                    textRef.current?.focus();
                  }, 0);
                }}
                onBlur={() =>
                  setOverlays((prev) =>
                    prev.map((o) =>
                      o.id === item.id ? { ...o, isEditing: false } : o
                    )
                  )
                }
                onChange={(e) =>
                  setOverlays((prev) =>
                    prev.map((o) =>
                      o.id === item.id ? { ...o, value: e.target.value } : o
                    )
                  )
                }
              />

            ) : (
              <div
                className="flex items-center justify-center text-gray-600 text-xs h-full select-none"
                onClick={(e) => e.stopPropagation()}
              >
                Signature
              </div>
            )}

            {/* DELETE BUTTON */}
            <button
              type="button"
              className="absolute -top-2 -right-2 w-4 h-4 flex items-center justify-center bg-red-500 text-white rounded-full text-[9px] font-bold shadow z-[9999] cursor-pointer"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setOverlays((prev) => prev.filter((o) => o.id !== item.id));
              }}
            >
              ×
            </button>
          </Rnd>
        ))}
      </div>
    </div>
  );
}
