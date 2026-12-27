use serde::Serialize;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::Command;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Clone)]
pub struct Toolchain {
    pub root: PathBuf,
    pub gcc_bin: PathBuf,
    pub cmake_bin: PathBuf,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolchainInfo {
    pub gcc_version: String,
    pub gpp_version: String,
    pub cmake_version: String,
    pub ninja_version: String,
    pub gcc_path: String,
    pub gpp_path: String,
    pub cmake_path: String,
    pub ninja_path: String,
    pub root: String,
}

fn exe_name(stem: &str) -> String {
    if cfg!(windows) {
        format!("{stem}.exe")
    } else {
        stem.to_string()
    }
}

impl Toolchain {
    /// Locate the toolchain shipped with the application. The lookup order is:
    /// 1. an explicit `PRODEVELOPER_TOOLCHAIN_DIR` override (used by tests and development),
    /// 2. Tauri's resource directory (`<install>/toolchain` or `<install>/resources/toolchain`),
    /// 3. the directory next to the running executable,
    /// 4. the source-tree resources folder (useful for `cargo run` / tests).
    pub fn discover(resource_dir: Option<&Path>) -> Result<Self, String> {
        let mut candidates: Vec<PathBuf> = Vec::new();

        if let Ok(value) = std::env::var("PRODEVELOPER_TOOLCHAIN_DIR") {
            if !value.trim().is_empty() {
                candidates.push(PathBuf::from(value));
            }
        }

        if let Some(dir) = resource_dir {
            candidates.push(dir.join("toolchain"));
            candidates.push(dir.join("resources").join("toolchain"));
        }

        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                candidates.push(dir.join("toolchain"));
                candidates.push(dir.join("resources").join("toolchain"));
                // Running from `src-tauri/target/{debug,release}` without a bundle.
                if let Some(workspace) = dir.parent().and_then(|p| p.parent()) {
                    candidates.push(workspace.join("resources").join("toolchain"));
                }
            }
        }

        candidates.push(
            PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .join("resources")
                .join("toolchain"),
        );

        let mut checked = Vec::new();
        for candidate in candidates {
            if checked.iter().any(|p: &PathBuf| p == &candidate) {
                continue;
            }
            checked.push(candidate.clone());
            let gcc_bin = candidate.join("gcc").join("bin");
            let cmake_bin = candidate.join("cmake").join("bin");
            if gcc_bin.join(exe_name("g++")).is_file()
                && gcc_bin.join(exe_name("gcc")).is_file()
                && cmake_bin.join(exe_name("cmake")).is_file()
            {
                let root = dunce::canonicalize(&candidate).unwrap_or(candidate);
                return Ok(Self {
                    gcc_bin: root.join("gcc").join("bin"),
                    cmake_bin: root.join("cmake").join("bin"),
                    root,
                });
            }
        }

        Err(format!(
            "未找到内置工具链。已检查：\n{}\n请重新安装 ProDeveloper，或确认 resources/toolchain 完整。",
            checked
                .iter()
                .map(|p| format!("  · {}", p.display()))
                .collect::<Vec<_>>()
                .join("\n")
        ))
    }

    pub fn gcc(&self) -> PathBuf {
        self.gcc_bin.join(exe_name("gcc"))
    }

    pub fn gpp(&self) -> PathBuf {
        self.gcc_bin.join(exe_name("g++"))
    }

    pub fn cmake(&self) -> PathBuf {
        self.cmake_bin.join(exe_name("cmake"))
    }

    pub fn ninja(&self) -> PathBuf {
        self.gcc_bin.join(exe_name("ninja"))
    }

    /// PATH with the bundled CMake and GCC directories first. This makes CMake
    /// pick up our compiler and ninja, and lets built programs load the bundled
    /// libstdc++ / libgcc / winpthread runtime DLLs.
    pub fn path_env(&self) -> OsString {
        let mut entries = vec![self.cmake_bin.clone(), self.gcc_bin.clone()];
        if let Some(existing) = std::env::var_os("PATH") {
            entries.extend(std::env::split_paths(&existing));
        }
        std::env::join_paths(entries).unwrap_or_else(|_| {
            let mut fallback = self.cmake_bin.clone().into_os_string();
            fallback.push(";");
            fallback.push(self.gcc_bin.clone().into_os_string());
            fallback
        })
    }

    pub fn info(&self) -> ToolchainInfo {
        let gcc_line = version_line(&self.gcc(), &["--version"]);
        let gpp_line = version_line(&self.gpp(), &["--version"]);
        let cmake_line = version_line(&self.cmake(), &["--version"]);
        let ninja_line = version_line(&self.ninja(), &["--version"]);

        ToolchainInfo {
            gcc_version: extract_version(&gcc_line).unwrap_or_else(|| gcc_line.clone()),
            gpp_version: extract_version(&gpp_line).unwrap_or_else(|| gpp_line.clone()),
            cmake_version: extract_version(&cmake_line).unwrap_or_else(|| cmake_line.clone()),
            ninja_version: extract_version(&ninja_line).unwrap_or_else(|| ninja_line.clone()),
            gcc_path: self.gcc().to_string_lossy().to_string(),
            gpp_path: self.gpp().to_string_lossy().to_string(),
            cmake_path: self.cmake().to_string_lossy().to_string(),
            ninja_path: self.ninja().to_string_lossy().to_string(),
            root: self.root.to_string_lossy().to_string(),
        }
    }
}

pub fn command(program: &Path) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

fn version_line(exe: &Path, args: &[&str]) -> String {
    match command(exe).args(args).output() {
        Ok(out) => {
            let text = if out.stdout.is_empty() {
                String::from_utf8_lossy(&out.stderr).to_string()
            } else {
                String::from_utf8_lossy(&out.stdout).to_string()
            };
            text.lines()
                .map(str::trim)
                .find(|line| !line.is_empty())
                .unwrap_or("未知版本")
                .to_string()
        }
        Err(err) => format!("无法读取版本：{err}"),
    }
}

fn extract_version(line: &str) -> Option<String> {
    let re = regex::Regex::new(r"(\d+)\.(\d+)(?:\.(\d+))?").ok()?;
    let caps = re.captures(line)?;
    let mut value = format!("{}.{}", &caps[1], &caps[2]);
    if let Some(patch) = caps.get(3) {
        value.push('.');
        value.push_str(patch.as_str());
    }
    Some(value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_numbers_are_extracted_from_tool_banners() {
        assert_eq!(
            extract_version("g++.exe (MinGW-W64 x86_64-ucrt-posix-seh, built by Brecht Sanders, r1) 16.2.0"),
            Some("16.2.0".to_string())
        );
        assert_eq!(
            extract_version("cmake version 4.5.2"),
            Some("4.5.2".to_string())
        );
        assert_eq!(extract_version("1.13.2"), Some("1.13.2".to_string()));
    }
}
