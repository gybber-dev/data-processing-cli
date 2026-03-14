import { isAbsolute, resolve } from "path";

export function resolvePath(cwd, userPath) {
  if (!userPath || typeof userPath !== "string") {
    return cwd;
  }
  const trimmed = userPath.trim();
  if (isAbsolute(trimmed)) {
    return trimmed;
  }
  return resolve(cwd, trimmed);
}
