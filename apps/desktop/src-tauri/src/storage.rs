use std::fs;
use std::path::{Component, Path, PathBuf};
use tauri::{AppHandle, Manager};

const TEMP_SUBDIR: &str = "temp";
const FALLBACK_DIR_NAME: &str = "filedit-temp";

/// Resolve the safe temporary directory strictly inside `app_data_dir()/temp`
/// with fallback to `std::env::temp_dir()/filedit-temp`.
/// NEVER writes to installation directory or `current_dir()` (Rule 2).
pub fn resolve_safe_temp_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = match app.path().app_data_dir() {
        Ok(dir) => dir.join(TEMP_SUBDIR),
        Err(_) => std::env::temp_dir().join(FALLBACK_DIR_NAME),
    };
    fs::create_dir_all(&base).map_err(|e| format!("Failed to create safe temp dir: {e}"))?;
    Ok(base)
}

/// Validate that a requested entry name is strictly a single safe filename
/// with no traversal components (`..`, `/`, `\`, `:`, NUL bytes, or empty).
pub fn validate_safe_filename(name: &str) -> Result<String, String> {
    if name.is_empty() || name.len() > 200 {
        return Err("Invalid filename length".to_string());
    }
    if name.contains('\0')
        || name.contains('/')
        || name.contains('\\')
        || name.contains(':')
        || name.contains("..")
    {
        return Err("Path traversal or forbidden character detected in filename".to_string());
    }

    if name.ends_with('.') || name.ends_with(' ') {
        return Err("Trailing dot or space is forbidden in Windows filenames".to_string());
    }

    let stem = name.split('.').next().unwrap_or(name).to_ascii_uppercase();
    let is_reserved_ntfs = matches!(
        stem.as_str(),
        "CON" | "PRN" | "AUX" | "NUL"
            | "COM1" | "COM2" | "COM3" | "COM4" | "COM5" | "COM6" | "COM7" | "COM8" | "COM9"
            | "LPT1" | "LPT2" | "LPT3" | "LPT4" | "LPT5" | "LPT6" | "LPT7" | "LPT8" | "LPT9"
    );
    if is_reserved_ntfs {
        return Err("Reserved Windows device filename is forbidden".to_string());
    }

    let path = Path::new(name);
    let mut components = path.components();
    match (components.next(), components.next()) {
        (Some(Component::Normal(_)), None) => Ok(name.to_string()),
        _ => Err("Filename must be a single normal path component".to_string()),
    }
}

pub fn safe_join(base_dir: &Path, filename: &str) -> Result<PathBuf, String> {
    let safe_name = validate_safe_filename(filename)?;
    let target = base_dir.join(safe_name);
    if !target.starts_with(base_dir) {
        return Err("Resolved path escaped safe temp directory".to_string());
    }
    Ok(target)
}

#[tauri::command]
pub fn get_safe_temp_dir(app: AppHandle) -> Result<String, String> {
    let dir = resolve_safe_temp_dir(&app)?;
    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn write_temp_file(app: AppHandle, filename: String, bytes: Vec<u8>) -> Result<String, String> {
    let dir = resolve_safe_temp_dir(&app)?;
    let target = safe_join(&dir, &filename)?;
    fs::write(&target, &bytes).map_err(|e| format!("Failed to write temp file: {e}"))?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub fn read_temp_file(app: AppHandle, filename: String) -> Result<Vec<u8>, String> {
    let dir = resolve_safe_temp_dir(&app)?;
    let target = safe_join(&dir, &filename)?;
    fs::read(&target).map_err(|e| format!("Failed to read temp file: {e}"))
}

#[tauri::command]
pub fn delete_temp_file(app: AppHandle, filename: String) -> Result<(), String> {
    let dir = resolve_safe_temp_dir(&app)?;
    let target = safe_join(&dir, &filename)?;
    if target.exists() {
        fs::remove_file(&target).map_err(|e| format!("Failed to delete temp file: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn cleanup_temp_dir(app: AppHandle) -> Result<usize, String> {
    let dir = resolve_safe_temp_dir(&app)?;
    let mut removed = 0usize;
    let entries = fs::read_dir(&dir).map_err(|e| format!("Failed to read temp dir: {e}"))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() && fs::remove_file(&path).is_ok() {
            removed += 1;
        }
    }
    Ok(removed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use uuid::Uuid;

    #[test]
    fn rejects_traversal_and_invalid_filenames() {
        let bad = [
            "",
            "..",
            "../secret.pdf",
            "..\\secret.pdf",
            "dir/file.pdf",
            "dir\\file.pdf",
            "C:\\Windows\\System32\\cmd.exe",
            "file\0.pdf",
            "/etc/passwd",
            "CON",
            "nul.pdf",
            "COM1.txt",
            "lpt9.bin",
            "trailing.",
            "trailing ",
        ];
        for name in bad {
            assert!(
                validate_safe_filename(name).is_err(),
                "Expected rejection for '{name}'"
            );
        }
    }

    #[test]
    fn allows_valid_single_filename_and_roundtrips_in_temp_dir() {
        let test_dir = std::env::temp_dir().join(format!("filedit-rust-test-{}", Uuid::new_v4()));
        fs::create_dir_all(&test_dir).expect("create temp test dir");

        let target = safe_join(&test_dir, "doc-123.pdf").expect("safe join");
        assert!(target.starts_with(&test_dir));

        let payload = b"%PDF-1.7 test payload";
        fs::write(&target, payload).expect("write payload");
        let read_back = fs::read(&target).expect("read payload");
        assert_eq!(read_back, payload);

        fs::remove_file(&target).expect("remove payload");
        fs::remove_dir_all(&test_dir).expect("cleanup temp dir");
    }
}
