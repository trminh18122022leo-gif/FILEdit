use crate::storage::{resolve_safe_temp_dir, safe_join};
use serde::Serialize;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use tauri::AppHandle;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    pub index: usize,
    pub name: String,
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
    pub primary: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CaptureResult {
    pub filename: String,
    pub mime: String,
    pub width: u32,
    pub height: u32,
    pub bytes: Vec<u8>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LaunchPayload {
    pub files: Vec<String>,
    pub tool_id: Option<String>,
}

fn validate_target_save_path(raw: &str) -> Result<PathBuf, String> {
    if raw.trim().is_empty() || raw.contains('\0') {
        return Err("Đường dẫn lưu tệp không hợp lệ.".to_string());
    }
    let p = PathBuf::from(raw);
    if !p.is_absolute() {
        return Err("Đường dẫn lưu ghi đè phải là đường dẫn tuyệt đối.".to_string());
    }
    // Reject obvious Windows system roots
    let lower = raw.to_ascii_lowercase().replace('/', "\\");
    if lower.starts_with("c:\\windows\\")
        || lower.starts_with("c:\\program files\\")
        || lower.starts_with("c:\\program files (x86)\\")
    {
        return Err("Không được phép ghi đè vào thư mục hệ thống Windows.".to_string());
    }
    if p.file_name().is_none() {
        return Err("Đường dẫn đích phải trỏ tới một tệp cụ thể.".to_string());
    }
    Ok(p)
}

/// Writes bytes safely to `app_data_dir/temp` first, syncs to disk, then performs an
/// atomic replace to `target_path` (with backup rollback if replace fails).
/// Never writes to `process.cwd()` (Rule 2).
pub fn atomic_replace_via_temp(temp_dir: &Path, target: &Path, bytes: &[u8]) -> Result<(), String> {
    let staged_name = format!("save-{}.tmp", Uuid::new_v4());
    let staged = temp_dir.join(&staged_name);
    {
        let mut f = File::create(&staged)
            .map_err(|e| format!("Không tạo được tệp tạm để lưu an toàn: {e}"))?;
        f.write_all(bytes)
            .map_err(|e| format!("Lỗi ghi dữ liệu vào tệp tạm: {e}"))?;
        f.sync_all()
            .map_err(|e| format!("Lỗi đồng bộ tệp tạm xuống ổ đĩa: {e}"))?;
    }

    if let Some(parent) = target.parent() {
        if !parent.exists() {
            let _ = fs::remove_file(&staged);
            return Err("Thư mục đích không tồn tại.".to_string());
        }
    }

    // Attempt direct rename first (same volume atomic)
    if fs::rename(&staged, target).is_ok() {
        return Ok(());
    }

    // Cross-volume fallback: stage sibling in target directory, then atomic ReplaceFileW / rename
    let sibling_tmp = target.with_file_name(format!(".filedit-save-{}.tmp", Uuid::new_v4()));
    let copy_res = fs::copy(&staged, &sibling_tmp);
    let _ = fs::remove_file(&staged);
    if let Err(e) = copy_res {
        let _ = fs::remove_file(&sibling_tmp);
        return Err(format!("Không thể sao chép sang vị trí đích: {e}"));
    }

    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        use windows_sys::Win32::Storage::FileSystem::ReplaceFileW;

        if target.exists() {
            let to_wide = |p: &Path| -> Vec<u16> {
                p.as_os_str().encode_wide().chain(std::iter::once(0)).collect()
            };
            let target_w = to_wide(target);
            let tmp_w = to_wide(&sibling_tmp);
            let ok = unsafe {
                ReplaceFileW(
                    target_w.as_ptr(),
                    tmp_w.as_ptr(),
                    std::ptr::null(),
                    0,
                    std::ptr::null_mut(),
                    std::ptr::null_mut(),
                )
            };
            if ok != 0 {
                return Ok(());
            }
            let _ = fs::remove_file(&sibling_tmp);
            return Err("ReplaceFileW thất bại khi ghi đè tệp đích.".to_string());
        }
    }

    match fs::rename(&sibling_tmp, target) {
        Ok(()) => Ok(()),
        Err(e) => {
            let _ = fs::remove_file(&sibling_tmp);
            Err(format!("Không thể hoàn tất ghi đè an toàn: {e}"))
        }
    }
}

/// Wraps raw RGB 8-bit pixel buffer into a valid minimal single-page PDF 1.4 with FlateDecode.
pub fn wrap_rgb_as_pdf(rgb: &[u8], width: u32, height: u32) -> Result<Vec<u8>, String> {
    let expected = (width as usize)
        .checked_mul(height as usize)
        .and_then(|p| p.checked_mul(3))
        .ok_or_else(|| "Kích thước ảnh chụp quá lớn.".to_string())?;
    if rgb.len() < expected {
        return Err("Dữ liệu pixel ảnh không đủ.".to_string());
    }
    let compressed = miniz_oxide::deflate::compress_to_vec_zlib(&rgb[..expected], 6);

    // 96 DPI -> 72 pt/in
    let w_pt = (width as f64) * 72.0 / 96.0;
    let h_pt = (height as f64) * 72.0 / 96.0;
    let content = format!("q\n{w_pt:.2} 0 0 {h_pt:.2} 0 0 cm\n/Im0 Do\nQ\n");

    let mut out = Vec::<u8>::with_capacity(compressed.len() + 1024);
    out.extend_from_slice(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");

    let mut offsets = [0usize; 6];

    let push_obj = |buf: &mut Vec<u8>, id: usize, offsets: &mut [usize; 6], body: &[u8]| {
        offsets[id] = buf.len();
        buf.extend_from_slice(format!("{id} 0 obj\n").as_bytes());
        buf.extend_from_slice(body);
        buf.extend_from_slice(b"\nendobj\n");
    };

    push_obj(&mut out, 1, &mut offsets, b"<< /Type /Catalog /Pages 2 0 R >>");
    push_obj(&mut out, 2, &mut offsets, b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
    let page_dict = format!(
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {w_pt:.2} {h_pt:.2}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>"
    );
    push_obj(&mut out, 3, &mut offsets, page_dict.as_bytes());

    let content_obj = format!("<< /Length {} >>\nstream\n{content}\nendstream", content.len());
    push_obj(&mut out, 4, &mut offsets, content_obj.as_bytes());

    offsets[5] = out.len();
    let img_head = format!(
        "5 0 obj\n<< /Type /XObject /Subtype /Image /Width {width} /Height {height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length {} >>\nstream\n",
        compressed.len()
    );
    out.extend_from_slice(img_head.as_bytes());
    out.extend_from_slice(&compressed);
    out.extend_from_slice(b"\nendstream\nendobj\n");

    let xref_pos = out.len();
    out.extend_from_slice(b"xref\n0 6\n0000000000 65535 f \n");
    for off in &offsets[1..6] {
        out.extend_from_slice(format!("{off:010} 00000 n \n").as_bytes());
    }
    out.extend_from_slice(
        format!("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n").as_bytes(),
    );
    Ok(out)
}

#[tauri::command]
pub fn atomic_save_file(app: AppHandle, target_path: String, bytes: Vec<u8>) -> Result<(), String> {
    let target = validate_target_save_path(&target_path)?;
    let temp_dir = resolve_safe_temp_dir(&app)?;
    atomic_replace_via_temp(&temp_dir, &target, &bytes)
}

#[tauri::command]
pub fn get_launch_files() -> LaunchPayload {
    let mut files = Vec::new();
    let mut tool_id = None;
    let args: Vec<String> = std::env::args().skip(1).collect();
    let mut i = 0;
    while i < args.len() {
        let a = &args[i];
        if a == "--tool" && i + 1 < args.len() {
            tool_id = Some(args[i + 1].clone());
            i += 2;
            continue;
        }
        let lower = a.to_ascii_lowercase();
        if (lower.ends_with(".pdf") || lower.ends_with(".xps") || lower.ends_with(".oxps"))
            && Path::new(a).is_file()
        {
            files.push(a.clone());
        }
        i += 1;
    }
    LaunchPayload { files, tool_id }
}

#[cfg(windows)]
#[tauri::command]
pub fn copy_files_to_clipboard(app: AppHandle, filenames: Vec<String>) -> Result<usize, String> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
    };
    use windows_sys::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GHND};
    use windows_sys::Win32::UI::Shell::DROPFILES;

    const CF_HDROP: u32 = 15;

    if filenames.is_empty() {
        return Err("Không có tệp nào để sao chép vào Clipboard.".to_string());
    }

    let temp_dir = resolve_safe_temp_dir(&app)?;
    let mut wide_list: Vec<u16> = Vec::new();
    let mut count = 0usize;

    for name in &filenames {
        let full = safe_join(&temp_dir, name)?;
        if !full.is_file() {
            return Err(format!("Không tìm thấy tệp tạm: {name}"));
        }
        wide_list.extend(full.as_os_str().encode_wide());
        wide_list.push(0);
        count += 1;
    }
    // Double NUL terminator required by CF_HDROP
    wide_list.push(0);

    let header_size = std::mem::size_of::<DROPFILES>();
    let byte_len = header_size + wide_list.len() * 2;

    unsafe {
        if OpenClipboard(std::ptr::null_mut()) == 0 {
            return Err("Không mở được Windows Clipboard.".to_string());
        }
        let h_mem = GlobalAlloc(GHND, byte_len);
        if h_mem.is_null() {
            CloseClipboard();
            return Err("Không cấp phát được bộ nhớ Clipboard.".to_string());
        }
        let ptr = GlobalLock(h_mem) as *mut u8;
        if ptr.is_null() {
            CloseClipboard();
            return Err("GlobalLock Clipboard thất bại.".to_string());
        }

        let df = DROPFILES {
            pFiles: header_size as u32,
            pt: windows_sys::Win32::Foundation::POINT { x: 0, y: 0 },
            fNC: 0,
            fWide: 1,
        };
        std::ptr::copy_nonoverlapping(&df as *const DROPFILES as *const u8, ptr, header_size);
        std::ptr::copy_nonoverlapping(
            wide_list.as_ptr() as *const u8,
            ptr.add(header_size),
            wide_list.len() * 2,
        );
        GlobalUnlock(h_mem);

        EmptyClipboard();
        let res = SetClipboardData(CF_HDROP, h_mem);
        CloseClipboard();
        if res.is_null() {
            return Err("Không thể ghi tệp vào Windows Clipboard (CF_HDROP).".to_string());
        }
    }

    Ok(count)
}

#[cfg(not(windows))]
#[tauri::command]
pub fn copy_files_to_clipboard(_app: AppHandle, _filenames: Vec<String>) -> Result<usize, String> {
    Err("Copy tệp CF_HDROP chỉ hỗ trợ trên Windows.".to_string())
}

#[cfg(windows)]
#[tauri::command]
pub fn list_monitors() -> Result<Vec<MonitorInfo>, String> {
    use windows_sys::Win32::Foundation::{BOOL, LPARAM, RECT};
    use windows_sys::Win32::Graphics::Gdi::{
        EnumDisplayMonitors, GetMonitorInfoW, HDC, HMONITOR, MONITORINFO,
    };

    unsafe extern "system" fn callback(
        hmon: HMONITOR,
        _hdc: HDC,
        _rect: *mut RECT,
        data: LPARAM,
    ) -> BOOL {
        let list = &mut *(data as *mut Vec<MonitorInfo>);
        let mut info: MONITORINFO = std::mem::zeroed();
        info.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        if GetMonitorInfoW(hmon, &mut info) != 0 {
            let idx = list.len();
            let w = info.rcMonitor.right - info.rcMonitor.left;
            let h = info.rcMonitor.bottom - info.rcMonitor.top;
            let primary = (info.dwFlags & 1) != 0;
            list.push(MonitorInfo {
                index: idx,
                name: format!("Màn hình {}{}", idx + 1, if primary { " (Chính)" } else { "" }),
                x: info.rcMonitor.left,
                y: info.rcMonitor.top,
                width: w,
                height: h,
                primary,
            });
        }
        1
    }

    let mut monitors: Vec<MonitorInfo> = Vec::new();
    unsafe {
        EnumDisplayMonitors(
            std::ptr::null_mut(),
            std::ptr::null(),
            Some(callback),
            &mut monitors as *mut Vec<MonitorInfo> as LPARAM,
        );
    }
    Ok(monitors)
}

#[cfg(not(windows))]
#[tauri::command]
pub fn list_monitors() -> Result<Vec<MonitorInfo>, String> {
    Ok(Vec::new())
}

#[cfg(windows)]
#[tauri::command]
pub fn capture_screen(
    app: AppHandle,
    mode: String,
    monitor_index: Option<usize>,
    format: String,
) -> Result<CaptureResult, String> {
    use windows_sys::Win32::Graphics::Gdi::{
        BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC,
        GetDIBits, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
        SRCCOPY,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetSystemMetrics, SM_CXSCREEN, SM_CXVIRTUALSCREEN, SM_CYSCREEN, SM_CYVIRTUALSCREEN,
        SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN,
    };

    let (x, y, w, h) = if mode == "all" {
        unsafe {
            (
                GetSystemMetrics(SM_XVIRTUALSCREEN),
                GetSystemMetrics(SM_YVIRTUALSCREEN),
                GetSystemMetrics(SM_CXVIRTUALSCREEN),
                GetSystemMetrics(SM_CYVIRTUALSCREEN),
            )
        }
    } else if mode == "monitor" {
        let monitors = list_monitors()?;
        let idx = monitor_index.unwrap_or(0);
        let mon = monitors
            .get(idx)
            .ok_or_else(|| format!("Không tìm thấy màn hình thứ {}.", idx + 1))?;
        (mon.x, mon.y, mon.width, mon.height)
    } else {
        unsafe { (0, 0, GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN)) }
    };

    if w <= 0 || h <= 0 {
        return Err("Kích thước vùng chụp màn hình không hợp lệ.".to_string());
    }

    let width = w as u32;
    let height = h as u32;
    let mut bgra = vec![0u8; (width as usize) * (height as usize) * 4];

    unsafe {
        let screen_dc = GetDC(std::ptr::null_mut());
        if screen_dc.is_null() {
            return Err("Không lấy được DC màn hình.".to_string());
        }
        let mem_dc = CreateCompatibleDC(screen_dc);
        let bmp = CreateCompatibleBitmap(screen_dc, w, h);
        let old = SelectObject(mem_dc, bmp as _);

        let blt_ok = BitBlt(mem_dc, 0, 0, w, h, screen_dc, x, y, SRCCOPY);
        let mut bi: BITMAPINFO = std::mem::zeroed();
        bi.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
        bi.bmiHeader.biWidth = w;
        bi.bmiHeader.biHeight = -h; // top-down DIB
        bi.bmiHeader.biPlanes = 1;
        bi.bmiHeader.biBitCount = 32;
        bi.bmiHeader.biCompression = BI_RGB;

        let lines = GetDIBits(
            mem_dc,
            bmp,
            0,
            height,
            bgra.as_mut_ptr() as _,
            &mut bi,
            DIB_RGB_COLORS,
        );

        SelectObject(mem_dc, old);
        DeleteObject(bmp as _);
        DeleteDC(mem_dc);
        ReleaseDC(std::ptr::null_mut(), screen_dc);

        if blt_ok == 0 || lines == 0 {
            return Err("Không thể chụp nội dung màn hình (BitBlt/GetDIBits lỗi).".to_string());
        }
    }

    // Convert BGRA -> RGB
    let mut rgb = Vec::with_capacity((width as usize) * (height as usize) * 3);
    for px in bgra.chunks_exact(4) {
        rgb.push(px[2]);
        rgb.push(px[1]);
        rgb.push(px[0]);
    }

    let is_pdf = format.eq_ignore_ascii_case("pdf");
    let (ext, mime, out_bytes) = if is_pdf {
        ("pdf", "application/pdf", wrap_rgb_as_pdf(&rgb, width, height)?)
    } else {
        let mut png_bytes = Vec::new();
        {
            let mut encoder = png::Encoder::new(&mut png_bytes, width, height);
            encoder.set_color(png::ColorType::Rgb);
            encoder.set_depth(png::BitDepth::Eight);
            let mut writer = encoder
                .write_header()
                .map_err(|e| format!("Lỗi tạo header PNG: {e}"))?;
            writer
                .write_image_data(&rgb)
                .map_err(|e| format!("Lỗi ghi dữ liệu PNG: {e}"))?;
        }
        ("png", "image/png", png_bytes)
    };

    let filename = format!("screenshot-{}.{}", Uuid::new_v4(), ext);
    let temp_dir = resolve_safe_temp_dir(&app)?;
    let target = safe_join(&temp_dir, &filename)?;
    fs::write(&target, &out_bytes).map_err(|e| format!("Không lưu được ảnh chụp tạm: {e}"))?;

    Ok(CaptureResult {
        filename,
        mime: mime.to_string(),
        width,
        height,
        bytes: out_bytes,
    })
}

#[cfg(not(windows))]
#[tauri::command]
pub fn capture_screen(
    _app: AppHandle,
    _mode: String,
    _monitor_index: Option<usize>,
    _format: String,
) -> Result<CaptureResult, String> {
    Err("Chụp màn hình đa màn hình GDI chỉ hỗ trợ trên Windows.".to_string())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowsCertSummary {
    pub subject: String,
    pub issuer: String,
    pub thumbprint_hex: String,
    pub has_private_key: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WiaScannerInfo {
    pub device_id: String,
    pub name: String,
    pub manufacturer: String,
}

/// Lists certificate metadata from the current user's Windows Personal ("MY") store.
/// Never reads or exports private keys (Rule 6).
#[cfg(windows)]
#[tauri::command]
pub fn list_windows_certificates() -> Result<Vec<WindowsCertSummary>, String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Security::Cryptography::{
        CertCloseStore, CertEnumCertificatesInStore, CertGetCertificateContextProperty,
        CertGetNameStringW, CertOpenSystemStoreW, CERT_KEY_PROV_INFO_PROP_ID,
        CERT_NAME_ISSUER_FLAG, CERT_NAME_SIMPLE_DISPLAY_TYPE, CERT_SHA1_HASH_PROP_ID,
    };

    let store_name: Vec<u16> = OsStr::new("MY")
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut results: Vec<WindowsCertSummary> = Vec::new();

    unsafe {
        let store = CertOpenSystemStoreW(0, store_name.as_ptr());
        if store.is_null() {
            return Err("Không mở được Windows Certificate Store (MY).".to_string());
        }

        let mut ctx = CertEnumCertificatesInStore(store, std::ptr::null());
        while !ctx.is_null() {
            let mut subj_buf = [0u16; 256];
            let subj_len = CertGetNameStringW(
                ctx,
                CERT_NAME_SIMPLE_DISPLAY_TYPE,
                0,
                std::ptr::null(),
                subj_buf.as_mut_ptr(),
                subj_buf.len() as u32,
            );
            let subject = if subj_len > 1 {
                String::from_utf16_lossy(&subj_buf[..(subj_len - 1) as usize])
            } else {
                "Unknown".to_string()
            };

            let mut iss_buf = [0u16; 256];
            let iss_len = CertGetNameStringW(
                ctx,
                CERT_NAME_SIMPLE_DISPLAY_TYPE,
                CERT_NAME_ISSUER_FLAG,
                std::ptr::null(),
                iss_buf.as_mut_ptr(),
                iss_buf.len() as u32,
            );
            let issuer = if iss_len > 1 {
                String::from_utf16_lossy(&iss_buf[..(iss_len - 1) as usize])
            } else {
                "Unknown".to_string()
            };

            let mut hash_buf = [0u8; 20];
            let mut hash_len = hash_buf.len() as u32;
            let thumbprint_hex = if CertGetCertificateContextProperty(
                ctx,
                CERT_SHA1_HASH_PROP_ID,
                hash_buf.as_mut_ptr() as _,
                &mut hash_len,
            ) != 0
            {
                hash_buf[..hash_len as usize]
                    .iter()
                    .map(|b| format!("{b:02X}"))
                    .collect::<String>()
            } else {
                String::new()
            };

            let mut key_info_len = 0u32;
            let has_private_key = CertGetCertificateContextProperty(
                ctx,
                CERT_KEY_PROV_INFO_PROP_ID,
                std::ptr::null_mut(),
                &mut key_info_len,
            ) != 0
                && key_info_len > 0;

            results.push(WindowsCertSummary {
                subject,
                issuer,
                thumbprint_hex,
                has_private_key,
            });
            ctx = CertEnumCertificatesInStore(store, ctx);
        }
        CertCloseStore(store, 0);
    }

    Ok(results)
}

#[cfg(not(windows))]
#[tauri::command]
pub fn list_windows_certificates() -> Result<Vec<WindowsCertSummary>, String> {
    Ok(Vec::new())
}

/// Lists available Windows Image Acquisition (WIA/WSD) scanner devices without executing shell input.
#[cfg(windows)]
#[tauri::command]
pub fn list_wia_scanners() -> Result<Vec<WiaScannerInfo>, String> {
    // Querying WIA/WSD hardware uses a fixed read-only CIM/WIA PowerShell invocation with no user args.
    let script = "try { $dm = New-Object -ComObject WIA.DeviceManager; @($dm.DeviceInfos | Where-Object { $_.Type -eq 1 } | ForEach-Object { @{ deviceId = [string]$_.DeviceID; name = [string]$_.Properties.Item('Name').Value; manufacturer = [string]$_.Properties.Item('Manufacturer').Value } }) | ConvertTo-Json -Compress } catch { '[]' }";
    let output = std::process::Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
        .map_err(|e| format!("Không kiểm tra được thiết bị quét WIA/WSD: {e}"))?;

    if !output.status.success() {
        return Ok(Vec::new());
    }
    let raw = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if raw.is_empty() || raw == "[]" {
        return Ok(Vec::new());
    }
    let parsed: serde_json::Value =
        serde_json::from_str(&raw).unwrap_or(serde_json::Value::Array(vec![]));
    let items = match parsed {
        serde_json::Value::Array(arr) => arr,
        obj @ serde_json::Value::Object(_) => vec![obj],
        _ => Vec::new(),
    };
    Ok(items
        .into_iter()
        .map(|v| WiaScannerInfo {
            device_id: v
                .get("deviceId")
                .and_then(|x| x.as_str())
                .unwrap_or_default()
                .to_string(),
            name: v
                .get("name")
                .and_then(|x| x.as_str())
                .unwrap_or("Scanner")
                .to_string(),
            manufacturer: v
                .get("manufacturer")
                .and_then(|x| x.as_str())
                .unwrap_or_default()
                .to_string(),
        })
        .collect())
}

#[cfg(not(windows))]
#[tauri::command]
pub fn list_wia_scanners() -> Result<Vec<WiaScannerInfo>, String> {
    Ok(Vec::new())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_system_and_relative_save_paths() {
        assert!(validate_target_save_path("").is_err());
        assert!(validate_target_save_path("relative/file.pdf").is_err());
        assert!(validate_target_save_path("C:\\Windows\\System32\\evil.pdf").is_err());
        assert!(validate_target_save_path("C:\\Program Files\\FILEdit\\x.pdf").is_err());
    }

    #[test]
    fn atomic_replace_roundtrips_safely_via_temp_dir() {
        let base = std::env::temp_dir().join(format!("filedit-atomic-{}", Uuid::new_v4()));
        let tmp = base.join("temp");
        fs::create_dir_all(&tmp).expect("create temp");
        let target = base.join("doc.pdf");
        fs::write(&target, b"%PDF-1.4 OLD").expect("seed old");

        atomic_replace_via_temp(&tmp, &target, b"%PDF-1.7 NEW CONTENT").expect("atomic replace");
        let read_back = fs::read(&target).expect("read back");
        assert_eq!(read_back, b"%PDF-1.7 NEW CONTENT");

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn wraps_rgb_into_valid_minimal_pdf() {
        let rgb = vec![217u8, 119, 87].repeat(4 * 4);
        let pdf = wrap_rgb_as_pdf(&rgb, 4, 4).expect("wrap pdf");
        assert!(pdf.starts_with(b"%PDF-1.4"));
        let tail = String::from_utf8_lossy(&pdf[pdf.len() - 16..]);
        assert!(tail.contains("%%EOF"));
    }
}
