import { createWriteStream } from "fs";
import { resolve } from "path";

function parseArgs(args) {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--") && args[i + 1]) {
      options[args[i].slice(2)] = args[i + 1];
      i++;
    }
  }
  return { options };
}

const LEVELS = ["INFO", "WARN", "ERROR", "DEBUG"];
const SERVICES = ["user-service", "order-service", "auth-service", "payment-service"];
const STATUSES = [200, 201, 304, 400, 401, 404, 500, 502];
const METHODS = ["GET", "POST", "PUT", "DELETE", "PATCH"];
const PATHS = [
  "/api/users",
  "/api/orders",
  "/api/products",
  "/api/auth/login",
  "/api/health",
];

function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function isoDate() {
  const d = new Date();
  return d.toISOString();
}

function main() {
  const { options } = parseArgs(process.argv.slice(2));
  const output = options.output
    ? resolve(process.cwd(), options.output)
    : resolve(process.cwd(), "logs.txt");
  const lines = parseInt(options.lines || "1000", 10);

  const writer = createWriteStream(output);

  for (let i = 0; i < lines; i++) {
    const timestamp = isoDate();
    const level = randomItem(LEVELS);
    const service = randomItem(SERVICES);
    const statusCode = randomItem(STATUSES);
    const responseTimeMs = randomInt(10, 500);
    const method = randomItem(METHODS);
    const path = randomItem(PATHS);
    writer.write(
      `${timestamp} ${level} ${service} ${statusCode} ${responseTimeMs} ${method} ${path}\n`
    );
  }

  writer.end();
  console.log(`Generated ${lines} log lines to ${output}`);
}

main();
