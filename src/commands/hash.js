import { createReadStream } from "fs";
import { writeFile } from "fs/promises";
import { createHash } from "crypto";
import { resolvePath } from "../utils/pathResolver.js";
import { parseArgs, hasRequired } from "../utils/argParser.js";

const ALGORITHMS = ["sha256", "md5", "sha512"];

export async function run(args, cwd) {
  const { flags, options } = parseArgs(args);
  if (!hasRequired(options, ["input"])) {
    return { success: false, error: "invalid" };
  }

  const algorithm = (options.algorithm || "sha256").toLowerCase();
  if (!ALGORITHMS.includes(algorithm)) {
    return { success: false, error: "operation" };
  }

  const inputPath = resolvePath(cwd, options.input);
  const hash = createHash(algorithm);

  return new Promise((resolve) => {
    const stream = createReadStream(inputPath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", async () => {
      const hex = hash.digest("hex");
      const output = `${algorithm}: ${hex}`;

      if (flags.has("save")) {
        try {
          const hashPath = `${inputPath}.${algorithm}`;
          await writeFile(hashPath, `${algorithm}: ${hex}\n`, "utf8");
        } catch {
          resolve({ success: false, error: "operation" });
          return;
        }
      }

      resolve({ success: true, output });
    });
    stream.on("error", () => resolve({ success: false, error: "operation" }));
  });
}
