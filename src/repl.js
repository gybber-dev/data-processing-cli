import { createInterface } from "readline";
import { stdin, stdout } from "process";
import * as navigation from "./navigation.js";
import * as countCmd from "./commands/count.js";
import * as hashCmd from "./commands/hash.js";
import * as hashCompareCmd from "./commands/hashCompare.js";
import * as csvToJsonCmd from "./commands/csvToJson.js";
import * as jsonToCsvCmd from "./commands/jsonToCsv.js";
import * as encryptCmd from "./commands/encrypt.js";
import * as decryptCmd from "./commands/decrypt.js";
import * as logStatsCmd from "./commands/logStats.js";

const MESSAGES = {
  prompt: ">",
  cwd: (path) => `You are currently in ${path}`,
  goodbye: "Thank you for using Data Processing CLI!",
  invalidInput: "Invalid input",
  operationFailed: "Operation failed",
};

export function startRepl(initialCwd) {
  let cwd = initialCwd;

  const rl = createInterface({
    input: stdin,
    output: stdout,
  });

  const onExit = () => {
    rl.close();
    process.stdout.write("\n" + MESSAGES.goodbye + "\n", () => process.exit(0));
  };

  rl.on("SIGINT", onExit);

  const ask = () => {
    rl.question(MESSAGES.prompt + " ", async (line) => {
      const input = line?.trim() ?? "";

      if (input === ".exit") {
        onExit();
        return;
      }

      if (!input) {
        console.log(MESSAGES.invalidInput);
        ask();
        return;
      }

      const [command, ...args] = input.split(/\s+/);
      const result = await dispatch(command, args, cwd);

      if (result.success) {
        if (result.newCwd !== undefined) {
          cwd = result.newCwd;
        }
        if (result.output) {
          console.log(result.output);
        }
        console.log(MESSAGES.cwd(cwd));
      } else if (result.error === "invalid") {
        console.log(MESSAGES.invalidInput);
      } else {
        console.log(MESSAGES.operationFailed);
      }

      ask();
    });
  };

  ask();
}

async function dispatch(command, args, cwd) {
  switch (command) {
    case "up":
      return navigation.up(cwd);
    case "cd":
      return navigation.cd(cwd, args.join(" "));
    case "ls":
      return navigation.ls(cwd);
    case "count":
      return countCmd.run(args, cwd);
    case "hash":
      return hashCmd.run(args, cwd);
    case "hash-compare":
      return hashCompareCmd.run(args, cwd);
    case "csv-to-json":
      return csvToJsonCmd.run(args, cwd);
    case "json-to-csv":
      return jsonToCsvCmd.run(args, cwd);
    case "encrypt":
      return encryptCmd.run(args, cwd);
    case "decrypt":
      return decryptCmd.run(args, cwd);
    case "log-stats":
      return logStatsCmd.run(args, cwd);
    default:
      return { success: false, error: "invalid" };
  }
}
