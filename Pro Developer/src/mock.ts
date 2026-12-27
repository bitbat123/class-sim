import type {
  AppInfo,
  BuildResult,
  FileNode,
  FolderView,
  NewProjectInput,
  ProjectKind,
  ProjectSummary,
  RunResult,
  SearchMatch,
  SearchResponse,
} from "./types";

const STORAGE_KEY = "prodeveloper.mock.v1";
const ROOT = "C:\\ProDeveloper";
const MANUAL_ROOT = `${ROOT}\\ManualDemo`;
const PROJECT_ROOT = `${ROOT}\\Projects`;

interface MockState {
  files: Record<string, string>;
  dirs: string[];
  outputs: Record<string, string>;
}

const ignoredDirs = new Set([
  ".git",
  "node_modules",
  "build",
  "dist",
  "target",
  ".prodeveloper",
  "CMakeFiles",
]);

function norm(path: string): string {
  const value = path.replace(/\//g, "\\").replace(/\\+/g, "\\");
  return value.length > 3 ? value.replace(/\\+$/, "") : value;
}

function dirname(path: string): string {
  const value = norm(path);
  const index = value.lastIndexOf("\\");
  return index < 0 ? value : value.slice(0, index);
}

function basename(path: string): string {
  const value = norm(path);
  const index = value.lastIndexOf("\\");
  return index < 0 ? value : value.slice(index + 1);
}

function stem(path: string): string {
  const name = basename(path);
  const index = name.lastIndexOf(".");
  return index > 0 ? name.slice(0, index) : name;
}

function extension(path: string): string {
  const name = basename(path);
  const index = name.lastIndexOf(".");
  return index > 0 ? name.slice(index + 1).toLowerCase() : "";
}

function loadState(): MockState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MockState>;
      if (parsed.files && Array.isArray(parsed.dirs) && parsed.outputs) {
        return {
          files: parsed.files,
          dirs: parsed.dirs,
          outputs: parsed.outputs,
        };
      }
    }
  } catch {
    // A fresh in-memory demo is fine when storage is unavailable.
  }
  return { files: {}, dirs: [], outputs: {} };
}

let state: MockState = loadState();

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy-mode failures in the preview backend.
  }
}

function ensureDir(path: string): void {
  let current = norm(path);
  while (current && current.includes("\\")) {
    if (!state.dirs.includes(current)) {
      state.dirs.push(current);
    }
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
}

function put(path: string, content: string): void {
  const target = norm(path);
  ensureDir(dirname(target));
  state.files[target] = content;
}

function pathExists(path: string): boolean {
  const target = norm(path);
  return (
    target in state.files ||
    state.dirs.includes(target) ||
    Object.keys(state.files).some((file) => file.startsWith(`${target}\\`))
  );
}

function directoryExists(path: string): boolean {
  const target = norm(path);
  return (
    state.dirs.includes(target) ||
    Object.keys(state.files).some((file) => file.startsWith(`${target}\\`))
  );
}

function sourceFor(name: string, template: "console" | "blank"): string {
  if (template === "blank") {
    return "int main() {\n    return 0;\n}\n";
  }
  return `#include <iostream>\n#include <string_view>\n\nint main() {\n    constexpr std::string_view message = "Hello from ${name}!";\n    std::cout << message << '\\n';\n    return 0;\n}\n`;
}

function sampleOutput(content: string): string {
  if (content.includes("Quarterly ledger")) {
    return [
      "Quarterly ledger",
      "----------------",
      "Design: 4200.00",
      "Engineering: 8800.00",
      "Hosting: 640.00",
      "Support: 1550.00",
      "Total: 15190.00",
      "",
    ].join("\n");
  }
  const hello = content.match(/Hello from ([A-Za-z0-9_-]+)!/);
  if (hello) {
    return `Hello from ${hello[1]}!\n`;
  }
  if (content.includes("std::cout")) {
    return "Program finished successfully.\n";
  }
  return "";
}

function ensureManualDemo(): void {
  if (Object.keys(state.files).some((path) => path.startsWith(`${MANUAL_ROOT}\\`))) {
    return;
  }
  put(
    `${MANUAL_ROOT}\\main.cpp`,
    `#include <array>
#include <iomanip>
#include <iostream>
#include <string_view>

struct LedgerEntry {
    std::string_view label;
    double amount;
};

int main() {
    constexpr std::array<LedgerEntry, 4> entries = {{
        {"Design", 4200.00},
        {"Engineering", 8800.00},
        {"Hosting", 640.00},
        {"Support", 1550.00},
    }};

    double total = 0.0;
    std::cout << "Quarterly ledger\\n----------------\\n";
    for (const auto& entry : entries) {
        total += entry.amount;
        std::cout << entry.label << ": "
                  << std::fixed << std::setprecision(2) << entry.amount << '\\n';
    }
    std::cout << "Total: " << total << '\\n';
    return 0;
}
`,
  );
  put(
    `${MANUAL_ROOT}\\README.md`,
    "# Manual workspace\n\nThis folder belongs to ProDeveloper's manual mode. Nothing here is generated for you — create files, folders, and structure as you like.\n\nPress F9 to compile `main.cpp`, or F11 to compile and run it.\n",
  );
  put(
    `${MANUAL_ROOT}\\include\\config.hpp`,
    "#pragma once\n\nnamespace ledger {\ninline constexpr int fiscal_year = 2026;\ninline constexpr int quarters = 4;\n}  // namespace ledger\n",
  );
  put(
    `${MANUAL_ROOT}\\notes.md`,
    "# Working notes\n\n- Keep the ledger formatting stable.\n- Try adding a CSV export after the first run.\n- Compile settings live in the toolbar: C++20, Debug.\n",
  );
  persist();
}

function validateProjectName(name: string): void {
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,47}$/.test(name)) {
    throw new Error("项目名称需以英文字母开头，仅可包含英文字母、数字、下划线和连字符。");
  }
}

function createInternal(input: NewProjectInput): ProjectSummary {
  validateProjectName(input.name);
  const target = norm(`${input.parentDir}\\${input.name}`);
  if (pathExists(target)) {
    throw new Error(`目标位置已存在同名文件夹：${target}。`);
  }
  ensureDir(target);
  put(`${target}\\.gitignore`, "build/\n*.exe\n*.o\n*.obj\n*.a\n");
  put(
    `${target}\\README.md`,
    `# ${input.name}\n\n由 ProDeveloper 生成的 C++ 项目。\n\n- 语言标准：${input.standard}\n- 默认配置：${input.optimization === "release" ? "Release" : "Debug"}\n`,
  );
  const source = sourceFor(input.name, input.template);
  let projectFile: string;
  if (input.kind === "dev") {
    put(`${target}\\main.cpp`, source);
    const opt = input.optimization === "release" ? "-O2" : "-O0";
    put(
      `${target}\\${input.name}.dev`,
      [
        "[Project]",
        `FileName=${input.name}.dev`,
        `Name=${input.name}`,
        "Type=0",
        "Ver=2",
        "ObjFiles=",
        "Includes=",
        "Libs=",
        "PrivateResource=",
        "ResourceIncludes=",
        "MakeIncludes=",
        "Compiler=",
        `CppCompiler=-std=${input.standard} ${opt} -Wall -Wextra`,
        "Linker=",
        "IsCpp=1",
        "Icon=",
        "ExeOutput=",
        "ObjectOutput=",
        "LogOutput=",
        "LogOutputEnabled=0",
        "OverrideOutput=0",
        "OverrideOutputName=",
        "HostApplication=",
        "UseCustomMakefile=0",
        "CustomMakefile=",
        "IncludeVersionInfo=0",
        "SupportXPThemes=0",
        "CompilerSet=ProDeveloper GCC 16.2.0 64-bit",
        "CompilerSet_1=ProDeveloper GCC 16.2.0 64-bit",
        "UnitCount=1",
        "Unit1=main.cpp",
        "",
        "[Unit1]",
        "FileName=main.cpp",
        "CompileCpp=1",
        "Folder=",
        "Compile=1",
        "Link=1",
        "Priority=1000",
        "OverrideBuildCmd=0",
        "BuildCmd=",
        "",
      ].join("\n"),
    );
    projectFile = `${target}\\${input.name}.dev`;
  } else if (input.kind === "pdpr") {
    put(`${target}\\src\\main.cpp`, source);
    ensureDir(`${target}\\include`);
    const manifest = {
      format: "ProDeveloper Project",
      version: 1,
      name: input.name,
      kind: "console",
      standard: input.standard,
      optimization: input.optimization,
      sources: ["src/main.cpp"],
      includeDirs: ["include"],
      defines: [],
      libraries: [],
      compilerFlags: ["-Wall", "-Wextra"],
      output: `build/${input.name}.exe`,
    };
    put(`${target}\\${input.name}.pdpr`, `${JSON.stringify(manifest, null, 2)}\n`);
    projectFile = `${target}\\${input.name}.pdpr`;
  } else {
    put(`${target}\\src\\main.cpp`, source);
    ensureDir(`${target}\\include`);
    const standard = input.standard.replace(/^c\+\+/, "");
    put(
      `${target}\\CMakeLists.txt`,
      `cmake_minimum_required(VERSION 3.24)\n\nproject(${input.name} VERSION 0.1.0 LANGUAGES CXX)\n\nset(CMAKE_CXX_STANDARD ${standard})\nset(CMAKE_CXX_STANDARD_REQUIRED ON)\nset(CMAKE_CXX_EXTENSIONS OFF)\n\nif(NOT CMAKE_BUILD_TYPE)\n  set(CMAKE_BUILD_TYPE ${input.optimization === "release" ? "Release" : "Debug"})\nendif()\n\nadd_executable(${input.name} src/main.cpp)\n\ntarget_include_directories(${input.name} PRIVATE include)\n`,
    );
    projectFile = `${target}\\CMakeLists.txt`;
  }
  persist();
  return summarizeProject(projectFile);
}

function summaryFromDev(path: string): ProjectSummary {
  const text = state.files[path] ?? "";
  const root = dirname(path);
  const name = /^Name=(.+)$/m.exec(text)?.[1]?.trim() ?? stem(path);
  const sources: string[] = [];
  const count = Number(/^UnitCount=(\d+)$/m.exec(text)?.[1] ?? "0");
  for (let index = 1; index <= count; index += 1) {
    const unitSection = new RegExp(
      `\\[Unit${index}\\][^\\[]*?^FileName=(.+)$`,
      "ms",
    ).exec(text)?.[1];
    const unitProject = new RegExp(`^Unit${index}=(.+)$`, "m").exec(text)?.[1];
    const unit = (unitSection ?? unitProject)?.trim().replace(/\\/g, "/");
    if (unit && !sources.includes(unit)) sources.push(unit);
  }
  const flags = /^CppCompiler=(.*)$/m.exec(text)?.[1] ?? "";
  const standard = /-std=([^\s]+)/.exec(flags)?.[1] ?? "c++20";
  const optimization = /-O([123s])/.test(flags) ? "release" : "debug";
  return {
    kind: "dev",
    name,
    path,
    root,
    standard,
    optimization,
    sources,
    includeDirs: [],
    executableName: stem(path),
    entryFile: `${root}\\${(sources[0] ?? "main.cpp").replace(/\//g, "\\")}`,
  };
}

function summaryFromPdpr(path: string): ProjectSummary {
  const root = dirname(path);
  const manifest = JSON.parse(state.files[path] ?? "{}") as {
    name?: string;
    standard?: string;
    optimization?: string;
    sources?: string[];
    includeDirs?: string[];
    output?: string;
  };
  const sources = manifest.sources ?? ["src/main.cpp"];
  const output = manifest.output ?? `build/${stem(path)}.exe`;
  return {
    kind: "pdpr",
    name: manifest.name ?? stem(path),
    path,
    root,
    standard: manifest.standard ?? "c++20",
    optimization: manifest.optimization === "release" ? "release" : "debug",
    sources,
    includeDirs: manifest.includeDirs ?? [],
    executableName: stem(output),
    entryFile: `${root}\\${sources[0].replace(/\//g, "\\")}`,
  };
}

function summaryFromCmake(path: string): ProjectSummary {
  const text = state.files[path] ?? "";
  const root = dirname(path);
  const name = /^\s*project\s*\(\s*([^\s)]+)/m.exec(text)?.[1] ?? basename(root);
  const target = /add_executable\s*\(\s*([^\s)]+)/.exec(text)?.[1] ?? name;
  const sources = Array.from(
    text.matchAll(/[A-Za-z0-9_./\\-]+\.(?:cpp|cc|cxx|c\+\+|c)\b/gi),
  ).map((match) => match[0].replace(/\\/g, "/"));
  const standard = `c++${/CMAKE_CXX_STANDARD\s+(\d+)/i.exec(text)?.[1] ?? "20"}`;
  const optimization = /CMAKE_BUILD_TYPE\s+"?([A-Za-z]+)/i.exec(text)?.[1]?.toLowerCase().includes("release")
    ? "release"
    : "debug";
  return {
    kind: "cmake",
    name,
    path,
    root,
    standard,
    optimization,
    sources: Array.from(new Set(sources)),
    includeDirs: ["include"],
    executableName: target,
    entryFile: `${root}\\${(sources[0] ?? "src/main.cpp").replace(/\//g, "\\")}`,
  };
}

function summarizeProject(path: string): ProjectSummary {
  const ext = extension(path);
  if (ext === "dev") return summaryFromDev(path);
  if (ext === "pdpr") return summaryFromPdpr(path);
  if (ext === "txt" && basename(path).toLowerCase() === "cmakelists.txt") {
    return summaryFromCmake(path);
  }
  throw new Error("无法识别的项目文件。请选择 .dev、.pdpr 或 CMakeLists.txt。");
}

function ensureDemoProject(kind: "pdpr" | "cmake" | "dev"): ProjectSummary {
  const name = kind === "pdpr" ? "ShapeStudio" : kind === "cmake" ? "AtlasCLI" : "LedgerCLI";
  const target = `${PROJECT_ROOT}\\${name}`;
  const projectPath =
    kind === "cmake" ? `${target}\\CMakeLists.txt` : `${target}\\${name}.${kind}`;
  if (!(projectPath in state.files)) {
    ensureDir(PROJECT_ROOT);
    return createInternal({
      kind,
      name,
      parentDir: PROJECT_ROOT,
      standard: "c++20",
      optimization: "debug",
      template: "console",
    });
  }
  return summarizeProject(projectPath);
}

function ignoredSegment(path: string): boolean {
  return path
    .split("\\")
    .some((part) => ignoredDirs.has(part) || part.startsWith("."));
}

function makeTree(root: string, dir: string, depth: number): FileNode[] {
  if (depth > 9) return [];
  const nodes: FileNode[] = [];
  for (const directory of state.dirs) {
    if (directory === dir || dirname(directory) !== dir) continue;
    const name = basename(directory);
    if (ignoredDirs.has(name) || name.startsWith(".")) continue;
    nodes.push({
      name,
      path: directory,
      isDir: true,
      extension: null,
      children: makeTree(root, directory, depth + 1),
    });
  }
  for (const file of Object.keys(state.files)) {
    if (dirname(file) !== dir) continue;
    const name = basename(file);
    if (name === ".DS_Store" || name === "Thumbs.db") continue;
    nodes.push({
      name,
      path: file,
      isDir: false,
      extension: extension(file) || null,
      children: null,
    });
  }
  nodes.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  });
  return nodes;
}

function folderView(root: string): FolderView {
  const target = norm(root);
  return { root: target, name: basename(target), tree: makeTree(target, target, 0) };
}

function removePath(target: string): void {
  delete state.files[target];
  state.dirs = state.dirs.filter((dir) => dir !== target);
  for (const file of Object.keys(state.files)) {
    if (file.startsWith(`${target}\\`)) delete state.files[file];
  }
  state.dirs = state.dirs.filter((dir) => !dir.startsWith(`${target}\\`));
  for (const exe of Object.keys(state.outputs)) {
    if (exe === target || exe.startsWith(`${target}\\`)) delete state.outputs[exe];
  }
}

function renameInState(source: string, target: string): void {
  for (const key of Object.keys(state.files)) {
    if (key === source) {
      state.files[target] = state.files[key];
      delete state.files[key];
    } else if (key.startsWith(`${source}\\`)) {
      state.files[`${target}${key.slice(source.length)}`] = state.files[key];
      delete state.files[key];
    }
  }
  state.dirs = state.dirs.map((dir) => {
    if (dir === source) return target;
    if (dir.startsWith(`${source}\\`)) return `${target}${dir.slice(source.length)}`;
    return dir;
  });
  for (const key of Object.keys(state.outputs)) {
    if (key === source) {
      state.outputs[target] = state.outputs[key];
      delete state.outputs[key];
    } else if (key.startsWith(`${source}\\`)) {
      state.outputs[`${target}${key.slice(source.length)}`] = state.outputs[key];
      delete state.outputs[key];
    }
  }
}

function diagnosticFor(file: string, content: string): BuildResult["diagnostics"] {
  const lines = content.split(/\r?\n/);
  const index = lines.findIndex(
    (line) => line.includes("#error") || line.includes("SYNTAX_ERROR"),
  );
  if (index < 0) return [];
  return [
    {
      file,
      line: index + 1,
      column: Math.max(1, lines[index].indexOf("#error") + 1 || 1),
      severity: "error",
      message: lines[index].includes("#error")
        ? lines[index].replace(/^.*#error\s*/, "").trim() || "preprocessor error"
        : "expected ';' before end of input",
    },
  ];
}

function failedBuild(
  file: string,
  content: string,
  command: string,
): BuildResult {
  const diagnostics = diagnosticFor(file, content);
  return {
    success: false,
    executable: null,
    diagnostics,
    output: `${file}:${diagnostics[0]?.line ?? 1}:${diagnostics[0]?.column ?? 1}: error: ${diagnostics[0]?.message ?? "compilation failed"}\n`,
    command,
    durationMs: 286,
  };
}

function isCpp(path: string): boolean {
  return ["cpp", "cc", "cxx", "c++"].includes(extension(path));
}

function manualDemoOutput(): string {
  return sampleOutput(state.files[`${MANUAL_ROOT}\\main.cpp`] ?? "");
}

export const mockBackend = {
  async call<T>(command: string, args: Record<string, unknown>): Promise<T> {
    return (await dispatch(command, args)) as T;
  },

  async pickFolder(_title: string): Promise<string | null> {
    ensureManualDemo();
    return MANUAL_ROOT;
  },

  async pickProjectFile(): Promise<string | null> {
    const summary = ensureDemoProject("pdpr");
    return summary.path;
  },

  async pickCmakeFolder(): Promise<string | null> {
    const summary = ensureDemoProject("cmake");
    return summary.root;
  },
};

async function dispatch(
  command: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  switch (command) {
    case "get_app_info": {
      const info: AppInfo = {
        name: "ProDeveloper",
        version: "1.0.0",
        toolchain: {
          gccVersion: "16.2.0",
          gppVersion: "16.2.0",
          cmakeVersion: "4.5.2",
          ninjaVersion: "1.13.2",
          gccPath: "C:\\Program Files\\ProDeveloper\\toolchain\\gcc\\bin\\gcc.exe",
          gppPath: "C:\\Program Files\\ProDeveloper\\toolchain\\gcc\\bin\\g++.exe",
          cmakePath: "C:\\Program Files\\ProDeveloper\\toolchain\\cmake\\bin\\cmake.exe",
          ninjaPath: "C:\\Program Files\\ProDeveloper\\toolchain\\gcc\\bin\\ninja.exe",
          root: "C:\\Program Files\\ProDeveloper\\toolchain",
        },
      };
      return info;
    }
    case "open_folder": {
      const root = norm(String(args.path));
      if (!directoryExists(root)) throw new Error("所选路径不是文件夹。");
      return folderView(root);
    }
    case "scan_directory": {
      const root = norm(String(args.root));
      if (!directoryExists(root)) throw new Error("目标不是文件夹。");
      return makeTree(root, root, 0);
    }
    case "read_text_file": {
      const path = norm(String(args.path));
      if (!(path in state.files)) throw new Error("无法读取文件：文件不存在。");
      return state.files[path];
    }
    case "write_text_file": {
      put(String(args.path), String(args.content));
      persist();
      return null;
    }
    case "create_file": {
      const parent = norm(String(args.parent));
      const name = String(args.name).trim();
      if (!directoryExists(parent)) throw new Error("目标不是文件夹。");
      if (!name || /[<>:"/\\|?*]/.test(name)) throw new Error("文件名包含无效字符。");
      const target = `${parent}\\${name}`;
      if (pathExists(target)) throw new Error(`“${name}”已经存在。`);
      put(target, "");
      persist();
      return target;
    }
    case "create_directory": {
      const parent = norm(String(args.parent));
      const name = String(args.name).trim();
      if (!directoryExists(parent)) throw new Error("目标不是文件夹。");
      if (!name || /[<>:"/\\|?*]/.test(name)) throw new Error("文件夹名称包含无效字符。");
      const target = `${parent}\\${name}`;
      if (pathExists(target)) throw new Error(`“${name}”已经存在。`);
      ensureDir(target);
      persist();
      return target;
    }
    case "rename_path": {
      const source = norm(String(args.path));
      const newName = String(args.newName).trim();
      if (!pathExists(source)) throw new Error("要重命名的路径已不存在。");
      if (!newName || /[<>:"/\\|?*]/.test(newName)) throw new Error("名称包含无效字符。");
      const target = `${dirname(source)}\\${newName}`;
      if (pathExists(target)) throw new Error(`“${newName}”已经存在。`);
      renameInState(source, target);
      persist();
      return target;
    }
    case "delete_path": {
      removePath(norm(String(args.path)));
      persist();
      return null;
    }
    case "reveal_in_explorer":
      return null;
    case "search_in_files": {
      const root = norm(String(args.root));
      const query = String(args.query).trim();
      const caseSensitive = Boolean(args.caseSensitive);
      const results: SearchMatch[] = [];
      if (!query) return { results, truncated: false };
      const needle = caseSensitive ? query : query.toLowerCase();
      for (const [file, content] of Object.entries(state.files)) {
        if (!file.startsWith(`${root}\\`)) continue;
        if (ignoredSegment(file.slice(root.length + 1))) continue;
        const lines = content.split(/\r?\n/);
        for (let index = 0; index < lines.length; index += 1) {
          const line = lines[index];
          const haystack = caseSensitive ? line : line.toLowerCase();
          const column = haystack.indexOf(needle);
          if (column < 0) continue;
          results.push({
            path: file,
            relativePath: file.slice(root.length + 1),
            line: index + 1,
            column: column + 1,
            preview: line.trim().slice(0, 220),
          });
          if (results.length >= 300) {
            return { results, truncated: true };
          }
        }
      }
      return { results, truncated: false };
    }
    case "create_project": {
      return createInternal(args.request as NewProjectInput);
    }
    case "open_project": {
      let path = norm(String(args.path));
      if (directoryExists(path)) {
        const cmake = `${path}\\CMakeLists.txt`;
        if (cmake in state.files) {
          path = cmake;
        } else {
          const candidate = Object.keys(state.files).find(
            (file) =>
              dirname(file) === path &&
              (file.toLowerCase().endsWith(".dev") || file.toLowerCase().endsWith(".pdpr")),
          );
          if (!candidate) throw new Error("该文件夹不是可识别的项目。");
          path = candidate;
        }
      }
      if (!(path in state.files)) throw new Error("无法打开项目：文件不存在。");
      return summarizeProject(path);
    }
    case "build_file": {
      const request = args.request as {
        file: string;
        standard?: string;
        optimization?: "debug" | "release";
      };
      const file = norm(request.file);
      if (!isCpp(file)) {
        throw new Error("请先打开一个 C++ 源文件（.cpp / .cc / .cxx / .c++）再编译。");
      }
      const content = state.files[file] ?? "";
      const standard = request.standard ?? "c++20";
      const optimization = request.optimization ?? "debug";
      const output = `${dirname(file)}\\build\\${stem(file)}.exe`;
      const command = `C:\\Program Files\\ProDeveloper\\toolchain\\gcc\\bin\\g++.exe -std=${standard} ${optimization === "release" ? "-O2" : "-O0"} -Wall -Wextra "${file}" -o "${output}"`;
      const failed = diagnosticFor(file, content);
      if (failed.length > 0) return failedBuild(file, content, command);
      ensureDir(dirname(output));
      state.outputs[output] = sampleOutput(content);
      persist();
      return {
        success: true,
        executable: output,
        diagnostics: [],
        output: "",
        command,
        durationMs: 428,
      } satisfies BuildResult;
    }
    case "build_project": {
      const summary = summarizeProject(norm(String(args.path)));
      const entry = norm(summary.entryFile);
      const content = state.files[entry] ?? "";
      const output = `${summary.root}\\build\\${summary.executableName}.exe`;
      const command =
        summary.kind === "cmake"
          ? `cmake --fresh -S "${summary.root}" -B "${summary.root}\\build" -G Ninja\ncmake --build "${summary.root}\\build" --parallel`
          : `C:\\Program Files\\ProDeveloper\\toolchain\\gcc\\bin\\g++.exe -std=${summary.standard} -Wall -Wextra "${entry}" -o "${output}"`;
      const failed = diagnosticFor(entry, content);
      if (failed.length > 0) {
        return {
          ...failedBuild(entry, content, command),
          output: `${entry}:${failed[0].line}:${failed[0].column}: error: ${failed[0].message}\n`,
        } satisfies BuildResult;
      }
      ensureDir(dirname(output));
      state.outputs[output] = sampleOutput(content);
      persist();
      return {
        success: true,
        executable: output,
        diagnostics: [],
        output:
          summary.kind === "cmake"
            ? `-- Configuring done\n-- Generating done\n[1/2] Building CXX object CMakeFiles/${summary.executableName}.dir/src/main.cpp.obj\n[2/2] Linking CXX executable ${summary.executableName}.exe\n`
            : "",
        command,
        durationMs: summary.kind === "cmake" ? 1260 : 512,
      } satisfies BuildResult;
    }
    case "run_executable": {
      const request = args.request as {
        executable: string;
        workingDir?: string;
      };
      const executable = norm(request.executable);
      let stdout = state.outputs[executable];
      if (stdout === undefined) {
        stdout = executable.includes("ManualDemo")
          ? manualDemoOutput()
          : "Hello, ProDeveloper!\n";
      }
      return {
        executable,
        success: true,
        exitCode: 0,
        stdout,
        stderr: "",
        timedOut: false,
        durationMs: 36,
        command: `"${executable}"`,
      } satisfies RunResult;
    }
    default:
      throw new Error(`Mock backend 不支持命令：${command}`);
  }
}

// Keep TypeScript aware that these project kinds are intentionally handled.
const supportedKinds: ProjectKind[] = ["dev", "pdpr", "cmake"];
void supportedKinds;
