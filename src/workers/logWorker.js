import { parentPort, workerData } from "worker_threads";
import { createReadStream } from "fs";

const { path, start, end } = workerData;

const levels = {};
const status = {};
const pathCounts = {};
let totalLines = 0;
let responseTimeSum = 0;

function parseLine(line) {
  const parts = line.trim().split(/\s+/);
  if (parts.length < 7) return null;
  const [timestamp, level, service, statusCode, responseTimeMs, method, ...pathParts] = parts;
  const path = pathParts.join(" ") || parts[6];
  const code = parseInt(statusCode, 10);
  const statusClass = `${Math.floor(code / 100)}xx`;
  const time = parseInt(responseTimeMs, 10);
  return { level, statusClass, path, time };
}

const chunks = [];
const stream = createReadStream(path, { start, end });

stream.on("data", (chunk) => chunks.push(chunk));
stream.on("end", () => {
  const text = Buffer.concat(chunks).toString("utf8");
  const lines = text.split("\n").filter((l) => l.trim());

  for (const line of lines) {
    const parsed = parseLine(line);
    if (!parsed) continue;

    levels[parsed.level] = (levels[parsed.level] || 0) + 1;
    status[parsed.statusClass] = (status[parsed.statusClass] || 0) + 1;
    pathCounts[parsed.path] = (pathCounts[parsed.path] || 0) + 1;
    totalLines++;
    responseTimeSum += parsed.time;
  }

  parentPort.postMessage({
    levels,
    status,
    pathCounts,
    totalLines,
    responseTimeSum,
  });
});
stream.on("error", (err) => {
  parentPort.postMessage({ error: err.message });
});
