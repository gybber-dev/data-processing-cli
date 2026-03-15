import { createReadStream, createWriteStream } from "fs";
import { pipeline } from "stream/promises";
import { Transform } from "stream";
import { resolvePath } from "../utils/pathResolver.js";
import { parseArgs, hasRequired } from "../utils/argParser.js";

function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
    } else if (inQuotes) {
      current += c;
    } else if (c === ",") {
      result.push(current.trim());
      current = "";
    } else {
      current += c;
    }
  }
  result.push(current.trim());
  return result;
}

export async function run(args, cwd) {
  const { options } = parseArgs(args);
  if (!hasRequired(options, ["input", "output"])) {
    return { success: false, error: "invalid" };
  }

  const inputPath = resolvePath(cwd, options.input);
  const outputPath = resolvePath(cwd, options.output);

  let headers = null;
  let lineBuffer = "";
  let isFirst = true;

  const csvToJsonTransform = new Transform({
    transform(chunk, _enc, cb) {
      lineBuffer += chunk.toString();
      const lines = lineBuffer.split("\n");
      lineBuffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        const values = parseCsvLine(trimmed);
        if (headers === null) {
          headers = values;
          continue;
        }

        const obj = {};
        for (let i = 0; i < headers.length; i++) {
          obj[headers[i]] = values[i] ?? "";
        }

        const json = JSON.stringify(obj);
        if (isFirst) {
          this.push("[\n  " + json);
          isFirst = false;
        } else {
          this.push(",\n  " + json);
        }
      }
      cb();
    },
    flush(cb) {
      if (lineBuffer.trim()) {
        const values = parseCsvLine(lineBuffer.trim());
        if (headers && values.length) {
          const obj = {};
          for (let i = 0; i < headers.length; i++) {
            obj[headers[i]] = values[i] ?? "";
          }
          const json = JSON.stringify(obj);
          if (isFirst) {
            this.push("[\n  " + json);
          } else {
            this.push(",\n  " + json);
          }
        }
      }
      this.push(isFirst ? "[\n]\n" : "\n]\n");
      cb();
    },
  });

  try {
    await pipeline(
      createReadStream(inputPath),
      csvToJsonTransform,
      createWriteStream(outputPath)
    );
    return { success: true };
  } catch {
    return { success: false, error: "operation" };
  }
}
