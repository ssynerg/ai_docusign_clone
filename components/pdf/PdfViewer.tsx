"use client";

import React, {useState,useEffect,useRef,useCallback,MouseEvent,} from "react";
import PdfPage from "@/components/pdf/PdfPage";
import { usePdf } from "@/hooks/usePdf";
import { Rnd } from "react-rnd";
import {Type,Signature,CheckSquare,Calendar,Circle,Highlighter,Image,Undo,Redo,ZoomIn,ZoomOut,Save,Download,Printer,Maximize,} from "lucide-react";

const icons: any = {Type,Signature,CheckSquare,Calendar,Circle,Highlighter,Image,Undo,Redo,ZoomIn,ZoomOut,Save,Download,Printer,Maximize,};

const insertTools = [
  { icon: "Type", label: "Text Box" },
  { icon: "Signature", label: "Signature" },
  { icon: "CheckSquare", label: "Checkbox" },
  { icon: "Calendar", label: "Date" },
  { icon: "Circle", label: "Shape" },
  { icon: "Highlighter", label: "Highlight" },
  { icon: "Image", label: "Image" },
];

// Define per-tool color configuration (border, fill, etc.)
const TOOL_STYLES: Record<
  OverlayItem["type"],
  { color: string; dashed?: boolean }
> = {
  text: { color: "#007aff", dashed: true },       // Blue
  date: { color: "#14b48c", dashed: true },       // Teal
  signature: { color: "#ffae00" },                // Orange
  checkbox: { color: "#9b59b6", dashed: true },   // Purple
};

function ToolButton({icon,label,onClick,group,activeTool,setActiveTool,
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
      // remove browser tooltip; we use custom tooltip
      title=""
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
  type: "text" | "signature" | "date" | "checkbox";
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  value?: string;
  isEditing?: boolean;
};

type HistoryEntry = {
  id: string;
  prev: OverlayItem | null;
  next: OverlayItem | null;
};

export default function PdfViewer({ url }: { url: string }) {
  const { pdf, loading, error, numPages } = usePdf(url);
  const [scale, setScale] = useState(1);
  const [fitScale, setFitScale] = useState(1);
  const [basePageWidth, setBasePageWidth] = useState<number | null>(null);
  const [activeInsertTool, setActiveInsertTool] = useState<string | null>(null);
  const [overlays, setOverlays] = useState<OverlayItem[]>([]);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pdfContentRef = useRef<HTMLDivElement | null>(null);

  // history stacks
  const [historyStack, setHistoryStack] = useState<HistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([]);
  const isReplayingRef = useRef(false); // prevent recording during undo/redo

  // text refs and edit snapshot for batching text changes into a single history entry
  const textAreaRefs = useRef<Map<string, HTMLTextAreaElement | null>>(new Map());
  const editStartSnapshotRef = useRef<OverlayItem | null>(null);

  const overlaysRef = useRef<OverlayItem[]>([]);
  useEffect(() => {
    overlaysRef.current = overlays;
  }, [overlays]);


  // Format an ISO date string "yyyy-mm-dd" to "MM/DD/YYYY" WITHOUT timezone conversion.
  // Returns empty string if input is falsy.
  const formatIsoToMdY = (iso?: string) => {
    if (!iso) return "";
    const parts = iso.split("-");
    if (parts.length !== 3) return iso;
    const [y, m, d] = parts;
    // ensure numbers (removes leading zeros if any)
    const mm = String(Number(m)).padStart(2, "0");
    const dd = String(Number(d)).padStart(2, "0");
    return `${mm}/${dd}/${y}`;
  };

  // generate id
  const genId = () =>
    `ov-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  // focus handling when editing starts
  useEffect(() => {
    const editing = overlays.find((o) => o.isEditing);
    if (!editing) {
      return;
    }
    requestAnimationFrame(() => {
      const el = textAreaRefs.current.get(editing.id);
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }, [overlays]);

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

  const handleFirstPageRendered = useCallback(
    (dims: { width: number }) => {
      if (!basePageWidth) setBasePageWidth(dims.width);
    },
    [basePageWidth]
  );

  useEffect(() => {
    if (basePageWidth) fitToWidth();
  }, [basePageWidth, fitToWidth]);

  // ESC to cancel insert tool
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveInsertTool(null);
        setMousePos(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // -------------------------
  // History helpers
  // -------------------------
  const pushHistory = useCallback((entry: HistoryEntry) => {
    if (isReplayingRef.current) return;

    setHistoryStack((prev) => {
      const last = prev[prev.length - 1];

      // If identical to last entry, skip (prevent consecutive duplicates)
      try {
        if (last) {
          if (last.id === entry.id) {
            const lastStr = JSON.stringify(last);
            const entryStr = JSON.stringify(entry);
            if (lastStr === entryStr) {
              return prev;
            }
          }
        }
      } catch (e) {
        // ignore stringify errors and fallthrough to push
      }

      return [...prev, entry];
    });

    // On any new user action clear redo stack (standard undo/redo behavior)
    setRedoStack(() => []);
  }, []);


  const recordCreate = useCallback((created: OverlayItem) => {
    pushHistory({ id: created.id, prev: null, next: created });
  }, [pushHistory]);

  const recordDelete = useCallback((deleted: OverlayItem) => {
    pushHistory({ id: deleted.id, prev: deleted, next: null });
  }, [pushHistory]);

  const recordUpdate = useCallback(
    (id: string, prev: OverlayItem, next: OverlayItem) => {
      // if identical, don't record
      const same =
        JSON.stringify(prev) === JSON.stringify(next);
      if (same) return;
      pushHistory({ id, prev, next });
    },
    [pushHistory]
  );

  // -------------------------
  // Undo / Redo
  // -------------------------
  const handleUndo = useCallback(() => {
    if (historyStack.length === 0) return;
    const last = historyStack[historyStack.length - 1];

    // Move entry to redo
    setHistoryStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, last]);

    // Temporarily disable any history recording during this replay
    isReplayingRef.current = true;

    setOverlays((prev) => {
      let next: OverlayItem[] = prev;
      if (last.prev == null && last.next) {
        next = prev.filter((o) => o.id !== last.id);
      } else if (last.next == null && last.prev) {
        next = [...prev, last.prev];
      } else if (last.prev && last.next) {
        next = prev.map((o) => (o.id === last.id ? last.prev! : o));
      }
      return next;
    });

    // Give React one tick to finish rendering before re-enabling pushes
    setTimeout(() => {
      isReplayingRef.current = false;
    }, 0);
  }, [historyStack]);


  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const last = redoStack[redoStack.length - 1];

    // Move entry back to history
    setRedoStack((prev) => prev.slice(0, -1));
    setHistoryStack((prev) => [...prev, last]);

    // Temporarily disable history recording during this replay
    isReplayingRef.current = true;

    setOverlays((prev) => {
      let next: OverlayItem[] = prev;
      if (last.prev == null && last.next) {
        next = [...prev, last.next];
      } else if (last.next == null && last.prev) {
        next = prev.filter((o) => o.id !== last.id);
      } else if (last.prev && last.next) {
        next = prev.map((o) => (o.id === last.id ? last.next! : o));
      }
      return next;
    });

    setTimeout(() => {
      isReplayingRef.current = false;
    }, 0);
  }, [redoStack]);


  // keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        handleUndo();
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.shiftKey && e.key === "Z"))) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleUndo, handleRedo]);

  // -------------------------
  // Add overlay on canvas click (single placement)
  // -------------------------
  const handleCanvasClick = useCallback(
    (e: React.MouseEvent) => {
      if (!activeInsertTool) return;

      const target = (pdfContentRef.current ?? e.currentTarget) as Element;
      const rect = target.getBoundingClientRect();
      const x = e.clientX - rect.left + (target as HTMLElement).scrollLeft;
      const y = e.clientY - rect.top + (target as HTMLElement).scrollTop;

      let type: OverlayItem["type"] = "text";
      if (activeInsertTool === "Text Box") type = "text";
      else if (activeInsertTool === "Signature") type = "signature";
      else if (activeInsertTool === "Date") type = "date";
      else if (activeInsertTool === "Checkbox") type = "checkbox";

      let width = 160;
      let height = 48;

      // Smaller size for date boxes
      if (type === "date") {
        width = 120;
        height = 36;
      }

      const newOverlay: OverlayItem = {
        id: genId(),
        type,
        x,
        y,
        width,
        height,
        zIndex: overlaysRef.current.length + 1,
        value:
          type === "date"
            ? new Date().toISOString().split("T")[0] // default: today
            : "",
        isEditing: type === "text" || type === "date",
      };

      // Add new overlay
      setOverlays((prev) => {
        const next = [...prev, newOverlay];
        overlaysRef.current = next;
        return next;
      });
      // Record creation
      recordCreate(newOverlay);
      // Auto-deselect tool after placing one
      setActiveInsertTool(null);
      setMousePos(null);
    },
    [activeInsertTool, overlays.length, recordCreate]
  );

  // delete overlay (record deletion)
  const handleDeleteOverlay = useCallback(
    (item: OverlayItem) => {
      setOverlays((prev) => {
        const found = prev.find((o) => o.id === item.id);
        if (!found) return prev;
        recordDelete(found);
        return prev.filter((o) => o.id !== item.id);
      });
    },
    [recordDelete]
  );

  // cursor while insert tool is active
  const cursorStyle =
    activeInsertTool &&
    (activeInsertTool === "Text Box" || activeInsertTool === "Signature")
      ? "crosshair"
      : "default";

  // -------------------------
  // Rnd handlers: capture prev state on start, record on stop
  // -------------------------
  const dragStartRef = useRef<Map<string, OverlayItem>>(new Map());
  const handleDragStart = (id: string) => {
    const found = overlays.find((o) => o.id === id);
    if (found) {
      dragStartRef.current.set(id, { ...found });
    }
  };

  const handleDragStop = (id: string, x: number, y: number) => {
    const prev = dragStartRef.current.get(id);
    if (!prev) return;

    const current = overlaysRef.current.find((o) => o.id === id);
    const next = { ...(current || prev), x, y };
    pushHistory({ id, prev, next });

    setOverlays((prev) => {
      const nextArr = prev.map((o) => (o.id === id ? next : o));
      overlaysRef.current = nextArr;
      return nextArr;
    });
    dragStartRef.current.delete(id);
  };

  const resizeStartRef = useRef<Map<string, OverlayItem>>(new Map());
  const handleResizeStart = (id: string) => {
    const found = overlays.find((o) => o.id === id);
    if (found) {
      resizeStartRef.current.set(id, { ...found });
    }
  };
  const handleResizeStop = (id: string, width: number, height: number, x: number, y: number) => {
    const prev = resizeStartRef.current.get(id);
    setOverlays((prevArr) =>
      prevArr.map((o) =>
        o.id === id ? { ...o, width, height, x, y } : o
      )
    );
    const now = overlays.find((o) => o.id === id);
    if (prev && now) {
      const next = { ...now, width, height, x, y } as OverlayItem;
      pushHistory({ id, prev, next });
    }
    resizeStartRef.current.delete(id);
  };

  // -------------------------
  // Text editing: record prev snapshot on double-click, record update on blur
  // -------------------------
  const handleTextDoubleClick = (id: string) => {
    // mark edit start snapshot
    const found = overlays.find((o) => o.id === id);
    if (!found) return;
    editStartSnapshotRef.current = { ...found };
    // set editing state
    setOverlays((prev) => prev.map((o) => (o.id === id ? { ...o, isEditing: true } : o)));
  };

  const removeExistingTextEditHistoryForId = useCallback((id: string) => {
    setHistoryStack((prev) =>
      prev.filter(
        (e) =>
          !(
            e.id === id &&
            e.prev != null &&
            typeof e.prev.value !== "undefined" &&
            e.prev.value === "" &&
            e.next != null &&
            typeof e.next.value !== "undefined"
          )
      )
    );
  }, []);

  const handleTextBlur = (id: string) => {
    // Get latest overlay state
    const after = overlaysRef.current.find((o) => o.id === id);
    // End editing mode in UI
    setOverlays((prev) =>
      prev.map((o) => (o.id === id ? { ...o, isEditing: false } : o))
    );
    if (!after) {
      editStartSnapshotRef.current = null;
      return;
    }
    // Build a prev state that has empty text (guaranteed one-click-clear)
    const prevForTextClear: OverlayItem = { ...after, value: "" };
    const nextForText: OverlayItem = { ...after };
    // If prev and next are identical (no visible change), do nothing
    if (JSON.stringify(prevForTextClear) === JSON.stringify(nextForText)) {
      editStartSnapshotRef.current = null;
      return;
    }
    // Remove any previous text-edit history entries for this overlay so we don't stack multiple text edits
    removeExistingTextEditHistoryForId(id);
    // Push a single history entry that will revert to empty string on undo
    pushHistory({ id, prev: prevForTextClear, next: nextForText });
    editStartSnapshotRef.current = null;
  };


  // change handler for text area updates (keeps live text but not record each keystroke)
  const handleTextChange = (id: string, value: string) => {
    // Update value live but DO NOT record to history until blur
    setOverlays((prev) =>
      prev.map((o) => (o.id === id ? { ...o, value } : o))
    );
  };

  // -------------------------
  // Mouse tracking for ghost preview
  // -------------------------
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!activeInsertTool) return;
    const target = e.currentTarget;
    const rect = target.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left + (target as HTMLElement).scrollLeft,
      y: e.clientY - rect.top + (target as HTMLElement).scrollTop,
    });
  };

  // -------------------------
  // Render
  // -------------------------
  return (
    <div className="flex flex-col w-full h-full min-w-0">
      {/* Toolbar */}
      <div className="flex flex-nowrap items-center justify-between gap-3 p-2 mb-2 bg-white sticky top-0 z-20">
        <div className="flex items-center gap-2 flex-shrink min-w-0">
          {insertTools.map((tool) => (
            <ToolButton
              key={tool.label}
              icon={tool.icon as keyof typeof icons}
              label={tool.label}
              group="insert"
              activeTool={activeInsertTool}
              setActiveTool={setActiveInsertTool}
            />
          ))}
        </div>

        <div className="flex items-center gap-2 flex-shrink min-w-0">
          <ToolButton icon="Undo" label="Undo" onClick={handleUndo} />
          <ToolButton icon="Redo" label="Redo" onClick={handleRedo} />
        </div>

        <div className="flex items-center gap-1 flex-shrink min-w-0">
          <ToolButton
            icon="ZoomOut"
            label="Zoom Out"
            onClick={() => setScale((s) => Math.max(0.25 * fitScale, s / 1.25))}
          />
          <span className="text-sm w-12 text-center">
            {Math.round((scale / fitScale) * 100)}%
          </span>
          <ToolButton
            icon="ZoomIn"
            label="Zoom In"
            onClick={() => setScale((s) => Math.min(4 * fitScale, s * 1.25))}
          />
          <ToolButton icon="Maximize" label="Fit" onClick={fitToWidth} />
        </div>

        <div className="flex items-center gap-2 flex-shrink min-w-0">
          <ToolButton icon="Save" label="Save" />
          <ToolButton icon="Download" label="Download" />
          <ToolButton icon="Printer" label="Print" />
        </div>
      </div>

      {/* PDF Viewer */}
      <div
        ref={containerRef}
        className="flex-1 bg-gray-100 overflow-auto relative"
        style={{ height: "100%", width: "100%", padding: "1rem", cursor: cursorStyle }}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setMousePos(null)}
        onClick={handleCanvasClick}
      >
        {/* Pages wrapper */}
        <div
          ref={pdfContentRef}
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

        {/* Ghost preview */}
        {activeInsertTool && mousePos && (
          <div
            style={{
              position: "absolute",
              left: mousePos.x,
              top: mousePos.y,
              width:
                activeInsertTool === "Date" ? 120 : 160,
              height:
                activeInsertTool === "Date" ? 36 : 48,
              border:
                activeInsertTool === "Text Box"
                  ? "1px solid rgba(0,122,255,0.5)" // blue
                  : activeInsertTool === "Signature"
                  ? "2px solid rgba(255,174,0,0.5)" // orange
                  : activeInsertTool === "Date"
                  ? "2px solid rgba(20,180,140,0.5)" // teal for date
                  : "2px solid rgba(200,200,200,0.5)",
              backgroundColor:
                activeInsertTool === "Text Box"
                  ? "rgba(0,122,255,0.06)"
                  : activeInsertTool === "Signature"
                  ? "rgba(255,174,0,0.06)"
                  : activeInsertTool === "Date"
                  ? "rgba(20,180,140,0.06)"
                  : "rgba(200,200,200,0.06)",
              pointerEvents: "none",
              zIndex: 9999,
              borderRadius: "4px",
            }}
          />
        )}


        {/* overlays */}
        {overlays.map((item) => (
          <Rnd
            key={item.id}
            default={{ x: item.x, y: item.y, width: item.width, height: item.height }}
            bounds={pdfContentRef.current ?? undefined}
            className="group/overlay"
            style={{
              zIndex: item.zIndex,
              position: "absolute",
              backgroundColor: "transparent",
              cursor: item.isEditing ? "text" : "move",
            }}
            onDragStart={() => handleDragStart(item.id)}
            onDragStop={(e, d) => handleDragStop(item.id, d.x, d.y)}
            onResizeStart={() => handleResizeStart(item.id)}
            onResizeStop={(e, dir, ref, delta, position) => {
              const width = parseFloat(ref.style.width || `${item.width}`);
              const height = parseFloat(ref.style.height || `${item.height}`);
              handleResizeStop(item.id, width, height, position.x, position.y);
            }}
            disableDragging={item.isEditing}
          >
            <div
              className={`
                relative w-full h-full border transition-colors duration-150
                ${
                  item.isEditing
                    ? "border-solid"
                    : "border-dashed"
                }
                ${
                  item.value?.trim()
                    ? "border-transparent"
                    : ""
                }
                ${
                  !item.isEditing && item.value?.trim()
                    ? "group-hover/overlay:border-blue-400"
                    : ""
                }
              `}
              style={{
                borderColor:
                  TOOL_STYLES[item.type]?.color || "#999",
                cursor: item.isEditing ? "text" : "move",
              }}
            >
              {item.type === "text" ? (
                <textarea
                  ref={(el) => {
                    if (el) textAreaRefs.current.set(item.id, el);
                    else textAreaRefs.current.delete(item.id);
                  }}
                  style={{ background: "transparent", overflow: "hidden", resize: "none" }}
                  className={`w-full h-full resize-none border-0 outline-none p-1 text-xs bg-transparent text-gray-900 ${
                    item.isEditing ? "cursor-text" : "cursor-move select-none"
                  }`}
                  placeholder="Double-click to edit..."
                  readOnly={!item.isEditing}
                  value={item.value || ""}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    handleTextDoubleClick(item.id);
                  }}
                  onBlur={() => {
                    handleTextBlur(item.id);
                  }}
                  onChange={(e) => {
                    handleTextChange(item.id, e.target.value);
                  }}
                />
              ) : item.type === "signature" ? (
                <div
                  className="flex items-center justify-center text-gray-600 text-xs h-full select-none cursor-move"
                  onClick={(e) => e.stopPropagation()}
                >
                  Signature
                </div>
              ) : item.type === "date" ? (
                <div
                  className="flex items-center justify-start h-full cursor-pointer select-none text-xs"
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setOverlays((prev) =>
                      prev.map((o) => (o.id === item.id ? { ...o, isEditing: true } : o))
                    );
                  }}
                >
                  {item.isEditing ? (
                    <input
                      type="date"
                      className="w-full h-full border border-blue-400 rounded px-1 text-xs"
                      // keep the raw yyyy-mm-dd in the input value (browser expects that)
                      value={item.value || new Date().toISOString().split("T")[0]}
                      onChange={(e) => {
                        const newValue = e.target.value; // yyyy-mm-dd
                        setOverlays((prev) =>
                          prev.map((o) => (o.id === item.id ? { ...o, value: newValue } : o))
                        );
                      }}
                      onBlur={() => {
                        const todayIso = new Date().toISOString().split("T")[0];
                        setOverlays((prev) =>
                          prev.map((o) =>
                            o.id === item.id
                              ? { ...o, isEditing: false, value: o.value || todayIso }
                              : o
                          )
                        );
                      }}
                    />
                  ) : (
                    // Display left-aligned formatted date using our helper (avoids timezone shifts)
                    <span className="pl-2 w-full text-left">
                      {formatIsoToMdY(item.value || new Date().toISOString().split("T")[0])}
                    </span>
                  )}
                </div>
              ) : (
                <div
                  className="flex items-center justify-center text-gray-600 text-xs h-full select-none cursor-move"
                  onClick={(e) => e.stopPropagation()}
                >
                  Checkbox
                </div>
              )}

              {/* delete button */}
              {(item.type === "signature" ||
                item.isEditing ||
                !item.value?.trim()  && item.type !== "date") && (
                <button
                  type="button"
                  aria-label="Delete overlay"
                  className="absolute -top-2 -right-2 w-5 h-5 flex items-center justify-center bg-red-500 text-white rounded-full text-[10px] font-bold shadow z-[9999] cursor-pointer hover:scale-110 transition-transform duration-100"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteOverlay(item);
                  }}
                >
                  ×
                </button>
              )}
            </div>
          </Rnd>
        ))}
      </div>
    </div>
  );
}
