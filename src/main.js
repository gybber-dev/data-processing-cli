import { startRepl } from './repl.js';

const MESSAGES = {
  welcome: 'Welcome to Data Processing CLI!',
  cwd: (path) => `You are currently in ${path}`,
  goodbye: 'Thank you for using Data Processing CLI!',
};

function main() {
  const initialCwd = process.cwd();

  console.log(MESSAGES.welcome);
  console.log(MESSAGES.cwd(initialCwd));

  startRepl(initialCwd);
}

main();
