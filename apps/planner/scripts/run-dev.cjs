const { spawn } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..");
const python =
  process.platform === "win32"
    ? path.join(root, ".venv", "Scripts", "python.exe")
    : path.join(root, ".venv", "bin", "python");

const child = spawn(
  python,
  [
    "-m",
    "uvicorn",
    "app.main:app",
    "--reload",
    "--host",
    "127.0.0.1",
    "--port",
    "8000",
  ],
  { cwd: root, stdio: "inherit", shell: false },
);

child.on("exit", (code) => process.exit(code ?? 1));
