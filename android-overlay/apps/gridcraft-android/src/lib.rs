//! Native Android tablet shell for GridCraft.
//!
//! Runs the exact upstream `gridcraft_ui_egui::SheetApp` and `gridcraft_engine::Session`
//! without altering any spreadsheet feature. Adds only:
//! 1. Native Android `GameActivity` + `eframe` (OpenGL ES / `glow`) bootstrap.
//! 2. Automatic Android tablet resolution / DPI scaling (`tablet::recommended_tablet_scale`).
//! 3. Optimized Vietnamese Telex hardware-keyboard processor (`telex::TelexEngine`).
//! 4. Local persistence of user preferences inside the Android app internal data directory.

pub mod tablet;
pub mod telex;

#[cfg(target_os = "android")]
mod android_shell {
    use std::path::PathBuf;

    use crate::tablet::recommended_tablet_scale;
    use crate::telex::{TelexConfig, TelexEngine};
    use gridcraft_engine::Session;
    use gridcraft_ui_egui::{Services, SheetApp};
    use winit::platform::android::activity::AndroidApp;

    struct AndroidShell {
        app: SheetApp,
        telex: TelexEngine,
        prefs_dir: Option<PathBuf>,
        tablet_scale_initialized: bool,
        last_saved_scale: u16,
    }

    impl AndroidShell {
        fn new(cc: &eframe::CreationContext<'_>, prefs_dir: Option<PathBuf>) -> Self {
            gridcraft_ui_egui::framework::install_headless(&cc.egui_ctx);

            let session = Session::new();
            let mut app = SheetApp::new(session, Services::default());
            app.ui.system_theme = true;
            // Full-screen Android tablet: keep GridCraft's full ribbon, formula bar, and File tab.
            app.chrome = gridcraft_ui_egui::Chrome::default();

            let mut tablet_scale_initialized = false;
            if let Some(dir) = &prefs_dir {
                let ui_path = dir.join("ui.json");
                if let Ok(bytes) = std::fs::read_to_string(&ui_path) {
                    if let Ok(saved) = serde_json::from_str::<gridcraft_ui_egui::UiState>(&bytes) {
                        app.ui = saved.at_startup();
                        tablet_scale_initialized = true;
                    }
                }
            }

            if app.session.documents().is_empty() {
                app.session.new_workbook();
            }
            app.after_engine();

            SheetApp::setup_context_for_language(&cc.egui_ctx, app.ui.dark, app.ui.language);
            let last_saved_scale = app.ui.interface_scale;

            Self {
                app,
                telex: TelexEngine::new(TelexConfig::default()),
                prefs_dir,
                tablet_scale_initialized,
                last_saved_scale,
            }
        }

        fn save_ui_prefs(&self) {
            let Some(dir) = &self.prefs_dir else { return };
            let _ = std::fs::create_dir_all(dir);
            if let Ok(json) = serde_json::to_string_pretty(&self.app.ui) {
                let _ = std::fs::write(dir.join("ui.json"), json);
            }
        }

        fn ensure_tablet_scale(&mut self, raw: &egui::RawInput) {
            if self.tablet_scale_initialized {
                return;
            }
            if let Some(rect) = raw.screen_rect {
                if rect.width() > 100.0 && rect.height() > 100.0 {
                    let scale = recommended_tablet_scale(rect.width(), rect.height());
                    self.app.ui.interface_scale = scale;
                    self.last_saved_scale = scale;
                    self.tablet_scale_initialized = true;
                    self.save_ui_prefs();
                }
            }
        }
    }

    impl eframe::App for AndroidShell {
        fn logic(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
            self.app.logic(ctx);
            self.app.close_path(ctx);
            if self.app.ui.interface_scale != self.last_saved_scale {
                self.last_saved_scale = self.app.ui.interface_scale;
                self.save_ui_prefs();
            }
        }

        fn raw_input_hook(&mut self, ctx: &egui::Context, raw: &mut egui::RawInput) {
            self.ensure_tablet_scale(raw);
            let editor_snapshot = self
                .app
                .editor
                .as_ref()
                .map(|ed| (ed.text.as_str(), ed.caret));
            self.telex.process_raw_input(editor_snapshot, raw);
            self.app.raw_input_hook(ctx, raw);
            self.app.before_input(ctx);
        }

        fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
            self.app.ui(ui);
        }

        fn on_exit(&mut self, _gl: Option<&eframe::glow::Context>) {
            self.save_ui_prefs();
        }
    }

    pub fn run(android_app: AndroidApp) {
        android_logger::init_once(
            android_logger::Config::default()
                .with_max_level(log::LevelFilter::Info)
                .with_tag("GridCraft"),
        );

        let prefs_dir = android_app.internal_data_path();
        let mut options = eframe::NativeOptions::default();
        options.android_app = Some(android_app);

        if let Err(err) = eframe::run_native(
            "GridCraft",
            options,
            Box::new(move |cc| Ok(Box::new(AndroidShell::new(cc, prefs_dir)))),
        ) {
            log::error!("GridCraft Android exited with error: {err}");
        }
    }
}

#[cfg(target_os = "android")]
#[unsafe(no_mangle)]
pub fn android_main(app: winit::platform::android::activity::AndroidApp) {
    android_shell::run(app);
}
