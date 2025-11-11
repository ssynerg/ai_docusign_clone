"use client";
import { CloudProvider } from "@prisma/client";
import { useEffect, useState } from "react";
import React from "react";
import PdfViewer from "@/components/pdf/PdfViewer";

export default function DocumentViewer({ location, provider, documentId }: { location: string; provider?: string; documentId?: string }) {
  // location is the URL to the PDF (e.g. /api/files/...)
  // documentId is used for annotations persistence; if you pass documentData.id from parent, great.
  const docId = documentId || (location ? location.split("/").pop() ?? "unknown" : "unknown");
  return <PdfViewer url={location} documentId={docId} />;
}
