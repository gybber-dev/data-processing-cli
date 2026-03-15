import { createReadStream, createWriteStream } from "fs";
import { pipeline } from "stream/promises";
import { Transform } from "stream";
import {
  randomBytes,
  pbkdf2Sync,
  createCipheriv,
} from "crypto";
import { resolvePath } from "../utils/pathResolver.js";
import { parseArgs, hasRequired } from "../utils/argParser.js";

const SALT_LEN = 16;
const IV_LEN = 12;
const KEY_LEN = 32;
const TAG_LEN = 16;
const PBKDF2_ITERATIONS = 100000;

export async function run(args, cwd) {
  const { options } = parseArgs(args);
  if (!hasRequired(options, ["input", "output", "password"])) {
    return { success: false, error: "invalid" };
  }

  const inputPath = resolvePath(cwd, options.input);
  const outputPath = resolvePath(cwd, options.output);
  const password = options.password;

  const salt = randomBytes(SALT_LEN);
  const iv = randomBytes(IV_LEN);
  const key = pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LEN, "sha256");
  const cipher = createCipheriv("aes-256-gcm", key, iv);

  const header = Buffer.concat([salt, iv]);
  let isFirstChunk = true;

  const headerPrepender = new Transform({
    transform(chunk, _enc, cb) {
      if (isFirstChunk) {
        this.push(Buffer.concat([header, chunk]));
        isFirstChunk = false;
      } else {
        this.push(chunk);
      }
      cb();
    },
    flush(cb) {
      this.push(cipher.getAuthTag());
      cb();
    },
  });

  try {
    await pipeline(
      createReadStream(inputPath),
      cipher,
      headerPrepender,
      createWriteStream(outputPath)
    );
    return { success: true };
  } catch {
    return { success: false, error: "operation" };
  }
}
