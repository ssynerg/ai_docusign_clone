import { spawnSync } from "child_process";

/**
 * Calls the external PDF analyzer worker script.
 * @param filePath Absolute path to the uploaded document
 * @returns JSON { summary: string, fields: [] }
 */
export async function analyzeDocumentHeuristically(filePath: string) {
  try {
    const result = spawnSync("node", ["scripts/pdf-analyzer.mjs", filePath], {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });

    if (result.error) throw result.error;
    if (result.stderr && result.stderr.trim()) {
      console.warn("PDF Analyzer STDERR:", result.stderr);
    }

    const output = result.stdout?.trim();
    if (!output) throw new Error("PDF analyzer returned no output");

    return JSON.parse(output);
  } catch (error) {
    console.error("❌ PDF Analyzer Worker Error:", error);
    return { summary: "", fields: [] };
  }
}
