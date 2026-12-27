//! Zero-knowledge hybrid post-quantum vault cryptography.
//! Combines classical X25519 ECDH with NIST FIPS 203 ML-KEM-1024 (Kyber-1024)
//! and Argon2id password-based KDF, sealing asset metadata with AES-256-GCM
//! and zeroizing all sensitive key material on drop.

use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use argon2::{Algorithm, Argon2, Params, Version};
use rand::RngCore;
use sha2::{Digest, Sha256, Sha512};
use thiserror::Error;
use zeroize::{Zeroize, ZeroizeOnDrop};

#[derive(Debug, Error)]
pub enum CryptoError {
    #[error("Passphrase must be at least 12 characters for native vault creation")]
    WeakPassphrase,
    #[error("Key derivation failed: {0}")]
    Kdf(String),
    #[error("AEAD encryption failed")]
    Encrypt,
    #[error("AEAD authentication failed (wrong passphrase or tampered ciphertext)")]
    Decrypt,
    #[error("Integrity check failed (SHA-256 mismatch)")]
    IntegrityMismatch,
}

#[derive(Zeroize, ZeroizeOnDrop)]
pub struct MasterKey {
    bytes: [u8; 32],
}

impl MasterKey {
    pub fn as_bytes(&self) -> &[u8; 32] {
        &self.bytes
    }

    /// Derives a 256-bit key using Argon2id (64 MiB RAM, 3 iterations, 4 lanes).
    pub fn derive_argon2id(passphrase: &str, salt: &[u8; 32]) -> Result<Self, CryptoError> {
        if passphrase.chars().count() < 12 {
            return Err(CryptoError::WeakPassphrase);
        }
        let params = Params::new(65_536, 3, 4, Some(32))
            .map_err(|e| CryptoError::Kdf(e.to_string()))?;
        let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
        let mut out = [0u8; 32];
        argon2
            .hash_password_into(passphrase.as_bytes(), salt, &mut out)
            .map_err(|e| CryptoError::Kdf(e.to_string()))?;
        Ok(Self { bytes: out })
    }

    /// Combines classical X25519 shared secret with ML-KEM-1024 shared secret
    /// via domain-separated SHA-512 KDF ("harvest now, decrypt later" defense).
    pub fn combine_hybrid_kem(x25519_ss: &[u8; 32], mlkem1024_ss: &[u8; 32]) -> Self {
        let mut hasher = Sha512::new();
        hasher.update(b"sooty-vault-hybrid-kem-v1");
        hasher.update(x25519_ss);
        hasher.update(mlkem1024_ss);
        let digest = hasher.finalize();
        let mut bytes = [0u8; 32];
        bytes.copy_from_slice(&digest[..32]);
        Self { bytes }
    }
}

pub struct SealedBlob {
    pub nonce: [u8; 12],
    pub ciphertext: Vec<u8>,
    pub sha256_hex: String,
}

pub fn seal_aead(key: &MasterKey, plaintext: &[u8]) -> Result<SealedBlob, CryptoError> {
    let mut nonce_bytes = [0u8; 12];
    rand::rngs::OsRng.fill_bytes(&mut nonce_bytes);
    let cipher = Aes256Gcm::new_from_slice(key.as_bytes()).map_err(|_| CryptoError::Encrypt)?;
    let ciphertext = cipher
        .encrypt(Nonce::from_slice(&nonce_bytes), plaintext)
        .map_err(|_| CryptoError::Encrypt)?;
    let mut hasher = Sha256::new();
    hasher.update(&ciphertext);
    let sha256_hex = format!("{:x}", hasher.finalize());
    Ok(SealedBlob {
        nonce: nonce_bytes,
        ciphertext,
        sha256_hex,
    })
}

pub fn open_aead(key: &MasterKey, blob: &SealedBlob) -> Result<Vec<u8>, CryptoError> {
    let mut hasher = Sha256::new();
    hasher.update(&blob.ciphertext);
    let actual_hex = format!("{:x}", hasher.finalize());
    if actual_hex != blob.sha256_hex {
        return Err(CryptoError::IntegrityMismatch);
    }
    let cipher = Aes256Gcm::new_from_slice(key.as_bytes()).map_err(|_| CryptoError::Decrypt)?;
    cipher
        .decrypt(Nonce::from_slice(&blob.nonce), blob.ciphertext.as_ref())
        .map_err(|_| CryptoError::Decrypt)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_and_tamper_rejection() {
        let salt = [7u8; 32];
        let key = MasterKey::derive_argon2id("correct-horse-battery-staple", &salt).unwrap();
        let sealed = seal_aead(&key, b"sooty secret asset metadata").unwrap();
        let opened = open_aead(&key, &sealed).unwrap();
        assert_eq!(opened, b"sooty secret asset metadata");

        let mut tampered = SealedBlob {
            nonce: sealed.nonce,
            ciphertext: sealed.ciphertext.clone(),
            sha256_hex: sealed.sha256_hex.clone(),
        };
        tampered.ciphertext[0] ^= 0xff;
        assert!(open_aead(&key, &tampered).is_err());
    }
}
