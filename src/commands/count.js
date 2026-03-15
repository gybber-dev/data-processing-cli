import { createReadStream } from "fs";
import { pipeline } from "stream/promises";
import { Transform } from "stream";
import { resolvePath } from "../utils/pathResolver.js";
import { parseArgs, hasRequired } from "../utils/argParser.js";

export async function run(args, cwd) {
  const { options } = parseArgs(args);
  if (!hasRequired(options, ["input"])) {
    return { success: false, error: "invalid" };
  }

  const inputPath = resolvePath(cwd, options.input);

  const counts = { lines: 0, words: 0, chars: 0 };
  let lastWasSpace = true;

  const countTransform = new Transform({
    transform(chunk, _enc, cb) {
      counts.chars += chunk.length;
      const str = chunk.toString();
      for (let i = 0; i < str.length; i++) {
        if (str[i] === "\n") counts.lines++;
        const isSpace = /\s/.test(str[i]);
        if (!isSpace && lastWasSpace) counts.words++;
        lastWasSpace = isSpace;
      }
      cb();
    },
  });

  try {
    await pipeline(createReadStream(inputPath), countTransform);
    const output = `Lines: ${counts.lines}\nWords: ${counts.words}\nCharacters: ${counts.chars}`;
    return { success: true, output };
  } catch {
    return { success: false, error: "operation" };
  }
}
