use serde::Serialize;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

const MAX_TREE_NODES: usize = 4000;
const MAX_TREE_DEPTH: usize = 10;
const MAX_TEXT_FILE: u64 = 2_500_000;
const MAX_SEARCH_FILE: u64 = 1_200_000;
const MAX_SEARCH_RESULTS: usize = 300;

const IGNORED_DIRS: &[&str] = &[
    ".git",
    ".svn",
    ".hg",
    "node_modules",
    "build",
    "dist",
    "target",
    ".prodeveloper",
    ".vs",
    ".idea",
    "__pycache__",
    "CMakeFiles",
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileNode {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub extension: Option<String>,
    pub children: Option<Vec<FileNode>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderView {
    pub root: String,
    pub name: String,
    pub tree: Vec<FileNode>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchMatch {
    pub path: String,
    pub relative_path: String,
    pub line: u32,
    pub column: u32,
    pub preview: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResponse {
    pub results: Vec<SearchMatch>,
    pub truncated: bool,
}

fn normalize_existing(path: &Path) -> Result<PathBuf, String> {
    dunce::canonicalize(path).map_err(|err| format!("无法访问 {}：{err}", path.display()))
}

fn file_name_string(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().to_string())
        .unwrap_or_else(|| path.to_string_lossy().to_string())
}

fn extension_of(path: &Path) -> Option<String> {
    path.extension()
        .map(|ext| ext.to_string_lossy().to_lowercase())
        .filter(|ext| !ext.is_empty())
}

fn is_ignored_dir(name: &str) -> bool {
    IGNORED_DIRS.iter().any(|ignored| ignored.eq_ignore_ascii_case(name))
        || name.starts_with('.')
}

pub fn open_folder(path: String) -> Result<FolderView, String> {
    let root = normalize_existing(Path::new(&path))?;
    if !root.is_dir() {
        return Err("所选路径不是文件夹。".to_string());
    }
    let tree = scan_directory(root.to_string_lossy().to_string())?;
    Ok(FolderView {
        name: file_name_string(&root),
        root: root.to_string_lossy().to_string(),
        tree,
    })
}

pub fn scan_directory(root: String) -> Result<Vec<FileNode>, String> {
    let root_path = normalize_existing(Path::new(&root))?;
    if !root_path.is_dir() {
        return Err("目标不是文件夹。".to_string());
    }
    let mut budget = MAX_TREE_NODES;
    walk_dir(&root_path, 0, &mut budget)
}

fn walk_dir(dir: &Path, depth: usize, budget: &mut usize) -> Result<Vec<FileNode>, String> {
    if depth > MAX_TREE_DEPTH || *budget == 0 {
        return Ok(Vec::new());
    }

    let mut entries: Vec<_> = fs::read_dir(dir)
        .map_err(|err| format!("无法读取目录 {}：{err}", dir.display()))?
        .filter_map(Result::ok)
        .collect();

    entries.sort_by(|a, b| {
        let a_dir = a.file_type().map(|t| t.is_dir()).unwrap_or(false);
        let b_dir = b.file_type().map(|t| t.is_dir()).unwrap_or(false);
        b_dir
            .cmp(&a_dir)
            .then_with(|| {
                a.file_name()
                    .to_string_lossy()
                    .to_lowercase()
                    .cmp(&b.file_name().to_string_lossy().to_lowercase())
            })
    });

    let mut nodes = Vec::new();
    for entry in entries {
        if *budget == 0 {
            break;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        if name == "Thumbs.db" || name == ".DS_Store" {
            continue;
        }
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if file_type.is_symlink() {
            continue;
        }

        let path = entry.path();
        if file_type.is_dir() {
            if is_ignored_dir(&name) {
                continue;
            }
            *budget = budget.saturating_sub(1);
            let children = if depth < MAX_TREE_DEPTH {
                walk_dir(&path, depth + 1, budget)?
            } else {
                Vec::new()
            };
            nodes.push(FileNode {
                name,
                path: path.to_string_lossy().to_string(),
                is_dir: true,
                extension: None,
                children: Some(children),
            });
        } else if file_type.is_file() {
            *budget = budget.saturating_sub(1);
            nodes.push(FileNode {
                name,
                path: path.to_string_lossy().to_string(),
                is_dir: false,
                extension: extension_of(&path),
                children: None,
            });
        }
    }
    Ok(nodes)
}

pub fn read_text_file(path: String) -> Result<String, String> {
    let file = normalize_existing(Path::new(&path))?;
    if !file.is_file() {
        return Err("目标不是文件。".to_string());
    }
    let meta = fs::metadata(&file).map_err(|err| format!("无法读取文件信息：{err}"))?;
    if meta.len() > MAX_TEXT_FILE {
        return Err(format!(
            "文件超过 {:.1} MB，无法在编辑器中打开。",
            MAX_TEXT_FILE as f64 / 1_000_000.0
        ));
    }
    let bytes = fs::read(&file).map_err(|err| format!("无法读取文件：{err}"))?;
    let probe_len = bytes.len().min(8192);
    if bytes[..probe_len].contains(&0) {
        return Err("这是二进制文件，无法在文本编辑器中打开。".to_string());
    }
    let text = String::from_utf8(bytes).map_err(|_| "文件不是有效的 UTF-8 文本。".to_string())?;
    Ok(text.strip_prefix('\u{feff}').unwrap_or(&text).to_string())
}

pub fn write_text_file(path: String, content: String) -> Result<(), String> {
    let target = PathBuf::from(&path);
    let parent = target
        .parent()
        .ok_or_else(|| "无效的文件路径。".to_string())?;
    fs::create_dir_all(parent).map_err(|err| format!("无法创建文件夹：{err}"))?;
    let mut file = OpenOptions::new()
        .create(true)
        .write(true)
        .truncate(true)
        .open(&target)
        .map_err(|err| format!("无法写入 {}：{err}", target.display()))?;
    file.write_all(content.as_bytes())
        .map_err(|err| format!("写入失败：{err}"))?;
    Ok(())
}

fn validate_entry_name(raw: &str) -> Result<String, String> {
    let name = raw.trim();
    if name.is_empty() {
        return Err("名称不能为空。".to_string());
    }
    if name == "." || name == ".." {
        return Err("名称无效。".to_string());
    }
    if name.chars().count() > 180 {
        return Err("名称过长。".to_string());
    }
    if name.ends_with('.') || name.ends_with(' ') {
        return Err("名称不能以空格或句点结尾。".to_string());
    }
    if name
        .chars()
        .any(|ch| ch.is_control() || matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*'))
    {
        return Err("名称中不能包含 < > : \" / \\ | ? * 或控制字符。".to_string());
    }

    let stem = name.split('.').next().unwrap_or(name).to_ascii_uppercase();
    let reserved = matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || ((stem.starts_with("COM") || stem.starts_with("LPT"))
            && stem.len() == 4
            && stem.as_bytes()[3].is_ascii_digit()
            && stem.as_bytes()[3] != b'0');
    if reserved {
        return Err("该名称为 Windows 保留名称，请换一个名称。".to_string());
    }
    Ok(name.to_string())
}

fn existing_directory(path: &str) -> Result<PathBuf, String> {
    let dir = normalize_existing(Path::new(path))?;
    if !dir.is_dir() {
        return Err("目标不是文件夹。".to_string());
    }
    Ok(dir)
}

pub fn create_file(parent: String, name: String) -> Result<String, String> {
    let dir = existing_directory(&parent)?;
    let name = validate_entry_name(&name)?;
    let target = dir.join(&name);
    if target.exists() {
        return Err(format!("“{name}”已经存在。"));
    }
    let mut file = OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&target)
        .map_err(|err| format!("无法创建文件：{err}"))?;
    let _ = file.flush();
    Ok(target.to_string_lossy().to_string())
}

pub fn create_directory(parent: String, name: String) -> Result<String, String> {
    let dir = existing_directory(&parent)?;
    let name = validate_entry_name(&name)?;
    let target = dir.join(&name);
    if target.exists() {
        return Err(format!("“{name}”已经存在。"));
    }
    fs::create_dir(&target).map_err(|err| format!("无法创建文件夹：{err}"))?;
    Ok(target.to_string_lossy().to_string())
}

pub fn rename_path(path: String, new_name: String) -> Result<String, String> {
    let source = normalize_existing(Path::new(&path))?;
    let parent = source
        .parent()
        .ok_or_else(|| "无法重命名此路径。".to_string())?;
    let new_name = validate_entry_name(&new_name)?;
    let target = parent.join(&new_name);
    if target.exists() {
        return Err(format!("“{new_name}”已经存在。"));
    }
    fs::rename(&source, &target).map_err(|err| format!("重命名失败：{err}"))?;
    Ok(target.to_string_lossy().to_string())
}

pub fn delete_path(path: String) -> Result<(), String> {
    let target = normalize_existing(Path::new(&path))?;
    if target.parent().is_none() {
        return Err("无法删除磁盘根目录。".to_string());
    }
    let meta = fs::metadata(&target).map_err(|err| format!("无法读取路径信息：{err}"))?;
    if meta.is_dir() {
        fs::remove_dir_all(&target).map_err(|err| format!("删除文件夹失败：{err}"))
    } else {
        fs::remove_file(&target).map_err(|err| format!("删除文件失败：{err}"))
    }
}

pub fn reveal_in_explorer(path: String) -> Result<(), String> {
    let target = PathBuf::from(&path);
    if !target.exists() {
        return Err("路径已不存在。".to_string());
    }
    #[cfg(windows)]
    {
        let mut cmd = crate::toolchain::command(Path::new("explorer.exe"));
        if target.is_dir() {
            cmd.arg(&target);
        } else {
            cmd.arg(format!("/select,{}", target.to_string_lossy()));
        }
        cmd.spawn()
            .map(|_| ())
            .map_err(|err| format!("无法打开资源管理器：{err}"))
    }
    #[cfg(not(windows))]
    {
        let dir = if target.is_dir() {
            target
        } else {
            target.parent().unwrap_or(Path::new(".")).to_path_buf()
        };
        std::process::Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map(|_| ())
            .map_err(|err| format!("无法打开文件管理器：{err}"))
    }
}

pub fn search_in_files(
    root: String,
    query: String,
    case_sensitive: bool,
) -> Result<SearchResponse, String> {
    let root_path = normalize_existing(Path::new(&root))?;
    let needle = query.trim().to_string();
    if needle.is_empty() {
        return Ok(SearchResponse {
            results: Vec::new(),
            truncated: false,
        });
    }
    let needle_cmp = if case_sensitive {
        needle.clone()
    } else {
        needle.to_lowercase()
    };
    let mut results = Vec::new();
    let mut truncated = false;
    let mut files_seen = 0usize;
    search_dir(
        &root_path,
        &root_path,
        &needle_cmp,
        case_sensitive,
        &mut results,
        &mut truncated,
        &mut files_seen,
    )?;
    Ok(SearchResponse { results, truncated })
}

#[allow(clippy::too_many_arguments)]
fn search_dir(
    root: &Path,
    dir: &Path,
    needle: &str,
    case_sensitive: bool,
    results: &mut Vec<SearchMatch>,
    truncated: &mut bool,
    files_seen: &mut usize,
) -> Result<(), String> {
    if results.len() >= MAX_SEARCH_RESULTS {
        *truncated = true;
        return Ok(());
    }
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(_) => return Ok(()),
    };
    for entry in entries.filter_map(Result::ok) {
        if results.len() >= MAX_SEARCH_RESULTS || *files_seen >= 5000 {
            *truncated = true;
            return Ok(());
        }
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if file_type.is_symlink() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        let path = entry.path();
        if file_type.is_dir() {
            if !is_ignored_dir(&name) {
                search_dir(root, &path, needle, case_sensitive, results, truncated, files_seen)?;
            }
            continue;
        }
        if !file_type.is_file() {
            continue;
        }
        let Ok(meta) = entry.metadata() else {
            continue;
        };
        if meta.len() > MAX_SEARCH_FILE || meta.len() == 0 {
            continue;
        }
        *files_seen += 1;
        let Ok(bytes) = fs::read(&path) else {
            continue;
        };
        if bytes[..bytes.len().min(4096)].contains(&0) {
            continue;
        }
        let Ok(text) = String::from_utf8(bytes) else {
            continue;
        };
        let relative = path
            .strip_prefix(root)
            .unwrap_or(&path)
            .to_string_lossy()
            .to_string();
        for (index, line) in text.lines().enumerate() {
            let haystack = if case_sensitive {
                line.to_string()
            } else {
                line.to_lowercase()
            };
            let Some(byte_pos) = haystack.find(needle) else {
                continue;
            };
            let column = line
                .char_indices()
                .take_while(|(idx, _)| *idx < byte_pos.min(line.len()))
                .count() as u32
                + 1;
            let preview: String = line.trim().chars().take(220).collect();
            results.push(SearchMatch {
                path: path.to_string_lossy().to_string(),
                relative_path: relative.clone(),
                line: index as u32 + 1,
                column,
                preview,
            });
            if results.len() >= MAX_SEARCH_RESULTS {
                *truncated = true;
                return Ok(());
            }
        }
    }
    Ok(())
}

/// Kept for callers that need a stable sort key (not currently exposed to the UI).
#[allow(dead_code)]
pub fn modified_timestamp(path: &Path) -> Option<u128> {
    fs::metadata(path)
        .ok()?
        .modified()
        .ok()?
        .duration_since(UNIX_EPOCH)
        .ok()
        .map(|d| d.as_millis())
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
            "prodeveloper-workspace-{label}-{}-{nanos}",
            std::process::id()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn rejects_unsafe_entry_names() {
        assert!(validate_entry_name("").is_err());
        assert!(validate_entry_name("a/b").is_err());
        assert!(validate_entry_name("CON").is_err());
        assert!(validate_entry_name("trailing.").is_err());
        assert_eq!(validate_entry_name("  main.cpp  ").unwrap(), "main.cpp");
        assert_eq!(validate_entry_name("你好.cpp").unwrap(), "你好.cpp");
    }

    #[test]
    fn creates_reads_renames_and_deletes_entries() {
        let dir = temp_dir("entries");
        let file = create_file(dir.to_string_lossy().to_string(), "hello.cpp".into()).unwrap();
        write_text_file(file.clone(), "int main() { return 0; }\n".into()).unwrap();
        assert_eq!(
            read_text_file(file.clone()).unwrap(),
            "int main() { return 0; }\n"
        );
        let renamed = rename_path(file.clone(), "renamed.cpp".into()).unwrap();
        assert!(Path::new(&renamed).is_file());
        assert!(!Path::new(&file).exists());
        let folder = create_directory(dir.to_string_lossy().to_string(), "notes".into()).unwrap();
        delete_path(renamed).unwrap();
        delete_path(folder).unwrap();
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn scans_and_searches_while_skipping_build_output() {
        let dir = temp_dir("scan");
        fs::write(dir.join("main.cpp"), "int main() {\n  return 42;\n}\n").unwrap();
        fs::create_dir_all(dir.join("build")).unwrap();
        fs::write(dir.join("build").join("hidden.cpp"), "return 42;\n").unwrap();
        let tree = scan_directory(dir.to_string_lossy().to_string()).unwrap();
        assert_eq!(tree.len(), 1);
        assert_eq!(tree[0].name, "main.cpp");

        let found = search_in_files(
            dir.to_string_lossy().to_string(),
            "RETURN 42".into(),
            false,
        )
        .unwrap();
        assert_eq!(found.results.len(), 1);
        assert_eq!(found.results[0].line, 2);
        let _ = fs::remove_dir_all(dir);
    }
}
