import workflowYaml from '../../.github/workflows/build-android-apk.yml?raw';
import androidCargoToml from '../../android-overlay/apps/gridcraft-android/Cargo.toml?raw';
import androidLibRs from '../../android-overlay/apps/gridcraft-android/src/lib.rs?raw';
import androidTelexRs from '../../android-overlay/apps/gridcraft-android/src/telex.rs?raw';
import androidTabletRs from '../../android-overlay/apps/gridcraft-android/src/tablet.rs?raw';
import patchGridcraftPy from '../../android-overlay/scripts/patch-gridcraft.py?raw';
import androidManifestXml from '../../android-overlay/android-project/app/src/main/AndroidManifest.xml?raw';
import mainActivityKt from '../../android-overlay/android-project/app/src/main/java/ai/storyteller/gridcraft/android/MainActivity.kt?raw';
import appBuildGradle from '../../android-overlay/android-project/app/build.gradle.kts?raw';

export interface OverlayFileEntry {
  id: string;
  path: string;
  group: 'CI / APK Release' | 'Rust Native Android' | 'Gradle & Manifest';
  summary: string;
  content: string;
}

export const OVERLAY_FILES: readonly OverlayFileEntry[] = [
  {
    id: 'workflow',
    path: '.github/workflows/build-android-apk.yml',
    group: 'CI / APK Release',
    summary: 'Tự động clone storytold/gridcraft, vá font Android, chạy unit test Telex, biên dịch arm64-v8a bằng cargo-ndk + Gradle và phát hành file APK lên GitHub Releases.',
    content: workflowYaml,
  },
  {
    id: 'telex-rs',
    path: 'android-overlay/apps/gridcraft-android/src/telex.rs',
    group: 'Rust Native Android',
    summary: 'Bộ gõ tiếng Việt Telex tối ưu cho phím rời trên egui::RawInput (tự bỏ qua công thức Excel, thoát dấu 2 phím, đặt dấu hiện đại/cổ điển).',
    content: androidTelexRs,
  },
  {
    id: 'lib-rs',
    path: 'android-overlay/apps/gridcraft-android/src/lib.rs',
    group: 'Rust Native Android',
    summary: 'Host Native Android (eframe + GameActivity + OpenGL ES) giữ nguyên 100% SheetApp & Session gốc của GridCraft.',
    content: androidLibRs,
  },
  {
    id: 'tablet-rs',
    path: 'android-overlay/apps/gridcraft-android/src/tablet.rs',
    group: 'Rust Native Android',
    summary: 'Thuật toán tự căn chỉnh interface_scale theo độ phân giải logical dp của màn hình tablet Android.',
    content: androidTabletRs,
  },
  {
    id: 'cargo-toml',
    path: 'android-overlay/apps/gridcraft-android/Cargo.toml',
    group: 'Rust Native Android',
    summary: 'Cấu hình crate cdylib gridcraft-android liên kết eframe glow + winit android-game-activity.',
    content: androidCargoToml,
  },
  {
    id: 'patch-py',
    path: 'android-overlay/scripts/patch-gridcraft.py',
    group: 'CI / APK Release',
    summary: 'Script vá tối thiểu 6 tệp của storytold/gridcraft: tắt updater desktop trên Android và bổ sung /system/fonts (Roboto/NotoSans) cho dấu tiếng Việt.',
    content: patchGridcraftPy,
  },
  {
    id: 'manifest',
    path: 'android-overlay/android-project/app/src/main/AndroidManifest.xml',
    group: 'Gradle & Manifest',
    summary: 'Bật resizeableActivity cho tablet/DeX và configChanges keyboard|keyboardHidden để cắm/rút phím rời không khởi động lại ứng dụng.',
    content: androidManifestXml,
  },
  {
    id: 'main-activity',
    path: 'android-overlay/android-project/app/src/main/java/ai/storyteller/gridcraft/android/MainActivity.kt',
    group: 'Gradle & Manifest',
    summary: 'GameActivity nạp libgridcraft_android.so và giữ vùng an toàn cho thanh trạng thái / taskbar của tablet.',
    content: mainActivityKt,
  },
  {
    id: 'gradle',
    path: 'android-overlay/android-project/app/build.gradle.kts',
    group: 'Gradle & Manifest',
    summary: 'Cấu hình đóng gói và ký số APK release arm64-v8a (minSdk 26, targetSdk 35).',
    content: appBuildGradle,
  },
];
