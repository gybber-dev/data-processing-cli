import { createInterface } from "readline";
import { stdin, stdout } from "process";
import * as navigation from "./navigation.js";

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
    default:
      return { success: false, error: "invalid" };
  }
}
