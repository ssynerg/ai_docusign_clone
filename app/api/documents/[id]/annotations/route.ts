import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const ANNOT_DIR = path.join(process.cwd(), "uploads", "annotations");

// ensure dir exists
if (!fs.existsSync(ANNOT_DIR)) {
  fs.mkdirSync(ANNOT_DIR, { recursive: true });
}

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const filePath = path.join(ANNOT_DIR, `${id}.json`);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ annotations: [] });
    }
    const raw = await fs.promises.readFile(filePath, "utf-8");
    const data = JSON.parse(raw);
    return NextResponse.json({ annotations: data.annotations || [] });
  } catch (err) {
    console.error("Failed to read annotations", err);
    return NextResponse.json({ annotations: [] }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const body = await request.json();
    const filePath = path.join(ANNOT_DIR, `${id}.json`);
    await fs.promises.writeFile(filePath, JSON.stringify({ annotations: body.annotations || [] }, null, 2));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Failed to save annotations", err);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}