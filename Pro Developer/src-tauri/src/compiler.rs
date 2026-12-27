use crate::project::{
    normalize_optimization, normalize_standard, open_project, parse_dev_file, parse_pdpr_file,
};
use crate::toolchain::{self, Toolchain};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::ffi::OsString;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::OnceLock;
use std::time::{Duration, Instant, SystemTime};
use wait_timeout::ChildExt;

const DEFAULT_RUN_TIMEOUT_MS: u64 = 30_000;
const MAX_CAPTURE_BYTES: u64 = 2_000_000;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildDiagnostic {
    pub file: String,
    pub line: u32,
    pub column: u32,
    /// `error`, `warning` or `info`
    pub severity: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildResult {
    pub success: bool,
    pub executable: Option<String>,
    pub diagnostics: Vec<BuildDiagnostic>,
    pub output: String,
    pub command: String,
    pub duration_ms: u64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildFileRequest {
    pub file: String,
    pub standard: Option<String>,
    pub optimization: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunRequest {
    pub executable: String,
    pub working_dir: Option<String>,
    pub stdin: Option<String>,
    pub timeout_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunResult {
    pub executable: String,
    pub success: bool,
    pub exit_code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
    pub timed_out: bool,
    pub duration_ms: u64,
    pub command: String,
}

#[derive(Debug)]
struct CommandOutcome {
    success: bool,
    output: String,
    command: String,
    duration_ms: u64,
}

fn quote_arg(value: &str) -> String {
    if value.is_empty() {
        "\"\"".to_string()
    } else if value.chars().any(|ch| ch.is_whitespace() || ch == '"') {
        format!("\"{}\"", value.replace('"', "\\\""))
    } else {
        value.to_string()
    }
}

fn display_command(program: &Path, args: &[OsString]) -> String {
    let mut parts = vec![quote_arg(&program.to_string_lossy())];
    parts.extend(args.iter().map(|arg| quote_arg(&arg.to_string_lossy())));
    parts.join(" ")
}

fn command_output(stdout: &[u8], stderr: &[u8]) -> String {
    let out = String::from_utf8_lossy(stdout).trim_end().to_string();
    let err = String::from_utf8_lossy(stderr).trim_end().to_string();
    match (out.is_empty(), err.is_empty()) {
        (true, true) => String::new(),
        (false, true) => format!("{out}\n"),
        (true, false) => format!("{err}\n"),
        (false, false) => format!("{out}\n{err}\n"),
    }
}

fn run_tool(
    program: &Path,
    args: &[OsString],
    cwd: &Path,
    toolchain: &Toolchain,
) -> Result<CommandOutcome, String> {
    let started = Instant::now();
    let mut cmd = toolchain::command(program);
    cmd.args(args)
        .current_dir(cwd)
        .env("PATH", toolchain.path_env())
        .env("NO_COLOR", "1")
        .env("CLICOLOR", "0");
    let output = cmd
        .output()
        .map_err(|err| format!("无法启动 {}：{err}", program.display()))?;
    let duration_ms = started.elapsed().as_millis() as u64;
    Ok(CommandOutcome {
        success: output.status.success(),
        output: command_output(&output.stdout, &output.stderr),
        command: display_command(program, args),
        duration_ms,
    })
}

fn diagnostic_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"(?m)^(.+?):(\d+):(\d+):\s*(fatal error|error|warning|note):\s*(.+)$").unwrap()
    })
}

pub(crate) fn parse_diagnostics(output: &str, base_dir: &Path) -> Vec<BuildDiagnostic> {
    let mut diagnostics: Vec<BuildDiagnostic> = Vec::new();
    for caps in diagnostic_regex().captures_iter(output) {
        let raw_file = caps.get(1).map(|m| m.as_str().trim()).unwrap_or("");
        let line = caps
            .get(2)
            .and_then(|m| m.as_str().parse::<u32>().ok())
            .unwrap_or(0);
        let column = caps
            .get(3)
            .and_then(|m| m.as_str().parse::<u32>().ok())
            .unwrap_or(0);
        let severity = match caps.get(4).map(|m| m.as_str()).unwrap_or("error") {
            "warning" => "warning",
            "note" => "info",
            _ => "error",
        }
        .to_string();
        let message = caps
            .get(5)
            .map(|m| m.as_str().trim().to_string())
            .unwrap_or_default();

        let path = Path::new(raw_file);
        let file_path = if path.is_absolute() {
            path.to_path_buf()
        } else {
            base_dir.join(path)
        };
        let file = dunce::canonicalize(&file_path)
            .unwrap_or(file_path)
            .to_string_lossy()
            .to_string();

        let duplicate = diagnostics.iter().any(|existing| {
            existing.file == file
                && existing.line == line
                && existing.column == column
                && existing.message == message
                && existing.severity == severity
        });
        if !duplicate {
            diagnostics.push(BuildDiagnostic {
                file,
                line,
                column,
                severity,
                message,
            });
        }
    }
    diagnostics
}

fn standard_flag(standard: &str) -> Result<String, String> {
    normalize_standard(standard)
        .map(|value| format!("-std={value}"))
        .ok_or_else(|| format!("不支持的 C++ 标准：{standard}"))
}

fn optimization_flag(optimization: &str) -> &'static str {
    if normalize_optimization(optimization) == "release" {
        "-O2"
    } else {
        "-O0"
    }
}

fn resolve_from(root: &Path, value: &str) -> PathBuf {
    let path = Path::new(value);
    if path.is_absolute() {
        path.to_path_buf()
    } else {
        root.join(path)
    }
}

fn exe_file_name(stem: &str) -> String {
    if cfg!(windows) {
        format!("{stem}.exe")
    } else {
        stem.to_string()
    }
}

fn push_base_flags(args: &mut Vec<OsString>, standard: &str, optimization: &str) -> Result<(), String> {
    args.push(standard_flag(standard)?.into());
    args.push(optimization_flag(optimization).into());
    args.push("-Wall".into());
    args.push("-Wextra".into());
    args.push("-fdiagnostics-color=never".into());
    Ok(())
}

pub fn build_file(request: BuildFileRequest, toolchain: &Toolchain) -> Result<BuildResult, String> {
    let source = dunce::canonicalize(Path::new(&request.file))
        .map_err(|err| format!("无法找到源文件 {}：{err}", request.file))?;
    if !source.is_file() {
        return Err("目标不是文件。".to_string());
    }
    let extension = source
        .extension()
        .map(|ext| ext.to_string_lossy().to_ascii_lowercase())
        .unwrap_or_default();
    if !matches!(extension.as_str(), "cpp" | "cc" | "cxx" | "c++") {
        return Err("请先打开一个 C++ 源文件（.cpp / .cc / .cxx / .c++）再编译。".to_string());
    }
    let parent = source
        .parent()
        .ok_or_else(|| "无效的源文件路径。".to_string())?
        .to_path_buf();
    let stem = source
        .file_stem()
        .map(|value| value.to_string_lossy().to_string())
        .unwrap_or_else(|| "app".to_string());
    let output_dir = parent.join("build");
    fs::create_dir_all(&output_dir).map_err(|err| format!("无法创建 build 文件夹：{err}"))?;
    let output = output_dir.join(exe_file_name(&stem));

    let standard = request.standard.as_deref().unwrap_or("c++20");
    let optimization = request.optimization.as_deref().unwrap_or("debug");
    let mut args: Vec<OsString> = Vec::new();
    push_base_flags(&mut args, standard, optimization)?;
    args.push(format!("-I{}", parent.display()).into());
    args.push(source.clone().into_os_string());
    args.push("-o".into());
    args.push(output.clone().into_os_string());

    let outcome = run_tool(&toolchain.gpp(), &args, &parent, toolchain)?;
    let success = outcome.success && output.is_file();
    let diagnostics = parse_diagnostics(&outcome.output, &parent);
    Ok(BuildResult {
        success,
        executable: if success {
            Some(output.to_string_lossy().to_string())
        } else {
            None
        },
        diagnostics,
        output: outcome.output,
        command: outcome.command,
        duration_ms: outcome.duration_ms,
    })
}

pub fn build_project(path: String, toolchain: &Toolchain) -> Result<BuildResult, String> {
    let summary = open_project(path)?;
    match summary.kind.as_str() {
        "dev" => build_dev_project(&summary.path, toolchain),
        "pdpr" => build_pdpr_project(&summary.path, toolchain),
        "cmake" => build_cmake_project(&summary, toolchain),
        other => Err(format!("不支持的项目类型：{other}")),
    }
}

fn build_dev_project(path: &str, toolchain: &Toolchain) -> Result<BuildResult, String> {
    let details = parse_dev_file(Path::new(path))?;
    let output_dir = details.root.join("build");
    fs::create_dir_all(&output_dir).map_err(|err| format!("无法创建 build 文件夹：{err}"))?;
    let output = output_dir.join(exe_file_name(&details.exe_stem));

    let mut args: Vec<OsString> = Vec::new();
    push_base_flags(&mut args, &details.standard, &details.optimization)?;
    for flag in &details.compiler_flags {
        args.push(flag.into());
    }
    args.push(format!("-I{}", details.root.display()).into());
    for include in &details.include_dirs {
        args.push(format!("-I{}", resolve_from(&details.root, include).display()).into());
    }
    for source in &details.sources {
        args.push(resolve_from(&details.root, source).into_os_string());
    }
    args.push("-o".into());
    args.push(output.clone().into_os_string());
    for flag in &details.linker_flags {
        args.push(flag.into());
    }

    let outcome = run_tool(&toolchain.gpp(), &args, &details.root, toolchain)?;
    let success = outcome.success && output.is_file();
    let diagnostics = parse_diagnostics(&outcome.output, &details.root);
    Ok(BuildResult {
        success,
        executable: if success {
            Some(output.to_string_lossy().to_string())
        } else {
            None
        },
        diagnostics,
        output: outcome.output,
        command: outcome.command,
        duration_ms: outcome.duration_ms,
    })
}

fn library_arg(root: &Path, library: &str) -> OsString {
    let value = library.trim();
    if value.starts_with('-') {
        return value.into();
    }
    if value.contains('/') || value.contains('\\') || value.ends_with(".a") || value.ends_with(".lib") {
        return resolve_from(root, value).into_os_string();
    }
    format!("-l{value}").into()
}

fn build_pdpr_project(path: &str, toolchain: &Toolchain) -> Result<BuildResult, String> {
    let details = parse_pdpr_file(Path::new(path))?;
    let manifest = &details.manifest;
    let standard = manifest
        .standard
        .as_deref()
        .and_then(normalize_standard)
        .unwrap_or_else(|| "c++20".to_string());
    let optimization = normalize_optimization(manifest.optimization.as_deref().unwrap_or("debug"));
    let stem = details
        .project_path
        .file_stem()
        .map(|value| value.to_string_lossy().to_string())
        .unwrap_or_else(|| manifest.name.clone());
    let output = match manifest.output.as_deref().filter(|value| !value.trim().is_empty()) {
        Some(value) => resolve_from(&details.root, value),
        None => details.root.join("build").join(exe_file_name(&stem)),
    };
    if let Some(parent) = output.parent() {
        fs::create_dir_all(parent).map_err(|err| format!("无法创建输出目录：{err}"))?;
    }

    let mut args: Vec<OsString> = Vec::new();
    push_base_flags(&mut args, &standard, &optimization)?;
    for flag in &manifest.compiler_flags {
        args.push(flag.into());
    }
    for define in &manifest.defines {
        args.push(format!("-D{define}").into());
    }
    for include in &manifest.include_dirs {
        args.push(format!("-I{}", resolve_from(&details.root, include).display()).into());
    }
    for source in &manifest.sources {
        args.push(resolve_from(&details.root, source).into_os_string());
    }
    args.push("-o".into());
    args.push(output.clone().into_os_string());
    for library in &manifest.libraries {
        args.push(library_arg(&details.root, library));
    }

    let outcome = run_tool(&toolchain.gpp(), &args, &details.root, toolchain)?;
    let success = outcome.success && output.is_file();
    let diagnostics = parse_diagnostics(&outcome.output, &details.root);
    Ok(BuildResult {
        success,
        executable: if success {
            Some(output.to_string_lossy().to_string())
        } else {
            None
        },
        diagnostics,
        output: outcome.output,
        command: outcome.command,
        duration_ms: outcome.duration_ms,
    })
}

fn collect_executables(dir: &Path, depth: usize, out: &mut Vec<PathBuf>) {
    if depth > 4 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.filter_map(Result::ok) {
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if file_type.is_symlink() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        let path = entry.path();
        if file_type.is_dir() {
            if matches!(
                name.as_str(),
                "CMakeFiles" | "CMakeTmp" | "Testing" | "_deps" | "CMakeScratch"
            ) {
                continue;
            }
            collect_executables(&path, depth + 1, out);
        } else if file_type.is_file() {
            let lower = name.to_ascii_lowercase();
            if lower.ends_with(".exe") || (!cfg!(windows) && !name.contains('.')) {
                out.push(path);
            }
        }
    }
}

fn modified_time(path: &Path) -> SystemTime {
    fs::metadata(path)
        .and_then(|meta| meta.modified())
        .unwrap_or(SystemTime::UNIX_EPOCH)
}

fn find_cmake_executable(build_dir: &Path, executable_name: &str) -> Option<PathBuf> {
    let file_name = exe_file_name(executable_name);
    let direct_candidates = [
        build_dir.join(&file_name),
        build_dir.join(executable_name),
        build_dir.join("Debug").join(&file_name),
        build_dir.join("Release").join(&file_name),
    ];
    for candidate in direct_candidates {
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    let mut found = Vec::new();
    collect_executables(build_dir, 0, &mut found);
    found.sort_by(|a, b| modified_time(b).cmp(&modified_time(a)));
    found.into_iter().next()
}

fn build_cmake_project(
    summary: &crate::project::ProjectSummary,
    toolchain: &Toolchain,
) -> Result<BuildResult, String> {
    let root = PathBuf::from(&summary.root);
    let build_dir = root.join("build");
    let profile = if summary.optimization == "release" {
        "Release"
    } else {
        "Debug"
    };
    if !toolchain.ninja().is_file() {
        return Err("内置工具链中缺少 ninja.exe，无法构建 CMake 项目。".to_string());
    }

    let configure_args: Vec<OsString> = vec![
        "--fresh".into(),
        "--log-level=WARNING".into(),
        "-S".into(),
        root.clone().into_os_string(),
        "-B".into(),
        build_dir.clone().into_os_string(),
        "-G".into(),
        "Ninja".into(),
        format!("-DCMAKE_BUILD_TYPE={profile}").into(),
        format!("-DCMAKE_CXX_COMPILER={}", toolchain.gpp().display()).into(),
        format!("-DCMAKE_C_COMPILER={}", toolchain.gcc().display()).into(),
        format!("-DCMAKE_MAKE_PROGRAM={}", toolchain.ninja().display()).into(),
        "-DCMAKE_COLOR_DIAGNOSTICS=OFF".into(),
        "-DCMAKE_EXPORT_COMPILE_COMMANDS=ON".into(),
    ];
    let configure = run_tool(&toolchain.cmake(), &configure_args, &root, toolchain)?;

    if !configure.success {
        let diagnostics = parse_diagnostics(&configure.output, &root);
        return Ok(BuildResult {
            success: false,
            executable: None,
            diagnostics,
            output: configure.output,
            command: configure.command,
            duration_ms: configure.duration_ms,
        });
    }

    let build_args: Vec<OsString> = vec![
        "--build".into(),
        build_dir.clone().into_os_string(),
        "--parallel".into(),
    ];
    let build = run_tool(&toolchain.cmake(), &build_args, &root, toolchain)?;
    let combined_command = format!("{}\n{}", configure.command, build.command);
    let combined_output = match (configure.output.trim().is_empty(), build.output.trim().is_empty()) {
        (true, _) => build.output.clone(),
        (_, true) => configure.output.clone(),
        _ => format!("{}{}", configure.output, build.output),
    };
    let duration_ms = configure.duration_ms + build.duration_ms;
    let diagnostics = parse_diagnostics(&combined_output, &root);

    if !build.success {
        return Ok(BuildResult {
            success: false,
            executable: None,
            diagnostics,
            output: combined_output,
            command: combined_command,
            duration_ms,
        });
    }

    let executable = find_cmake_executable(&build_dir, &summary.executable_name);
    let mut output = combined_output;
    if executable.is_none() {
        if !output.is_empty() && !output.ends_with('\n') {
            output.push('\n');
        }
        output.push_str("构建已完成，但未能在 build 目录中找到可执行文件。\n");
    }
    Ok(BuildResult {
        success: true,
        executable: executable.map(|path| path.to_string_lossy().to_string()),
        diagnostics,
        output,
        command: combined_command,
        duration_ms,
    })
}

pub fn run_executable(request: RunRequest, toolchain: &Toolchain) -> Result<RunResult, String> {
    let executable = dunce::canonicalize(Path::new(&request.executable))
        .map_err(|err| format!("找不到可执行文件 {}：{err}", request.executable))?;
    if !executable.is_file() {
        return Err("目标不是可执行文件。".to_string());
    }
    let exe_parent = executable
        .parent()
        .ok_or_else(|| "无效的可执行文件路径。".to_string())?
        .to_path_buf();
    let working_dir = match request.working_dir.as_deref() {
        Some(dir) => {
            let path = PathBuf::from(dir);
            if !path.is_dir() {
                return Err(format!("工作目录不存在：{}", path.display()));
            }
            path
        }
        None => exe_parent,
    };
    let timeout_ms = request
        .timeout_ms
        .unwrap_or(DEFAULT_RUN_TIMEOUT_MS)
        .clamp(500, 120_000);
    let command = display_command(&executable, &[]);

    let mut cmd = toolchain::command(&executable);
    cmd.current_dir(&working_dir)
        .env("PATH", toolchain.path_env())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let started = Instant::now();
    let mut child = cmd
        .spawn()
        .map_err(|err| format!("无法启动 {}：{err}", executable.display()))?;

    if let Some(mut stdin) = child.stdin.take() {
        if let Some(input) = request.stdin.as_deref() {
            let _ = stdin.write_all(input.as_bytes());
        }
    }

    let stdout_handle = child.stdout.take().map(|mut stdout| {
        std::thread::spawn(move || {
            let mut buffer = Vec::new();
            let _ = stdout
                .by_ref()
                .take(MAX_CAPTURE_BYTES)
                .read_to_end(&mut buffer);
            buffer
        })
    });
    let stderr_handle = child.stderr.take().map(|mut stderr| {
        std::thread::spawn(move || {
            let mut buffer = Vec::new();
            let _ = stderr
                .by_ref()
                .take(MAX_CAPTURE_BYTES)
                .read_to_end(&mut buffer);
            buffer
        })
    });

    let status = match child.wait_timeout(Duration::from_millis(timeout_ms)) {
        Ok(Some(status)) => Some(status),
        Ok(None) => {
            let _ = child.kill();
            let _ = child.wait();
            None
        }
        Err(err) => {
            let _ = child.kill();
            let _ = child.wait();
            return Err(format!("等待程序退出时出错：{err}"));
        }
    };
    let duration_ms = started.elapsed().as_millis() as u64;
    let timed_out = status.is_none();
    let exit_code = status.and_then(|value| value.code());
    let stdout_bytes = stdout_handle
        .and_then(|handle| handle.join().ok())
        .unwrap_or_default();
    let stderr_bytes = stderr_handle
        .and_then(|handle| handle.join().ok())
        .unwrap_or_default();

    Ok(RunResult {
        executable: executable.to_string_lossy().to_string(),
        success: !timed_out && exit_code == Some(0),
        exit_code,
        stdout: String::from_utf8_lossy(&stdout_bytes).to_string(),
        stderr: String::from_utf8_lossy(&stderr_bytes).to_string(),
        timed_out,
        duration_ms,
        command,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn diagnostics_are_parsed_from_windows_and_relative_paths() {
        let base = Path::new(r"C:\work\demo");
        let text = "C:\\work\\demo\\main.cpp:7:12: error: 'cout' was not declared in this scope\nC:\\work\\demo\\util.hpp:3:1: warning: unused variable 'x' [-Wunused-variable]\nmain.cpp:9:2: note: suggested alternative\ncollect2.exe: error: ld returned 1 exit status\n";
        let diagnostics = parse_diagnostics(text, base);
        assert_eq!(diagnostics.len(), 3);
        assert_eq!(diagnostics[0].line, 7);
        assert_eq!(diagnostics[0].column, 12);
        assert_eq!(diagnostics[0].severity, "error");
        assert!(diagnostics[0].file.ends_with("main.cpp"));
        assert_eq!(diagnostics[1].severity, "warning");
        assert_eq!(diagnostics[2].severity, "info");
    }

    #[test]
    fn quote_arg_quotes_paths_with_spaces() {
        assert_eq!(quote_arg("g++"), "g++");
        assert_eq!(quote_arg("C:\\My Folder\\main.cpp"), "\"C:\\My Folder\\main.cpp\"");
    }
}
