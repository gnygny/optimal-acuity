//! Pure-Rust ambient rain + harmonic chime synthesizer producing an in-memory
//! PCM WAV loop played natively on Windows via `winmm.dll` (`PlaySoundW`) with
//! zero external audio crate dependencies.

use std::f32::consts::TAU;

const SAMPLE_RATE: u32 = 22_050;
const LOOP_SECONDS: u32 = 4;

/// Builds a seamless 4-second mono 16-bit PCM WAV buffer containing a gentle
/// filtered rain bed and soft ambient chimes scaled by `volume` (0.0..=1.0).
pub fn build_ambient_wav(bpm: u16, volume: f32) -> Vec<u8> {
    let num_samples = (SAMPLE_RATE * LOOP_SECONDS) as usize;
    let data_bytes = (num_samples * 2) as u32;
    let riff_size = 36u32 + data_bytes;
    let vol = volume.clamp(0.0, 1.0);

    let mut buf = Vec::with_capacity((44 + data_bytes) as usize);
    buf.extend_from_slice(b"RIFF");
    buf.extend_from_slice(&riff_size.to_le_bytes());
    buf.extend_from_slice(b"WAVE");
    buf.extend_from_slice(b"fmt ");
    buf.extend_from_slice(&16u32.to_le_bytes()); // PCM chunk size
    buf.extend_from_slice(&1u16.to_le_bytes()); // PCM format
    buf.extend_from_slice(&1u16.to_le_bytes()); // Mono
    buf.extend_from_slice(&SAMPLE_RATE.to_le_bytes());
    buf.extend_from_slice(&(SAMPLE_RATE * 2).to_le_bytes()); // Byte rate
    buf.extend_from_slice(&2u16.to_le_bytes()); // Block align
    buf.extend_from_slice(&16u16.to_le_bytes()); // Bits per sample
    buf.extend_from_slice(b"data");
    buf.extend_from_slice(&data_bytes.to_le_bytes());

    let mut rng_state: u32 = 0x51A7_E9C3;
    let mut lp_state: f32 = 0.0;
    let scale_hz: [f32; 4] = [220.0, 329.63, 440.0, 523.25];
    let step_sec = 60.0 / (bpm.max(60) as f32) * 2.0;

    for i in 0..num_samples {
        let t = i as f32 / SAMPLE_RATE as f32;
        // Deterministic LCG white noise filtered into soft rain hiss
        rng_state = rng_state
            .wrapping_mul(1_664_525)
            .wrapping_add(1_013_904_223);
        let white = ((rng_state >> 8) as f32 / 8_388_608.0) - 1.0;
        lp_state = (lp_state + 0.06 * white) / 1.06;
        let rain = lp_state * 0.55;

        // Subtle warm drone harmonic bed (loop-safe frequencies)
        let drone = (t * TAU * 110.0).sin() * 0.06 + (t * TAU * 165.0).sin() * 0.035;

        // Soft periodic droplet pings
        let slot = (t / step_sec).floor() as usize;
        let local_t = t - (slot as f32) * step_sec;
        let freq = scale_hz[slot % scale_hz.len()];
        let env = (-local_t * 6.5).exp() * (local_t * 90.0).min(1.0);
        let chime = (local_t * TAU * freq).sin() * env * 0.14;

        // Short fade at loop boundary to avoid clicks
        let edge_in = (i as f32 / 220.0).min(1.0);
        let edge_out = ((num_samples - 1 - i) as f32 / 220.0).min(1.0);
        let fade = edge_in.min(edge_out);

        let sample = ((rain + drone + chime) * vol * fade).clamp(-0.98, 0.98);
        let pcm = (sample * i16::MAX as f32) as i16;
        buf.extend_from_slice(&pcm.to_le_bytes());
    }

    buf
}

#[derive(Default)]
pub struct NativeAudioPlayer {
    wav_buffer: Vec<u8>,
}

impl NativeAudioPlayer {
    pub fn play(&mut self, bpm: u16, volume: f32) {
        self.stop();
        if volume <= 0.001 {
            return;
        }
        self.wav_buffer = build_ambient_wav(bpm, volume);
        platform::play_wav_loop(&self.wav_buffer);
    }

    pub fn stop(&mut self) {
        platform::stop_playback();
    }
}

impl Drop for NativeAudioPlayer {
    fn drop(&mut self) {
        platform::stop_playback();
    }
}

#[cfg(target_os = "windows")]
mod platform {
    const SND_ASYNC: u32 = 0x0001;
    const SND_NODEFAULT: u32 = 0x0002;
    const SND_MEMORY: u32 = 0x0004;
    const SND_LOOP: u32 = 0x0008;

    #[link(name = "winmm")]
    unsafe extern "system" {
        fn PlaySoundW(psz_sound: *const u16, hmod: usize, fdw_sound: u32) -> i32;
    }

    pub fn play_wav_loop(wav: &[u8]) {
        if wav.len() < 44 {
            return;
        }
        // SAFETY: `wav` lives inside `NativeAudioPlayer::wav_buffer` until
        // replaced or stopped in `stop()` / `Drop` before the buffer is freed.
        unsafe {
            let _ = PlaySoundW(
                wav.as_ptr().cast::<u16>(),
                0,
                SND_MEMORY | SND_ASYNC | SND_LOOP | SND_NODEFAULT,
            );
        }
    }

    pub fn stop_playback() {
        // SAFETY: Passing NULL stops any currently playing async sound.
        unsafe {
            let _ = PlaySoundW(std::ptr::null(), 0, 0);
        }
    }
}

#[cfg(not(target_os = "windows"))]
mod platform {
    pub fn play_wav_loop(_wav: &[u8]) {}
    pub fn stop_playback() {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn generates_valid_riff_wav() {
        let wav = build_ambient_wav(124, 0.5);
        assert_eq!(&wav[0..4], b"RIFF");
        assert_eq!(&wav[8..12], b"WAVE");
        assert_eq!(&wav[12..16], b"fmt ");
        assert_eq!(&wav[36..40], b"data");
        assert_eq!(wav.len(), 44 + (SAMPLE_RATE * LOOP_SECONDS * 2) as usize);
    }
}
