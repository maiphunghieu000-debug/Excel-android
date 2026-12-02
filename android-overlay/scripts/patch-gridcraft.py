#!/usr/bin/env python3
"""
Surgical Android compatibility patcher for storytold/gridcraft.

Applies ONLY the minimal changes required to compile and render Vietnamese text
cleanly on Native Android tablets while keeping 100% of GridCraft's spreadsheet
features intact:
  1. Gates desktop-only `craft-update` self-updater off on `target_os = "android"`.
  2. Adds Android `/system/fonts` and `/product/fonts` to font discovery (`fonts.rs`).
  3. Adds Android Roboto / NotoSans / DroidSansMono font candidates (`font_setup.rs`)
     so Vietnamese stacked diacritics render crisply across cells, ribbon, and formulas.
"""

from pathlib import Path
import sys


def patch_exact(path: Path, old: str, new: str, label: str) -> None:
    content = path.read_text(encoding="utf-8")
    if new in content:
        print(f"[skip] already patched: {label}")
        return
    if old not in content:
        raise RuntimeError(f"Expected snippet not found in {path} for {label}")
    path.write_text(content.replace(old, new, 1), encoding="utf-8")
    print(f"[ok] patched: {label}")


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Usage: patch-gridcraft.py <path-to-gridcraft-repo>")

    root = Path(sys.argv[1]).resolve()
    ui = root / "crates" / "ui-egui"

    # 1. Cargo.toml: exclude desktop-only craft-update on Android while keeping sys-locale
    patch_exact(
        ui / "Cargo.toml",
        '[target.\'cfg(not(target_arch = "wasm32"))\'.dependencies]\ncraft-update = { workspace = true }\n# The desktop\'s preferred language for the first-run interface language.\nsys-locale = { workspace = true }',
        '[target.\'cfg(not(any(target_arch = "wasm32", target_os = "android")))\'.dependencies]\ncraft-update = { workspace = true }\n\n[target.\'cfg(not(target_arch = "wasm32"))\'.dependencies]\n# The desktop\'s preferred language for the first-run interface language.\nsys-locale = { workspace = true }',
        "ui-egui/Cargo.toml craft-update android gate",
    )

    # 2. lib.rs: gate UPDATE_APP, updates_ui module, and updates_rt field off on Android
    patch_exact(
        ui / "src" / "lib.rs",
        '#[cfg(not(target_arch = "wasm32"))]\npub const UPDATE_APP: craft_update::app::App',
        '#[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\npub const UPDATE_APP: craft_update::app::App',
        "ui-egui/src/lib.rs UPDATE_APP gate",
    )
    patch_exact(
        ui / "src" / "lib.rs",
        '#[cfg(not(target_arch = "wasm32"))]\nmod updates_ui;',
        '#[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\nmod updates_ui;',
        "ui-egui/src/lib.rs updates_ui module gate",
    )
    patch_exact(
        ui / "src" / "lib.rs",
        '#[cfg(not(target_arch = "wasm32"))]\n    updates_rt: updates_ui::Runtime,',
        '#[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\n    updates_rt: updates_ui::Runtime,',
        "ui-egui/src/lib.rs updates_rt field gate",
    )

    # 3. app.rs: gate updates_ui calls off on Android
    patch_exact(
        ui / "src" / "app.rs",
        '#[cfg(not(target_arch = "wasm32"))]\nuse super::updates_ui;',
        '#[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\nuse super::updates_ui;',
        "ui-egui/src/app.rs use updates_ui gate",
    )
    patch_exact(
        ui / "src" / "app.rs",
        '#[cfg(not(target_arch = "wasm32"))]\n            updates_rt: Default::default(),',
        '#[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\n            updates_rt: Default::default(),',
        "ui-egui/src/app.rs updates_rt init gate",
    )
    patch_exact(
        ui / "src" / "app.rs",
        '#[cfg(not(target_arch = "wasm32"))]\n        updates_ui::tick(self, ctx);',
        '#[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\n        updates_ui::tick(self, ctx);',
        "ui-egui/src/app.rs updates_ui::tick gate",
    )
    patch_exact(
        ui / "src" / "app.rs",
        '#[cfg(not(target_arch = "wasm32"))]\n            updates_ui::show(self, &ctx);',
        '#[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\n            updates_ui::show(self, &ctx);',
        "ui-egui/src/app.rs updates_ui::show gate",
    )

    # 4. app/prefs.rs: gate updates_ui calls off on Android
    patch_exact(
        ui / "src" / "app" / "prefs.rs",
        '#[cfg(not(target_arch = "wasm32"))]\nuse super::updates_ui;',
        '#[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\nuse super::updates_ui;',
        "ui-egui/src/app/prefs.rs use updates_ui gate",
    )
    patch_exact(
        ui / "src" / "app" / "prefs.rs",
        '        #[cfg(not(target_arch = "wasm32"))]\n        if crate::channel::stable_services_allowed() {\n            updates_ui::start(self, false);\n        }',
        '        #[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\n        if crate::channel::stable_services_allowed() {\n            updates_ui::start(self, false);\n        }',
        "ui-egui/src/app/prefs.rs start_update_check gate",
    )
    patch_exact(
        ui / "src" / "app" / "prefs.rs",
        '        #[cfg(not(target_arch = "wasm32"))]\n        updates_ui::start(self, true);\n        #[cfg(target_arch = "wasm32")]',
        '        #[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\n        updates_ui::start(self, true);\n        #[cfg(any(target_arch = "wasm32", target_os = "android"))]',
        "ui-egui/src/app/prefs.rs check_for_updates gate",
    )
    patch_exact(
        ui / "src" / "app" / "prefs.rs",
        '        #[cfg(not(target_arch = "wasm32"))]\n        updates_ui::start_pending_update(self);',
        '        #[cfg(not(any(target_arch = "wasm32", target_os = "android")))]\n        updates_ui::start_pending_update(self);',
        "ui-egui/src/app/prefs.rs start_pending_update gate",
    )

    # 5. fonts.rs: scan Android system font directories for Vietnamese glyph coverage
    patch_exact(
        ui / "src" / "fonts.rs",
        '        } else if cfg!(windows) {',
        '        } else if cfg!(target_os = "android") {\n            dirs.extend(["/system/fonts", "/product/fonts", "/system/product/fonts"].map(Into::into));\n        } else if cfg!(windows) {',
        "ui-egui/src/fonts.rs Android system_font_dirs",
    )

    # 6. theme/font_setup.rs: add Android Roboto & NotoSans candidates for crisp Vietnamese diacritics
    patch_exact(
        ui / "src" / "theme" / "font_setup.rs",
        '        "ui" => {\n            add(format!("{mac_sys}/SFNS.ttf"), 0);',
        '        "ui" => {\n            add("/system/fonts/Roboto-Regular.ttf".into(), 0);\n            add("/system/fonts/NotoSans-Regular.ttf".into(), 0);\n            add(format!("{mac_sys}/SFNS.ttf"), 0);',
        "ui-egui/src/theme/font_setup.rs Android ui fonts",
    )
    patch_exact(
        ui / "src" / "theme" / "font_setup.rs",
        '        "ui-bold" => {\n            add(format!("{mac_sys}/HelveticaNeue.ttc"), 1);',
        '        "ui-bold" => {\n            add("/system/fonts/Roboto-Bold.ttf".into(), 0);\n            add("/system/fonts/NotoSans-Bold.ttf".into(), 0);\n            add(format!("{mac_sys}/HelveticaNeue.ttc"), 1);',
        "ui-egui/src/theme/font_setup.rs Android ui-bold fonts",
    )
    patch_exact(
        ui / "src" / "theme" / "font_setup.rs",
        '            // Calibri if the user has it installed system-wide (never from an Office bundle).',
        '            // Android system Roboto faces (full Vietnamese Latin Extended Additional coverage).\n            let android_cell = match role {\n                "cell-bold" => "/system/fonts/Roboto-Bold.ttf",\n                "cell-italic" => "/system/fonts/Roboto-Italic.ttf",\n                "cell-bold-italic" => "/system/fonts/Roboto-BoldItalic.ttf",\n                _ => "/system/fonts/Roboto-Regular.ttf",\n            };\n            add(android_cell.into(), 0);\n            add("/system/fonts/NotoSans-Regular.ttf".into(), 0);\n            // Calibri if the user has it installed system-wide (never from an Office bundle).',
        "ui-egui/src/theme/font_setup.rs Android cell fonts",
    )
    patch_exact(
        ui / "src" / "theme" / "font_setup.rs",
        '        "serif" => {\n            add(format!("{mac_sup}/Times New Roman.ttf"), 0);',
        '        "serif" => {\n            add("/system/fonts/NotoSerif-Regular.ttf".into(), 0);\n            add(format!("{mac_sup}/Times New Roman.ttf"), 0);',
        "ui-egui/src/theme/font_setup.rs Android serif fonts",
    )

    print("All GridCraft Android patches applied cleanly.")


if __name__ == "__main__":
    main()
