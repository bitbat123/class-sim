mod compiler;
mod project;
mod toolchain;
mod workspace;

use compiler::{BuildFileRequest, BuildResult, RunRequest, RunResult};
use project::{NewProjectRequest, ProjectSummary};
use serde::Serialize;
use tauri::{AppHandle, Manager};
use toolchain::{Toolchain, ToolchainInfo};
use workspace::{FileNode, FolderView, SearchResponse};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppInfo {
    name: String,
    version: String,
    toolchain: ToolchainInfo,
}

fn toolchain_for(app: &AppHandle) -> Result<Toolchain, String> {
    let resource_dir = app.path().resource_dir().ok();
    Toolchain::discover(resource_dir.as_deref())
}

#[tauri::command]
fn get_app_info(app: AppHandle) -> Result<AppInfo, String> {
    let toolchain = toolchain_for(&app)?;
    Ok(AppInfo {
        name: "ProDeveloper".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        toolchain: toolchain.info(),
    })
}

#[tauri::command]
fn open_folder(path: String) -> Result<FolderView, String> {
    workspace::open_folder(path)
}

#[tauri::command]
fn scan_directory(root: String) -> Result<Vec<FileNode>, String> {
    workspace::scan_directory(root)
}

#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    workspace::read_text_file(path)
}

#[tauri::command]
fn write_text_file(path: String, content: String) -> Result<(), String> {
    workspace::write_text_file(path, content)
}

#[tauri::command]
fn create_file(parent: String, name: String) -> Result<String, String> {
    workspace::create_file(parent, name)
}

#[tauri::command]
fn create_directory(parent: String, name: String) -> Result<String, String> {
    workspace::create_directory(parent, name)
}

#[tauri::command]
fn rename_path(path: String, new_name: String) -> Result<String, String> {
    workspace::rename_path(path, new_name)
}

#[tauri::command]
fn delete_path(path: String) -> Result<(), String> {
    workspace::delete_path(path)
}

#[tauri::command]
fn reveal_in_explorer(path: String) -> Result<(), String> {
    workspace::reveal_in_explorer(path)
}

#[tauri::command]
fn search_in_files(
    root: String,
    query: String,
    case_sensitive: bool,
) -> Result<SearchResponse, String> {
    workspace::search_in_files(root, query, case_sensitive)
}

#[tauri::command]
fn create_project(request: NewProjectRequest) -> Result<ProjectSummary, String> {
    project::create_project(request)
}

#[tauri::command]
fn open_project(path: String) -> Result<ProjectSummary, String> {
    project::open_project(path)
}

#[tauri::command(async)]
fn build_file(app: AppHandle, request: BuildFileRequest) -> Result<BuildResult, String> {
    let toolchain = toolchain_for(&app)?;
    compiler::build_file(request, &toolchain)
}

#[tauri::command(async)]
fn build_project(app: AppHandle, path: String) -> Result<BuildResult, String> {
    let toolchain = toolchain_for(&app)?;
    compiler::build_project(path, &toolchain)
}

#[tauri::command(async)]
fn run_executable(app: AppHandle, request: RunRequest) -> Result<RunResult, String> {
    let toolchain = toolchain_for(&app)?;
    compiler::run_executable(request, &toolchain)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_app_info,
            open_folder,
            scan_directory,
            read_text_file,
            write_text_file,
            create_file,
            create_directory,
            rename_path,
            delete_path,
            reveal_in_explorer,
            search_in_files,
            create_project,
            open_project,
            build_file,
            build_project,
            run_executable
        ])
        .run(tauri::generate_context!())
        .expect("ProDeveloper 启动失败");
}
