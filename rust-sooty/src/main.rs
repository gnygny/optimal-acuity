#[allow(dead_code)]
mod crypto;
#[allow(dead_code)]
mod vault_db;

use gpui::{
    Animation, AnimationExt, App, Application, Context, Window, WindowOptions, div, ease_out_quint,
    prelude::*, px, rgb,
};
use std::time::Duration;

struct SootyApp {
    title: String,
    dark_mode: bool,
    locale: &'static str,
    motion_phase: usize,
}

impl Render for SootyApp {
    fn render(&mut self, _window: &mut Window, _cx: &mut Context<Self>) -> impl IntoElement {
        // Warm archival paper & ink palette matching the web preview
        let bg = if self.dark_mode {
            rgb(0x0F1012)
        } else {
            rgb(0xF6F5F1)
        };
        let fg = if self.dark_mode {
            rgb(0xF4F4F5)
        } else {
            rgb(0x1C1B18)
        };
        let muted = if self.dark_mode {
            rgb(0xA1A1AA)
        } else {
            rgb(0x6B675E)
        };
        let accent = if self.dark_mode {
            rgb(0x6CB3A4)
        } else {
            rgb(0x2B5F56)
        };

        div()
            .flex()
            .flex_col()
            .size_full()
            .bg(bg)
            .text_color(fg)
            .p(px(28.0))
            .gap(px(14.0))
            .child(
                div()
                    .text_2xl()
                    .font_weight(gpui::FontWeight::BOLD)
                    .child(self.title.clone())
                    .with_animation(
                        ("title-fade", self.motion_phase),
                        Animation::new(Duration::from_millis(380)).with_easing(ease_out_quint()),
                        |this, delta| this.opacity(delta),
                    ),
            )
            .child(div().text_sm().text_color(muted).child(format!(
                "Locale: {} · SQLite SQLCipher WAL · Hybrid ML-KEM-1024 + X25519 · Windows & Linux",
                self.locale
            )))
            .child(
                div()
                    .text_xs()
                    .text_color(accent)
                    .child("120 Hz GPUI compositor animations enabled (ease_out_quint)"),
            )
    }
}

fn main() {
    tracing_subscriber::fmt::init();
    Application::new().run(|cx: &mut App| {
        let options = WindowOptions::default();
        cx.open_window(options, |_window, cx| {
            cx.new(|_cx| SootyApp {
                title: "optimal acuity (Rust + GPUI)".to_string(),
                dark_mode: false,
                locale: "fr",
                motion_phase: 0,
            })
        })
        .expect("Failed to open optimal acuity window");
    });
}
