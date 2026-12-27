import type { FileNode } from "../types";

export type FileGlyphKind =
  | "cpp"
  | "header"
  | "cmake"
  | "dev"
  | "pdpr"
  | "markdown"
  | "json"
  | "gitignore"
  | "text";

export function basename(path: string): string {
  const value = path.replace(/[\\/]+$/, "");
  const index = Math.max(value.lastIndexOf("\\"), value.lastIndexOf("/"));
  return index < 0 ? value : value.slice(index + 1);
}

export function dirname(path: string): string {
  const value = path.replace(/[\\/]+$/, "");
  const index = Math.max(value.lastIndexOf("\\"), value.lastIndexOf("/"));
  return index < 0 ? value : value.slice(0, index);
}

export function joinPath(parent: string, child: string): string {
  const separator = parent.includes("\\") || /^[A-Za-z]:/.test(parent) ? "\\" : "/";
  return `${parent.replace(/[\\/]+$/, "")}${separator}${child.replace(/^[\\/]+/, "")}`;
}

export function normalizeSlashes(path: string): string {
  return path.replace(/\\/g, "/");
}

export function relativePath(root: string, path: string): string {
  const normalizedRoot = root.replace(/[\\/]+$/, "");
  if (path.toLowerCase().startsWith(normalizedRoot.toLowerCase())) {
    return path
      .slice(normalizedRoot.length)
      .replace(/^[\\/]+/, "")
      .replace(/\\/g, "/");
  }
  return normalizeSlashes(path);
}

export function relativeDisplay(root: string, path: string): string {
  return relativePath(root, path) || basename(path);
}

export function extname(path: string): string {
  const name = basename(path);
  const index = name.lastIndexOf(".");
  return index > 0 ? name.slice(index + 1).toLowerCase() : "";
}

export function isCppSource(path: string): boolean {
  return ["cpp", "cc", "cxx", "c++"].includes(extname(path));
}

export function isCppFile(path: string): boolean {
  return ["cpp", "cc", "cxx", "c++", "h", "hpp", "hh", "hxx"].includes(
    extname(path),
  );
}

export function languageForFile(path: string): string {
  const name = basename(path).toLowerCase();
  const ext = extname(path);
  if (["cpp", "cc", "cxx", "c++", "h", "hpp", "hh", "hxx", "inl"].includes(ext)) {
    return "cpp";
  }
  if (ext === "pdpr" || ext === "json") return "json";
  if (ext === "md" || ext === "markdown") return "markdown";
  if (name === "cmakelists.txt" || ext === "cmake") return "cmake";
  if (ext === "dev") return "properties";
  return "text";
}

export function glyphKindForFile(path: string): FileGlyphKind {
  const name = basename(path).toLowerCase();
  const ext = extname(path);
  if (["cpp", "cc", "cxx", "c++"].includes(ext)) return "cpp";
  if (["h", "hpp", "hh", "hxx", "inl"].includes(ext)) return "header";
  if (name === "cmakelists.txt" || ext === "cmake") return "cmake";
  if (ext === "dev") return "dev";
  if (ext === "pdpr") return "pdpr";
  if (ext === "md" || ext === "markdown") return "markdown";
  if (ext === "json") return "json";
  if (name === ".gitignore" || name === ".gitattributes") return "gitignore";
  return "text";
}

export function flattenFiles(nodes: FileNode[]): FileNode[] {
  const result: FileNode[] = [];
  const visit = (items: FileNode[]) => {
    for (const node of items) {
      if (node.isDir) {
        if (node.children) visit(node.children);
      } else {
        result.push(node);
      }
    }
  };
  visit(nodes);
  return result;
}

export function collectDirectories(
  nodes: FileNode[],
  maxDepth = 2,
): string[] {
  const result: string[] = [];
  const visit = (items: FileNode[], depth: number) => {
    if (depth > maxDepth) return;
    for (const node of items) {
      if (node.isDir) {
        result.push(node.path);
        if (node.children && depth < maxDepth) {
          visit(node.children, depth + 1);
        }
      }
    }
  };
  visit(nodes, 0);
  return result;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`;
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.round((ms % 60_000) / 1000);
  return `${minutes} 分 ${seconds} 秒`;
}

export function formatClock(timestamp: number): string {
  const date = new Date(timestamp);
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatRecentDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return `今天 ${formatClock(timestamp)}`;
  }
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric",
  }).format(date);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function truncateMiddle(value: string, max = 64): string {
  if (value.length <= max) return value;
  const head = Math.ceil((max - 1) * 0.6);
  const tail = Math.floor((max - 1) * 0.4);
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function lineCount(content: string): number {
  if (!content) return 1;
  return content.split(/\r\n|\r|\n/).length;
}

export function projectKindLabel(kind: string): string {
  if (kind === "dev") return "Dev-C++ 项目";
  if (kind === "pdpr") return "ProDeveloper 项目";
  if (kind === "cmake") return "CMake 项目";
  return kind;
}

export function projectKindShort(kind: string): string {
  if (kind === "dev") return "DEV";
  if (kind === "pdpr") return "PDPR";
  if (kind === "cmake") return "CMAKE";
  return kind.toUpperCase();
}

export function standardLabel(standard: string): string {
  return standard
    .replace(/^c\+\+/, "C++")
    .replace(/^gnu\+\+/, "C++")
    .toUpperCase();
}

export function optimizationLabel(optimization: string): string {
  return optimization === "release" ? "Release" : "Debug";
}

export function shortcutModifier(): string {
  return navigator.platform.toLowerCase().includes("mac") ? "⌘" : "Ctrl";
}
