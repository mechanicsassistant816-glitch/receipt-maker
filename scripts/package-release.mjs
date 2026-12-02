import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const releaseDir = join(root, "release");
const distDir = join(root, "dist");

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed (${result.status ?? "signal"})`);
  }
}

function walk(dir, files) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else files.push(path);
  }
}

mkdirSync(releaseDir, { recursive: true });

console.log("Building the web app…");
run(process.execPath, [join(root, "node_modules", "vite", "bin", "vite.js"), "build"]);

console.log("Bundling the desktop server…");
await esbuild.build({
  absWorkingDir: root,
  entryPoints: ["desktop/server.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: "release/server.cjs",
  target: "node22",
  legalComments: "none",
  logLevel: "info",
  external: ["node:sea"],
});

const assets = {
  "print/send-raw.ps1": "print/send-raw.ps1",
};
const distFiles = [];
walk(distDir, distFiles);
for (const file of distFiles) {
  const key = "www/" + relative(distDir, file).replaceAll("\\", "/");
  assets[key] = relative(root, file).replaceAll("\\", "/");
}

const seaConfig = {
  main: "release/server.cjs",
  mainFormat: "commonjs",
  output: "release/ReceiptMaker.exe",
  disableExperimentalSEAWarning: true,
  useSnapshot: false,
  useCodeCache: false,
  assets,
};

writeFileSync(join(releaseDir, "sea-config.json"), JSON.stringify(seaConfig, null, 2));

console.log("Building ReceiptMaker.exe…");
run(process.execPath, ["--build-sea", "release/sea-config.json"]);

const csc = "C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe";
const resources = [
  ["driver/install.ps1", "install.ps1"],
  ["driver/package/poseng.inf", "poseng.inf"],
  ["driver/package/win8.cat", "win8.cat"],
  ["driver/package/RG58TengW8.gpd", "RG58TengW8.gpd"],
  ["driver/package/RG76TengW8.GPD", "RG76TengW8.GPD"],
  ["driver/package/RG88TengW8.gpd", "RG88TengW8.gpd"],
];

console.log("Building the printer driver setup…");
run(csc, [
  "/nologo",
  "/target:winexe",
  "/utf8output",
  "/win32manifest:driver\\app.manifest",
  "/out:release\\Ipirit-iPRT-Driver-Setup.exe",
  "/reference:System.Windows.Forms.dll",
  "/reference:System.Drawing.dll",
  "driver\\Setup.cs",
  ...resources.map(([file, name]) => `/resource:${file.replaceAll("/", "\\")},${name}`),
]);

const clonerExample = join(releaseDir, "cloner.url.example");
if (existsSync(join(root, "release", "cloner.url.example"))) {
  writeFileSync(
    clonerExample,
    readFileSync(join(root, "release", "cloner.url.example")),
  );
}

console.log("");
console.log("release\\ReceiptMaker.exe");
console.log("release\\Ipirit-iPRT-Driver-Setup.exe");
console.log("Copy release/cloner.url.example → release/cloner.url and set your Abliterated cloner URL.");
