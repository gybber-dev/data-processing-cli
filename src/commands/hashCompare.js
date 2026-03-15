import { createReadStream } from "fs";
import { readFile } from "fs/promises";
import { createHash } from "crypto";
import { resolvePath } from "../utils/pathResolver.js";
import { parseArgs, hasRequired } from "../utils/argParser.js";

const ALGORITHMS = ["sha256", "md5", "sha512"];

export async function run(args, cwd) {
  const { options } = parseArgs(args);
  if (!hasRequired(options, ["input", "hash"])) {
    return { success: false, error: "invalid" };
  }

  const algorithm = (options.algorithm || "sha256").toLowerCase();
  if (!ALGORITHMS.includes(algorithm)) {
    return { success: false, error: "operation" };
  }

  const inputPath = resolvePath(cwd, options.input);
  const hashPath = resolvePath(cwd, options.hash);

  const hash = createHash(algorithm);

  const computeHash = () =>
    new Promise((resolve, reject) => {
      const stream = createReadStream(inputPath);
      stream.on("data", (chunk) => hash.update(chunk));
      stream.on("end", () => resolve(hash.digest("hex")));
      stream.on("error", reject);
    });

  try {
    const [computed, expectedRaw] = await Promise.all([
      computeHash(),
      readFile(hashPath, "utf8"),
    ]);

    const expectedLine = expectedRaw.trim().toLowerCase();
    const expectedHex = expectedLine.includes(":")
      ? expectedLine.split(":")[1]?.trim() ?? expectedLine
      : expectedLine;
    const output = computed === expectedHex ? "OK" : "MISMATCH";

    return { success: true, output };
  } catch {
    return { success: false, error: "operation" };
  }
}
