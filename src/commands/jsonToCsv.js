import { readFile } from "fs/promises";
import { createWriteStream } from "fs";
import { resolvePath } from "../utils/pathResolver.js";
import { parseArgs, hasRequired } from "../utils/argParser.js";

function escapeCsvValue(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

export async function run(args, cwd) {
  const { options } = parseArgs(args);
  if (!hasRequired(options, ["input", "output"])) {
    return { success: false, error: "invalid" };
  }

  const inputPath = resolvePath(cwd, options.input);
  const outputPath = resolvePath(cwd, options.output);

  try {
    const raw = await readFile(inputPath, "utf8");
    const data = JSON.parse(raw);

    if (!Array.isArray(data) || data.length === 0) {
      return { success: false, error: "operation" };
    }

    const headers = Object.keys(data[0]);
    const writer = createWriteStream(outputPath);

    writer.write(headers.map(escapeCsvValue).join(",") + "\n");

    for (const row of data) {
      const values = headers.map((h) => escapeCsvValue(row[h]));
      writer.write(values.join(",") + "\n");
    }

    await new Promise((resolve, reject) => {
      writer.on("finish", resolve);
      writer.on("error", reject);
      writer.end();
    });

    return { success: true };
  } catch {
    return { success: false, error: "operation" };
  }
}
