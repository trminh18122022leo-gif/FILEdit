mod storage;
mod win_native;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            storage::get_safe_temp_dir,
            storage::write_temp_file,
            storage::read_temp_file,
            storage::delete_temp_file,
            storage::cleanup_temp_dir,
            win_native::atomic_save_file,
            win_native::copy_files_to_clipboard,
            win_native::list_monitors,
            win_native::capture_screen,
            win_native::get_launch_files,
            win_native::list_windows_certificates,
            win_native::list_wia_scanners,
        ])
        .run(tauri::generate_context!())
        .expect("error while running FILEdit desktop application");
}
