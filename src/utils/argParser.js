export function parseArgs(args) {
  const flags = new Set();
  const options = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        options[key] = next;
        i++;
      } else {
        flags.add(key);
      }
    }
  }

  return { flags, options };
}

export function hasRequired(options, required) {
  return required.every(
    (key) => options[key] != null && options[key].trim() !== "",
  );
}
