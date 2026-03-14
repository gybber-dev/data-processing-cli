import { dirname } from "path";
import { stat, readdir } from "fs/promises";
import { resolvePath } from "./utils/pathResolver.js";

export function up(cwd) {
  const parent = dirname(cwd);
  return { success: true, newCwd: parent };
}

export async function cd(cwd, targetPath) {
  if (!targetPath || targetPath.trim() === "") {
    return { success: false, error: "invalid" };
  }

  const resolved = resolvePath(cwd, targetPath);

  try {
    const stats = await stat(resolved);
    if (!stats.isDirectory()) {
      return { success: false, error: "operation" };
    }
    return { success: true, newCwd: resolved };
  } catch {
    return { success: false, error: "operation" };
  }
}

export async function ls(cwd) {
  try {
    const entries = await readdir(cwd, { withFileTypes: true });

    const folders = entries
      .filter((e) => e.isDirectory())
      .map((e) => ({ name: e.name, type: "folder" }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const files = entries
      .filter((e) => e.isFile())
      .map((e) => ({ name: e.name, type: "file" }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const lines = [...folders, ...files].map(
      (e) => `${e.name}    [${e.type}]`
    );

    return { success: true, output: lines.join("\n") };
  } catch {
    return { success: false, error: "operation" };
  }
}
