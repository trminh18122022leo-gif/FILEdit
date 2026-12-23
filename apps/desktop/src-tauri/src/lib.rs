mod storage;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            storage::get_safe_temp_dir,
            storage::write_temp_file,
            storage::read_temp_file,
            storage::delete_temp_file,
            storage::cleanup_temp_dir,
        ])
        .run(tauri::generate_context!())
        .expect("error while running FILEdit desktop application");
}
