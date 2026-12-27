import { invoke } from "@tauri-apps/api/core";
import type {
  AppInfo,
  BuildResult,
  FileNode,
  FolderView,
  NewProjectInput,
  Optimization,
  ProjectSummary,
  RunResult,
  SearchResponse,
} from "../types";

export const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

async function mockBackend() {
  const mod = await import("../mock");
  return mod.mockBackend;
}

async function call<T>(
  command: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  if (isTauri) {
    return invoke<T>(command, args);
  }
  const mock = await mockBackend();
  return mock.call<T>(command, args);
}

export async function getAppInfo(): Promise<AppInfo> {
  return call<AppInfo>("get_app_info");
}

export async function openFolder(path: string): Promise<FolderView> {
  return call<FolderView>("open_folder", { path });
}

export async function scanDirectory(root: string): Promise<FileNode[]> {
  return call<FileNode[]>("scan_directory", { root });
}

export async function readTextFile(path: string): Promise<string> {
  return call<string>("read_text_file", { path });
}

export async function writeTextFile(
  path: string,
  content: string,
): Promise<void> {
  return call<void>("write_text_file", { path, content });
}

export async function createFile(
  parent: string,
  name: string,
): Promise<string> {
  return call<string>("create_file", { parent, name });
}

export async function createDirectory(
  parent: string,
  name: string,
): Promise<string> {
  return call<string>("create_directory", { parent, name });
}

export async function renamePath(
  path: string,
  newName: string,
): Promise<string> {
  return call<string>("rename_path", { path, newName });
}

export async function deletePath(path: string): Promise<void> {
  return call<void>("delete_path", { path });
}

export async function revealInExplorer(path: string): Promise<void> {
  return call<void>("reveal_in_explorer", { path });
}

export async function searchInFiles(
  root: string,
  query: string,
  caseSensitive: boolean,
): Promise<SearchResponse> {
  return call<SearchResponse>("search_in_files", {
    root,
    query,
    caseSensitive,
  });
}

export async function createProject(
  request: NewProjectInput,
): Promise<ProjectSummary> {
  return call<ProjectSummary>("create_project", { request });
}

export async function openProject(path: string): Promise<ProjectSummary> {
  return call<ProjectSummary>("open_project", { path });
}

export async function buildFile(
  file: string,
  standard: string,
  optimization: Optimization,
): Promise<BuildResult> {
  return call<BuildResult>("build_file", {
    request: { file, standard, optimization },
  });
}

export async function buildProject(path: string): Promise<BuildResult> {
  return call<BuildResult>("build_project", { path });
}

export async function runExecutable(request: {
  executable: string;
  workingDir?: string;
  stdin?: string;
  timeoutMs?: number;
}): Promise<RunResult> {
  return call<RunResult>("run_executable", { request });
}

export async function pickFolder(
  title: string,
  defaultPath?: string,
): Promise<string | null> {
  if (isTauri) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const selected = await open({
      directory: true,
      multiple: false,
      title,
      defaultPath,
    });
    return typeof selected === "string" ? selected : null;
  }
  return (await mockBackend()).pickFolder(title);
}

export async function pickProjectFile(): Promise<string | null> {
  if (isTauri) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const selected = await open({
      directory: false,
      multiple: false,
      title: "打开项目文件",
      filters: [
        { name: "ProDeveloper 项目", extensions: ["dev", "pdpr"] },
        { name: "所有文件", extensions: ["*"] },
      ],
    });
    return typeof selected === "string" ? selected : null;
  }
  return (await mockBackend()).pickProjectFile();
}

export async function pickCmakeFolder(): Promise<string | null> {
  if (isTauri) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const selected = await open({
      directory: true,
      multiple: false,
      title: "选择 CMake 项目文件夹",
    });
    return typeof selected === "string" ? selected : null;
  }
  return (await mockBackend()).pickCmakeFolder();
}
