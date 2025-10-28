#!/usr/bin/env node
import fs from "fs";
import pdf from "pdf-parse";

const filePath = process.argv[2];
if (!filePath) {
  console.error(JSON.stringify({ error: "Missing file path" }));
  process.exit(1);
}

(async () => {
  try {
    const buffer = fs.readFileSync(filePath);
    const pdfData = await pdf(buffer);
    const text = pdfData.text || "";

    const lines = text.split("\n");
    const fields = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].toLowerCase();

      if (line.includes("signature")) {
        fields.push({
          label: "Signature",
          type: "signature",
          x: 100,
          y: 700 - i * 10,
          width: 150,
          height: 40,
        });
      }

      if (line.includes("date")) {
        fields.push({
          label: "Date",
          type: "date",
          x: 300,
          y: 700 - i * 10,
          width: 100,
          height: 30,
        });
      }

      if (line.includes("name") || line.includes("print")) {
        fields.push({
          label: "Name",
          type: "text",
          x: 100,
          y: 700 - i * 10,
          width: 200,
          height: 30,
        });
      }
    }

    const summary = text.slice(0, 500);
    console.log(JSON.stringify({ summary, fields }));
  } catch (err) {
    console.error(JSON.stringify({ error: err.message }));
    process.exit(1);
  }
})();
