import { createReadStream, createWriteStream } from "fs";
import { open, stat } from "fs/promises";
import { pipeline } from "stream/promises";
import { pbkdf2Sync, createDecipheriv } from "crypto";
import { resolvePath } from "../utils/pathResolver.js";
import { parseArgs, hasRequired } from "../utils/argParser.js";

const SALT_LEN = 16;
const IV_LEN = 12;
const KEY_LEN = 32;
const TAG_LEN = 16;
const HEADER_LEN = 28;
const PBKDF2_ITERATIONS = 100000;

export async function run(args, cwd) {
  const { options } = parseArgs(args);
  if (!hasRequired(options, ["input", "output", "password"])) {
    return { success: false, error: "invalid" };
  }

  const inputPath = resolvePath(cwd, options.input);
  const outputPath = resolvePath(cwd, options.output);
  const password = options.password;

  try {
    const stats = await stat(inputPath);
    if (stats.size < HEADER_LEN + TAG_LEN) {
      return { success: false, error: "operation" };
    }

    const fd = await open(inputPath, "r");
    try {
      const headerBuf = Buffer.alloc(HEADER_LEN);
      const tagBuf = Buffer.alloc(TAG_LEN);
      await fd.read(headerBuf, 0, HEADER_LEN, 0);
      await fd.read(tagBuf, 0, TAG_LEN, stats.size - TAG_LEN);

      const salt = headerBuf.subarray(0, SALT_LEN);
      const iv = headerBuf.subarray(SALT_LEN, HEADER_LEN);
      const key = pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LEN, "sha256");
      const decipher = createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(tagBuf);

      const bodyStart = HEADER_LEN;
      const bodyEnd = stats.size - TAG_LEN - 1;

      await pipeline(
        createReadStream(inputPath, { start: bodyStart, end: bodyEnd }),
        decipher,
        createWriteStream(outputPath)
      );
      return { success: true };
    } finally {
      await fd.close();
    }
  } catch {
    return { success: false, error: "operation" };
  }
}
