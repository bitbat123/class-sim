use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectSummary {
    /// `dev`, `pdpr` or `cmake`
    pub kind: String,
    pub name: String,
    /// Absolute path to the project file (`.dev`, `.pdpr` or `CMakeLists.txt`).
    pub path: String,
    /// Absolute path to the project folder.
    pub root: String,
    pub standard: String,
    /// `debug` or `release`
    pub optimization: String,
    pub sources: Vec<String>,
    pub include_dirs: Vec<String>,
    pub executable_name: String,
    pub entry_file: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewProjectRequest {
    pub kind: String,
    pub name: String,
    pub parent_dir: String,
    pub standard: Option<String>,
    pub optimization: Option<String>,
    /// `console` (default) or `blank`
    pub template: Option<String>,
}

#[derive(Debug, Clone)]
pub(crate) struct DevDetails {
    pub name: String,
    pub exe_stem: String,
    pub project_path: PathBuf,
    pub root: PathBuf,
    pub sources: Vec<String>,
    pub include_dirs: Vec<String>,
    pub compiler_flags: Vec<String>,
    pub linker_flags: Vec<String>,
    pub standard: String,
    pub optimization: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PdprManifest {
    #[serde(default)]
    pub format: Option<String>,
    #[serde(default)]
    pub version: Option<u32>,
    pub name: String,
    #[serde(default)]
    pub kind: Option<String>,
    #[serde(default)]
    pub standard: Option<String>,
    #[serde(default)]
    pub optimization: Option<String>,
    #[serde(default)]
    pub sources: Vec<String>,
    #[serde(default)]
    pub include_dirs: Vec<String>,
    #[serde(default)]
    pub defines: Vec<String>,
    #[serde(default)]
    pub libraries: Vec<String>,
    #[serde(default)]
    pub compiler_flags: Vec<String>,
    #[serde(default)]
    pub output: Option<String>,
}

#[derive(Debug, Clone)]
pub(crate) struct PdprDetails {
    pub manifest: PdprManifest,
    pub root: PathBuf,
    pub project_path: PathBuf,
}

pub fn normalize_standard(raw: &str) -> Option<String> {
    let value = raw
        .trim()
        .trim_start_matches("-std=")
        .trim()
        .to_ascii_lowercase();
    let tail = if let Some(rest) = value.strip_prefix("gnu++") {
        rest
    } else if let Some(rest) = value.strip_prefix("c++") {
        rest
    } else {
        return None;
    };
    let canonical = match tail {
        "98" | "03" => "c++98",
        "0x" | "11" => "c++11",
        "1y" | "14" => "c++14",
        "1z" | "17" => "c++17",
        "2a" | "20" => "c++20",
        "2b" | "23" => "c++23",
        "2c" | "26" => "c++26",
        _ => return None,
    };
    Some(canonical.to_string())
}

pub fn normalize_optimization(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "release" | "o2" | "o3" | "os" | "relwithdebinfo" | "minsizerel" => "release".to_string(),
        _ => "debug".to_string(),
    }
}

fn path_string(path: &Path) -> String {
    path.to_string_lossy().to_string()
}

fn normalized_slashes(value: &str) -> String {
    value.trim().replace('\\', "/")
}

fn canonical_dir(path: &Path) -> Result<PathBuf, String> {
    let canonical = dunce::canonicalize(path)
        .map_err(|err| format!("无法访问文件夹 {}：{err}", path.display()))?;
    if !canonical.is_dir() {
        return Err("目标不是文件夹。".to_string());
    }
    Ok(canonical)
}

fn canonical_file(path: &Path) -> Result<PathBuf, String> {
    let canonical = dunce::canonicalize(path)
        .map_err(|err| format!("无法访问文件 {}：{err}", path.display()))?;
    if !canonical.is_file() {
        return Err("目标不是文件。".to_string());
    }
    Ok(canonical)
}

type Ini = BTreeMap<String, BTreeMap<String, String>>;

fn parse_ini(text: &str) -> Ini {
    let mut sections: Ini = BTreeMap::new();
    let mut current = "project".to_string();
    for raw_line in text.trim_start_matches('\u{feff}').lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with(';') || line.starts_with('#') {
            continue;
        }
        if line.starts_with('[') && line.ends_with(']') {
            current = line[1..line.len() - 1].trim().to_ascii_lowercase();
            continue;
        }
        if let Some((key, value)) = line.split_once('=') {
            sections
                .entry(current.clone())
                .or_default()
                .insert(key.trim().to_ascii_lowercase(), value.trim().to_string());
        }
    }
    sections
}

fn ini_get<'a>(ini: &'a Ini, section: &str, key: &str) -> Option<&'a str> {
    ini.get(section)
        .and_then(|values| values.get(key))
        .map(String::as_str)
}

fn parse_standard_from_flags(flags: &str, fallback: &str) -> (String, Vec<String>) {
    let mut standard = normalize_standard(fallback).unwrap_or_else(|| "c++20".to_string());
    let mut optimization = None;
    let mut extra = Vec::new();
    for token in flags.split_whitespace() {
        if let Some(value) = token.strip_prefix("-std=") {
            if let Some(std) = normalize_standard(value) {
                standard = std;
                continue;
            }
        }
        if token.starts_with("-O") {
            optimization = Some(normalize_optimization(token));
            continue;
        }
        if token == "-Wall" || token == "-Wextra" {
            continue;
        }
        extra.push(token.to_string());
    }
    (standard, extra)
}

pub(crate) fn parse_dev_file(path: &Path) -> Result<DevDetails, String> {
    let project_path = canonical_file(path)?;
    let root = project_path
        .parent()
        .ok_or_else(|| "无效的项目路径。".to_string())?
        .to_path_buf();
    let text = fs::read_to_string(&project_path)
        .map_err(|err| format!("无法读取 Dev-C++ 项目文件：{err}"))?;
    let ini = parse_ini(&text);
    let file_stem = project_path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "app".to_string());
    let name = ini_get(&ini, "project", "name")
        .filter(|s| !s.trim().is_empty())
        .unwrap_or(&file_stem)
        .to_string();

    let unit_count = ini_get(&ini, "project", "unitcount")
        .and_then(|value| value.trim().parse::<usize>().ok())
        .unwrap_or(0);

    let mut units: Vec<usize> = Vec::new();
    for index in 1..=unit_count {
        units.push(index);
    }
    if units.is_empty() {
        for (section, values) in &ini {
            if let Some(rest) = section.strip_prefix("unit") {
                if let Ok(index) = rest.parse::<usize>() {
                    if values.contains_key("filename") {
                        units.push(index);
                    }
                }
            }
        }
        for (key, _) in ini.get("project").into_iter().flatten() {
            if let Some(rest) = key.strip_prefix("unit") {
                if let Ok(index) = rest.parse::<usize>() {
                    units.push(index);
                }
            }
        }
        units.sort_unstable();
        units.dedup();
    }

    let mut sources = Vec::new();
    for index in units {
        let unit_section = format!("unit{index}");
        let from_section = ini_get(&ini, &unit_section, "filename");
        let from_project = ini_get(&ini, "project", &format!("unit{index}"));
        if let Some(value) = from_section.or(from_project) {
            let normalized = normalized_slashes(value);
            if !normalized.is_empty() && !sources.contains(&normalized) {
                sources.push(normalized);
            }
        }
    }
    if sources.is_empty() {
        return Err("Dev-C++ 项目中没有找到源文件单元（Unit）。".to_string());
    }

    let cpp_compiler = ini_get(&ini, "project", "cppcompiler").unwrap_or("");
    let (standard, compiler_flags) = parse_standard_from_flags(cpp_compiler, "c++20");
    let optimization = {
        let from_flags = cpp_compiler
            .split_whitespace()
            .find(|token| token.starts_with("-O"))
            .map(normalize_optimization)
            .unwrap_or_else(|| "debug".to_string());
        from_flags
    };
    let linker_flags = ini_get(&ini, "project", "linker")
        .unwrap_or("")
        .split_whitespace()
        .map(str::to_string)
        .collect::<Vec<_>>();
    let include_dirs = ini_get(&ini, "project", "includes")
        .unwrap_or("")
        .split(|ch| ch == ';' || ch == '\n' || ch == '\r')
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(normalized_slashes)
        .collect::<Vec<_>>();

    Ok(DevDetails {
        name,
        exe_stem: file_stem,
        project_path,
        root,
        sources,
        include_dirs,
        compiler_flags,
        linker_flags,
        standard,
        optimization,
    })
}

fn summary_from_dev(details: DevDetails) -> ProjectSummary {
    let entry = if Path::new(&details.sources[0]).is_absolute() {
        PathBuf::from(&details.sources[0])
    } else {
        details.root.join(&details.sources[0])
    };
    ProjectSummary {
        kind: "dev".to_string(),
        name: details.name,
        path: path_string(&details.project_path),
        root: path_string(&details.root),
        standard: details.standard,
        optimization: details.optimization,
        sources: details.sources,
        include_dirs: details.include_dirs,
        executable_name: details.exe_stem,
        entry_file: path_string(&entry),
    }
}

pub(crate) fn parse_pdpr_file(path: &Path) -> Result<PdprDetails, String> {
    let project_path = canonical_file(path)?;
    let root = project_path
        .parent()
        .ok_or_else(|| "无效的项目路径。".to_string())?
        .to_path_buf();
    let text = fs::read_to_string(&project_path)
        .map_err(|err| format!("无法读取 .pdpr 项目文件：{err}"))?;
    let mut manifest: PdprManifest = serde_json::from_str(&text)
        .map_err(|err| format!(".pdpr 文件格式有误：{err}"))?;
    if manifest.name.trim().is_empty() {
        manifest.name = project_path
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| "project".to_string());
    }
    if manifest.sources.is_empty() {
        return Err(".pdpr 项目必须在 sources 中至少列出一个源文件。".to_string());
    }
    manifest.sources = manifest
        .sources
        .iter()
        .map(|value| normalized_slashes(value))
        .filter(|value| !value.is_empty())
        .collect();
    manifest.include_dirs = manifest
        .include_dirs
        .iter()
        .map(|value| normalized_slashes(value))
        .filter(|value| !value.is_empty())
        .collect();
    Ok(PdprDetails {
        manifest,
        root,
        project_path,
    })
}

fn summary_from_pdpr(details: PdprDetails) -> ProjectSummary {
    let manifest = &details.manifest;
    let file_stem = details
        .project_path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| manifest.name.clone());
    let standard = manifest
        .standard
        .as_deref()
        .and_then(normalize_standard)
        .unwrap_or_else(|| "c++20".to_string());
    let optimization = normalize_optimization(manifest.optimization.as_deref().unwrap_or("debug"));
    let output = manifest
        .output
        .clone()
        .unwrap_or_else(|| format!("build/{file_stem}.exe"));
    let executable_name = Path::new(&output)
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| file_stem.clone());
    let first = &manifest.sources[0];
    let entry = if Path::new(first).is_absolute() {
        PathBuf::from(first)
    } else {
        details.root.join(first)
    };
    ProjectSummary {
        kind: "pdpr".to_string(),
        name: manifest.name.clone(),
        path: path_string(&details.project_path),
        root: path_string(&details.root),
        standard,
        optimization,
        sources: manifest.sources.clone(),
        include_dirs: manifest.include_dirs.clone(),
        executable_name,
        entry_file: path_string(&entry),
    }
}

fn first_existing_source(root: &Path, sources: &[String], fallback: &Path) -> PathBuf {
    for source in sources {
        let candidate = if Path::new(source).is_absolute() {
            PathBuf::from(source)
        } else {
            root.join(source)
        };
        if candidate.exists() {
            return candidate;
        }
    }
    fallback.to_path_buf()
}

fn summary_from_cmake(project_path: &Path) -> Result<ProjectSummary, String> {
    let root = project_path
        .parent()
        .ok_or_else(|| "无效的 CMake 项目路径。".to_string())?
        .to_path_buf();
    let text = fs::read_to_string(project_path)
        .map_err(|err| format!("无法读取 CMakeLists.txt：{err}"))?;
    let folder_name = root
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "cmake-project".to_string());

    let project_re = Regex::new(r#"(?im)^\s*project\s*\(\s*([^\s\)]+)"#).unwrap();
    let name = project_re
        .captures(&text)
        .and_then(|caps| caps.get(1))
        .map(|m| m.as_str().trim_matches('"').trim_matches('\'').to_string())
        .filter(|value| !value.is_empty() && !value.contains('$'))
        .unwrap_or(folder_name.clone());

    let target_re = Regex::new(r#"(?is)add_executable\s*\(\s*([^\s\)]+)\s+(.*?)\)"#).unwrap();
    let mut target_name = None;
    let mut sources: Vec<String> = Vec::new();
    if let Some(caps) = target_re.captures(&text) {
        let target = caps.get(1).map(|m| m.as_str().to_string());
        if let Some(target) = target.filter(|value| !value.contains('$')) {
            target_name = Some(target);
        }
        if let Some(body) = caps.get(2) {
            let src_re = Regex::new(
                r#"(?i)([A-Za-z0-9_./\\-]+\.(?:cpp|cc|cxx|c\+\+|c))"#,
            )
            .unwrap();
            for m in src_re.find_iter(body.as_str()) {
                let value = normalized_slashes(m.as_str());
                if !value.is_empty() && !sources.contains(&value) {
                    sources.push(value);
                }
            }
        }
    }

    let standard = Regex::new(r#"(?i)CMAKE_CXX_STANDARD\s+(\d+)"#)
        .unwrap()
        .captures(&text)
        .and_then(|caps| caps.get(1))
        .and_then(|m| normalize_standard(&format!("c++{}", m.as_str())))
        .or_else(|| {
            Regex::new(r#"(?i)cxx_std_(\d+)"#)
                .unwrap()
                .captures(&text)
                .and_then(|caps| caps.get(1))
                .and_then(|m| normalize_standard(&format!("c++{}", m.as_str())))
        })
        .unwrap_or_else(|| "c++20".to_string());

    let optimization = Regex::new(r#"(?i)CMAKE_BUILD_TYPE\s+"?([A-Za-z]+)"?#)
        .unwrap()
        .captures(&text)
        .and_then(|caps| caps.get(1))
        .map(|m| normalize_optimization(m.as_str()))
        .unwrap_or_else(|| "debug".to_string());

    let mut include_dirs = Vec::new();
    if let Ok(include_re) = Regex::new(
        r#"(?is)target_include_directories\s*\([^\)]*?(?:PRIVATE|PUBLIC|INTERFACE)\s+([^\)]*)\)"#,
    ) {
        for caps in include_re.captures_iter(&text) {
            if let Some(body) = caps.get(1) {
                for token in body.as_str().split_whitespace() {
                    let value = token
                        .trim_matches('"')
                        .trim_matches('\'')
                        .trim_end_matches(')');
                    if value.is_empty()
                        || value.contains('$')
                        || value.starts_with('-')
                        || matches!(
                            value.to_ascii_uppercase().as_str(),
                            "PRIVATE" | "PUBLIC" | "INTERFACE"
                        )
                    {
                        continue;
                    }
                    let value = normalized_slashes(value);
                    if !include_dirs.contains(&value) {
                        include_dirs.push(value);
                    }
                }
            }
        }
    }

    let executable_name = target_name
        .clone()
        .unwrap_or_else(|| name.clone());
    let entry = first_existing_source(&root, &sources, project_path);

    Ok(ProjectSummary {
        kind: "cmake".to_string(),
        name,
        path: path_string(project_path),
        root: path_string(&root),
        standard,
        optimization,
        sources,
        include_dirs,
        executable_name,
        entry_file: path_string(&entry),
    })
}

pub fn open_project(path: String) -> Result<ProjectSummary, String> {
    let input = PathBuf::from(&path);
    let canonical = dunce::canonicalize(&input)
        .map_err(|err| format!("无法打开项目 {}：{err}", input.display()))?;

    if canonical.is_dir() {
        let cmake = canonical.join("CMakeLists.txt");
        if cmake.is_file() {
            return summary_from_cmake(&cmake);
        }
        let mut candidates = Vec::new();
        if let Ok(entries) = fs::read_dir(&canonical) {
            for entry in entries.filter_map(Result::ok) {
                let p = entry.path();
                if p.is_file()
                    && p.extension()
                        .map(|ext| {
                            let ext = ext.to_string_lossy().to_ascii_lowercase();
                            ext == "dev" || ext == "pdpr"
                        })
                        .unwrap_or(false)
                {
                    candidates.push(p);
                }
            }
        }
        candidates.sort();
        if candidates.len() == 1 {
            return open_project(path_string(&candidates[0]));
        }
        if candidates.len() > 1 {
            return Err("该文件夹中有多个 .dev / .pdpr 项目文件，请直接打开其中一个项目文件。".to_string());
        }
        return Err("该文件夹不是可识别的项目：缺少 CMakeLists.txt、.dev 或 .pdpr 文件。".to_string());
    }

    let file_name = canonical
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_default();
    let extension = canonical
        .extension()
        .map(|s| s.to_string_lossy().to_ascii_lowercase())
        .unwrap_or_default();
    match extension.as_str() {
        "dev" => Ok(summary_from_dev(parse_dev_file(&canonical)?)),
        "pdpr" => Ok(summary_from_pdpr(parse_pdpr_file(&canonical)?)),
        _ if file_name.eq_ignore_ascii_case("CMakeLists.txt") => summary_from_cmake(&canonical),
        _ => Err("无法识别的项目文件。请选择 .dev、.pdpr 或 CMakeLists.txt。".to_string()),
    }
}

fn validate_project_name(raw: &str) -> Result<String, String> {
    let name = raw.trim();
    if name.is_empty() {
        return Err("请输入项目名称。".to_string());
    }
    if name.chars().count() > 48 {
        return Err("项目名称不能超过 48 个字符。".to_string());
    }
    let mut chars = name.chars();
    let first = chars.next().unwrap_or_default();
    if !first.is_ascii_alphabetic() {
        return Err("项目名称需以英文字母开头，以便生成可靠的 C++ 目标名。".to_string());
    }
    if !chars.all(|ch| ch.is_ascii_alphanumeric() || ch == '_' || ch == '-') {
        return Err("项目名称只能包含英文字母、数字、下划线和连字符。".to_string());
    }
    Ok(name.to_string())
}

fn sample_source(project_name: &str, template: &str) -> String {
    if template == "blank" {
        "int main() {\n    return 0;\n}\n".to_string()
    } else {
        format!(
            "#include <iostream>\n#include <string_view>\n\nint main() {{\n    constexpr std::string_view message = \"Hello from {project_name}!\";\n    std::cout << message << '\\n';\n    return 0;\n}}\n"
        )
    }
}

fn dev_file_content(name: &str, standard: &str, optimization: &str) -> String {
    let opt_flag = if optimization == "release" { "-O2" } else { "-O0" };
    format!(
        "[Project]\r\n\
FileName={name}.dev\r\n\
Name={name}\r\n\
Type=0\r\n\
Ver=2\r\n\
ObjFiles=\r\n\
Includes=\r\n\
Libs=\r\n\
PrivateResource=\r\n\
ResourceIncludes=\r\n\
MakeIncludes=\r\n\
Compiler=\r\n\
CppCompiler=-std={standard} {opt_flag} -Wall -Wextra\r\n\
Linker=\r\n\
IsCpp=1\r\n\
Icon=\r\n\
ExeOutput=\r\n\
ObjectOutput=\r\n\
LogOutput=\r\n\
LogOutputEnabled=0\r\n\
OverrideOutput=0\r\n\
OverrideOutputName=\r\n\
HostApplication=\r\n\
UseCustomMakefile=0\r\n\
CustomMakefile=\r\n\
IncludeVersionInfo=0\r\n\
SupportXPThemes=0\r\n\
CompilerSet=ProDeveloper GCC 16.2.0 64-bit\r\n\
CompilerSet_1=ProDeveloper GCC 16.2.0 64-bit\r\n\
UnitCount=1\r\n\
Unit1=main.cpp\r\n\
\r\n\
[Unit1]\r\n\
FileName=main.cpp\r\n\
CompileCpp=1\r\n\
Folder=\r\n\
Compile=1\r\n\
Link=1\r\n\
Priority=1000\r\n\
OverrideBuildCmd=0\r\n\
BuildCmd=\r\n"
    )
}

fn readme_content(kind: &str, name: &str, standard: &str, optimization: &str) -> String {
    let profile = if optimization == "release" { "Release" } else { "Debug" };
    match kind {
        "dev" => format!(
            "# {name}\n\n由 ProDeveloper 生成的 Dev-C++ 风格 C++ 项目。\n\n- 项目文件：`{name}.dev`\n- 入口源码：`main.cpp`\n- 语言标准：{standard}\n- 默认配置：{profile}\n\n在 ProDeveloper 中打开 `{name}.dev`，按 `F11` 构建并运行。项目输出位于 `build/{name}.exe`。\n\n`.dev` 文件采用 Dev-C++ 5.x 的工程结构（`[Project]` 与 `[Unit1]`），包含标准工程字段，可在兼容该格式的 Dev-C++ 中继续编辑。\n"
        ),
        "pdpr" => format!(
            "# {name}\n\n由 ProDeveloper 生成的 C++ 项目。\n\n- 项目文件：`{name}.pdpr`\n- 入口源码：`src/main.cpp`\n- 头文件目录：`include/`\n- 语言标准：{standard}\n- 默认配置：{profile}\n\n`.pdpr` 是 ProDeveloper 的原生项目清单（JSON）。在编辑器中修改它，可以调整源文件、包含目录、宏定义、编译选项、链接库与输出路径。\n\n在 ProDeveloper 中打开 `{name}.pdpr`，按 `F11` 构建并运行。项目输出位于 `build/{name}.exe`。\n"
        ),
        _ => format!(
            "# {name}\n\n由 ProDeveloper 生成的 CMake C++ 项目。\n\n- 构建脚本：`CMakeLists.txt`\n- 入口源码：`src/main.cpp`\n- 头文件目录：`include/`\n- 语言标准：{standard}\n- 默认配置：{profile}\n\n在 ProDeveloper 中打开该文件夹，按 `F11` 使用内置 CMake 4.5.2、Ninja 与 GCC 16.2.0 构建并运行。\n\n也可以在当前环境中手动执行：\n\n```powershell\ncmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE={profile}\ncmake --build build\n.\\build\\{name}.exe\n```\n"
        ),
    }
}

fn cmake_content(name: &str, standard: &str, optimization: &str) -> String {
    let std_number = standard.trim_start_matches("c++");
    let profile = if optimization == "release" { "Release" } else { "Debug" };
    format!(
        "cmake_minimum_required(VERSION 3.24)\n\nproject({name} VERSION 0.1.0 LANGUAGES CXX)\n\nset(CMAKE_CXX_STANDARD {std_number})\nset(CMAKE_CXX_STANDARD_REQUIRED ON)\nset(CMAKE_CXX_EXTENSIONS OFF)\n\nif(NOT CMAKE_BUILD_TYPE)\n  set(CMAKE_BUILD_TYPE {profile})\nendif()\n\nadd_executable({name} src/main.cpp)\n\ntarget_include_directories({name} PRIVATE include)\n"
    )
}

pub fn create_project(request: NewProjectRequest) -> Result<ProjectSummary, String> {
    let kind = request.kind.trim().to_ascii_lowercase();
    if !matches!(kind.as_str(), "dev" | "pdpr" | "cmake") {
        return Err("未知的项目类型。".to_string());
    }
    let name = validate_project_name(&request.name)?;
    let standard = match request.standard.as_deref() {
        Some(raw) => normalize_standard(raw)
            .ok_or_else(|| "不支持的 C++ 标准。请选择 C++17、C++20、C++23 或 C++26。".to_string())?,
        None => "c++20".to_string(),
    };
    let optimization = normalize_optimization(request.optimization.as_deref().unwrap_or("debug"));
    let template = request.template.as_deref().unwrap_or("console");
    let template = if template == "blank" { "blank" } else { "console" };

    let parent = canonical_dir(Path::new(&request.parent_dir))?;
    let target_dir = parent.join(&name);
    if target_dir.exists() {
        return Err(format!(
            "目标位置已存在同名文件夹：{}。请换一个名称或保存位置。",
            target_dir.display()
        ));
    }

    let result = (|| -> Result<ProjectSummary, String> {
        fs::create_dir(&target_dir).map_err(|err| format!("无法创建项目文件夹：{err}"))?;
        fs::write(
            target_dir.join(".gitignore"),
            "build/\n*.exe\n*.o\n*.obj\n*.a\n",
        )
        .map_err(|err| format!("无法写入 .gitignore：{err}"))?;
        fs::write(
            target_dir.join("README.md"),
            readme_content(&kind, &name, &standard, &optimization),
        )
        .map_err(|err| format!("无法写入 README.md：{err}"))?;

        match kind.as_str() {
            "dev" => {
                fs::write(
                    target_dir.join("main.cpp"),
                    sample_source(&name, template),
                )
                .map_err(|err| format!("无法写入 main.cpp：{err}"))?;
                fs::write(
                    target_dir.join(format!("{name}.dev")),
                    dev_file_content(&name, &standard, &optimization),
                )
                .map_err(|err| format!("无法写入 .dev 项目文件：{err}"))?;
                open_project(path_string(&target_dir.join(format!("{name}.dev"))))
            }
            "pdpr" => {
                fs::create_dir_all(target_dir.join("src"))
                    .map_err(|err| format!("无法创建 src 文件夹：{err}"))?;
                fs::create_dir_all(target_dir.join("include"))
                    .map_err(|err| format!("无法创建 include 文件夹：{err}"))?;
                fs::write(
                    target_dir.join("src").join("main.cpp"),
                    sample_source(&name, template),
                )
                .map_err(|err| format!("无法写入 src/main.cpp：{err}"))?;
                let manifest = PdprManifest {
                    format: Some("ProDeveloper Project".to_string()),
                    version: Some(1),
                    name: name.clone(),
                    kind: Some("console".to_string()),
                    standard: Some(standard.clone()),
                    optimization: Some(optimization.clone()),
                    sources: vec!["src/main.cpp".to_string()],
                    include_dirs: vec!["include".to_string()],
                    defines: Vec::new(),
                    libraries: Vec::new(),
                    compiler_flags: vec!["-Wall".to_string(), "-Wextra".to_string()],
                    output: Some(format!("build/{name}.exe")),
                };
                let json = serde_json::to_string_pretty(&manifest)
                    .map_err(|err| format!("无法生成项目清单：{err}"))?;
                fs::write(target_dir.join(format!("{name}.pdpr")), format!("{json}\n"))
                    .map_err(|err| format!("无法写入 .pdpr 项目文件：{err}"))?;
                open_project(path_string(&target_dir.join(format!("{name}.pdpr"))))
            }
            _ => {
                fs::create_dir_all(target_dir.join("src"))
                    .map_err(|err| format!("无法创建 src 文件夹：{err}"))?;
                fs::create_dir_all(target_dir.join("include"))
                    .map_err(|err| format!("无法创建 include 文件夹：{err}"))?;
                fs::write(
                    target_dir.join("src").join("main.cpp"),
                    sample_source(&name, template),
                )
                .map_err(|err| format!("无法写入 src/main.cpp：{err}"))?;
                fs::write(
                    target_dir.join("CMakeLists.txt"),
                    cmake_content(&name, &standard, &optimization),
                )
                .map_err(|err| format!("无法写入 CMakeLists.txt：{err}"))?;
                open_project(path_string(&target_dir))
            }
        }
    })();

    if result.is_err() {
        let _ = fs::remove_dir_all(&target_dir);
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!(
            "prodeveloper-project-{label}-{}-{nanos}",
            std::process::id()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn standards_are_canonicalized() {
        assert_eq!(normalize_standard("gnu++17").as_deref(), Some("c++17"));
        assert_eq!(normalize_standard("-std=c++2b").as_deref(), Some("c++23"));
        assert_eq!(normalize_standard("c++20").as_deref(), Some("c++20"));
        assert_eq!(normalize_standard("c++99"), None);
    }

    #[test]
    fn creates_and_reopens_all_three_project_formats() {
        let parent = temp_dir("all");
        for (kind, name) in [("dev", "DevSample"), ("pdpr", "PdprSample"), ("cmake", "CmakeSample")] {
            let summary = create_project(NewProjectRequest {
                kind: kind.into(),
                name: name.into(),
                parent_dir: parent.to_string_lossy().to_string(),
                standard: Some("c++20".into()),
                optimization: Some("debug".into()),
                template: Some("console".into()),
            })
            .unwrap();
            assert_eq!(summary.kind, kind);
            assert_eq!(summary.name, name);
            assert!(Path::new(&summary.entry_file).is_file(), "entry file missing for {kind}");
            assert_eq!(summary.standard, "c++20");
            assert!(summary.sources.iter().any(|s| s.ends_with("main.cpp")));

            let reopened = open_project(summary.path.clone()).unwrap();
            assert_eq!(reopened.kind, kind);
            assert_eq!(reopened.name, name);
            assert_eq!(reopened.root, summary.root);
            assert_eq!(reopened.executable_name, name);
        }
        let _ = fs::remove_dir_all(parent);
    }

    #[test]
    fn rejects_bad_project_names_and_existing_targets() {
        let parent = temp_dir("names");
        let bad = create_project(NewProjectRequest {
            kind: "pdpr".into(),
            name: "my project".into(),
            parent_dir: parent.to_string_lossy().to_string(),
            standard: None,
            optimization: None,
            template: None,
        });
        assert!(bad.is_err());

        let ok = create_project(NewProjectRequest {
            kind: "pdpr".into(),
            name: "GoodName".into(),
            parent_dir: parent.to_string_lossy().to_string(),
            standard: None,
            optimization: None,
            template: None,
        });
        assert!(ok.is_ok());
        let duplicate = create_project(NewProjectRequest {
            kind: "pdpr".into(),
            name: "GoodName".into(),
            parent_dir: parent.to_string_lossy().to_string(),
            standard: None,
            optimization: None,
            template: None,
        });
        assert!(duplicate.is_err());
        let _ = fs::remove_dir_all(parent);
    }

    #[test]
    fn parses_dev_cpp_units_from_both_layouts() {
        let dir = temp_dir("devparse");
        let dev = dir.join("Legacy.dev");
        fs::write(dir.join("main.cpp"), "int main(){return 0;}\n").unwrap();
        fs::write(dir.join("util.cpp"), "int util(){return 1;}\n").unwrap();
        fs::write(
            &dev,
            "[Project]\nName=Legacy\nUnitCount=2\nUnit1=main.cpp\nUnit2=util.cpp\nCppCompiler=-std=c++17 -O2\n\n[Unit1]\nFileName=main.cpp\n\n[Unit2]\nFileName=util.cpp\n",
        )
        .unwrap();
        let details = parse_dev_file(&dev).unwrap();
        assert_eq!(details.sources, vec!["main.cpp", "util.cpp"]);
        assert_eq!(details.standard, "c++17");
        assert_eq!(details.optimization, "release");
        assert_eq!(details.name, "Legacy");
        let _ = fs::remove_dir_all(dir);
    }
}
