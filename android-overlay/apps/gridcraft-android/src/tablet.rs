//! Tablet DPI and interface scale adaptation for GridCraft on Android.
//!
//! GridCraft already drives its entire UI scale (ribbon, formula bar, grid, dialogs)
//! through `SheetApp::ui.interface_scale` (75..=200%), applied via `UiState::zoom_factor()`.
//! This module computes an ergonomic default `interface_scale` for Android tablets based on
//! logical viewport width (dp) so the Excel ribbon and spreadsheet grid never appear
//! cramped on 8-10" tablets or microscopic on 12-14.6" Ultra tablets.

#![forbid(unsafe_code)]

/// Recommended `interface_scale` percent (75..=200) for an Android tablet viewport.
///
/// `logical_width_dp` is `physical_width_px / native_pixels_per_point`.
/// `logical_height_dp` is `physical_height_px / native_pixels_per_point`.
pub fn recommended_tablet_scale(logical_width_dp: f32, logical_height_dp: f32) -> u16 {
    if !logical_width_dp.is_finite()
        || !logical_height_dp.is_finite()
        || logical_width_dp <= 0.0
        || logical_height_dp <= 0.0
    {
        return 100;
    }

    let landscape = logical_width_dp >= logical_height_dp;
    let effective_w = if landscape {
        logical_width_dp
    } else {
        // In portrait split-screen or vertical tablet mode, bias slightly tighter so
        // ribbon groups remain accessible without excessive clipping.
        logical_width_dp * 0.96
    };

    if effective_w < 720.0 {
        80
    } else if effective_w < 860.0 {
        85
    } else if effective_w < 1000.0 {
        95
    } else if effective_w < 1200.0 {
        100
    } else if effective_w < 1400.0 {
        110
    } else {
        115
    }
}

/// Computes Android safe-area top/bottom padding in logical points from raw viewport height.
/// Kept conservative so landscape tablets preserve maximum spreadsheet row count.
pub fn safe_status_bar_inset_dp(native_pixels_per_point: f32) -> f32 {
    if !native_pixels_per_point.is_finite() || native_pixels_per_point <= 0.0 {
        return 0.0;
    }
    // Standard Android tablet status bar height is 24dp.
    24.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tablet_presets_pick_balanced_scales() {
        // Galaxy Tab A9 (8.7", 1340x800 @ 1.5x -> ~893dp wide in landscape)
        assert_eq!(recommended_tablet_scale(893.0, 533.0), 95);
        // Galaxy Tab S9 (11", 2560x1600 @ 2.25x -> ~1138dp wide)
        assert_eq!(recommended_tablet_scale(1138.0, 711.0), 100);
        // Xiaomi Pad 6 (11", 2880x1800 @ 2.25x -> 1280dp wide)
        assert_eq!(recommended_tablet_scale(1280.0, 800.0), 110);
        // Galaxy Tab S9 Ultra (14.6", 2960x1848 @ 2.0x -> 1480dp wide)
        assert_eq!(recommended_tablet_scale(1480.0, 924.0), 115);
        // Narrow portrait or split-screen
        assert_eq!(recommended_tablet_scale(600.0, 960.0), 80);
    }
}
