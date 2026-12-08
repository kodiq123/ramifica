// Sem janela de console no Windows
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

/// Grava a cópia do mapa no arquivo escolhido pelo usuário na janela "Salvar como".
#[tauri::command]
fn gravar_arquivo(caminho: String, conteudo: String) -> Result<(), String> {
    std::fs::write(&caminho, conteudo).map_err(|e| e.to_string())
}

/// Lê a cópia de um mapa escolhida pelo usuário na janela "Abrir".
#[tauri::command]
fn ler_arquivo(caminho: String) -> Result<String, String> {
    std::fs::read_to_string(&caminho).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![gravar_arquivo, ler_arquivo])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Ramifica");
}
