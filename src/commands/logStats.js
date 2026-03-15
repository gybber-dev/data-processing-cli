import { createReadStream } from "fs";
import { writeFile } from "fs/promises";
import { Worker } from "worker_threads";
import { cpus } from "os";
import { stat } from "fs/promises";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { resolvePath } from "../utils/pathResolver.js";
import { parseArgs, hasRequired } from "../utils/argParser.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKER_PATH = join(__dirname, "../workers/logWorker.js");

const TOP_PATHS_COUNT = 10;

function findLineStarts(inputPath) {
  return new Promise((resolve, reject) => {
    const lineStarts = [0];
    const stream = createReadStream(inputPath);
    let position = 0;

    stream.on("data", (chunk) => {
      for (let i = 0; i < chunk.length; i++) {
        if (chunk[i] === 10) {
          lineStarts.push(position + i + 1);
        }
      }
      position += chunk.length;
    });

    stream.on("end", () => resolve({ lineStarts, fileSize: position }));
    stream.on("error", reject);
  });
}

function runWorker(path, start, end) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_PATH, {
      workerData: { path, start, end },
    });
    worker.on("message", resolve);
    worker.on("error", reject);
    worker.on("exit", (code) => {
      if (code !== 0) reject(new Error(`Worker exited with code ${code}`));
    });
  });
}

function mergeResults(results) {
  const levels = {};
  const status = {};
  const pathCounts = {};
  let totalLines = 0;
  let responseTimeSum = 0;

  for (const r of results) {
    if (r.error) throw new Error(r.error);
    totalLines += r.totalLines;
    responseTimeSum += r.responseTimeSum;
    for (const [k, v] of Object.entries(r.levels || {})) {
      levels[k] = (levels[k] || 0) + v;
    }
    for (const [k, v] of Object.entries(r.status || {})) {
      status[k] = (status[k] || 0) + v;
    }
    for (const [k, v] of Object.entries(r.pathCounts || {})) {
      pathCounts[k] = (pathCounts[k] || 0) + v;
    }
  }

  const topPaths = Object.entries(pathCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_PATHS_COUNT)
    .map(([path, count]) => ({ path, count }));

  const avgResponseTimeMs =
    totalLines > 0 ? Math.round((responseTimeSum / totalLines) * 100) / 100 : 0;

  return {
    total: totalLines,
    levels,
    status,
    topPaths,
    avgResponseTimeMs,
  };
}

export async function run(args, cwd) {
  const { options } = parseArgs(args);
  if (!hasRequired(options, ["input", "output"])) {
    return { success: false, error: "invalid" };
  }

  const inputPath = resolvePath(cwd, options.input);
  const outputPath = resolvePath(cwd, options.output);

  try {
    await stat(inputPath);
  } catch {
    return { success: false, error: "operation" };
  }

  try {
    const { lineStarts, fileSize } = await findLineStarts(inputPath);
    const totalLines = Math.max(0, lineStarts.length - 1);
    if (totalLines === 0) {
      const stats = {
        total: 0,
        levels: {},
        status: {},
        topPaths: [],
        avgResponseTimeMs: 0,
      };
      await writeFile(outputPath, JSON.stringify(stats, null, 2), "utf8");
      return { success: true };
    }
    const numCpus = Math.max(1, cpus().length);
    const numWorkers = Math.min(numCpus, totalLines);
    const linesPerWorker = Math.ceil(totalLines / numWorkers);

    const workerPromises = [];
    for (let i = 0; i < numWorkers; i++) {
      const firstLine = i * linesPerWorker;
      const lastLine = Math.min(firstLine + linesPerWorker - 1, totalLines - 1);
      if (firstLine > lastLine) continue;

      const start = lineStarts[firstLine];
      const end =
        lastLine + 1 < totalLines
          ? lineStarts[lastLine + 1] - 1
          : fileSize - 1;

      workerPromises.push(runWorker(inputPath, start, end));
    }

    const results = await Promise.all(workerPromises);
    const stats = mergeResults(results);
    await writeFile(outputPath, JSON.stringify(stats, null, 2), "utf8");

    return { success: true };
  } catch {
    return { success: false, error: "operation" };
  }
}
