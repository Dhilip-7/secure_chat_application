/* ========================================
   PHASE 2: CRYPTOGRAPHY MODULE
   AES-256-GCM Encryption + ECDH Key Exchange
   ======================================== */

class CryptoManager {
    constructor() {
        this.keyPair = null;              // ECDH key pair (public + private)
        this.sharedSecrets = new Map();   // Map of username -> shared AES key
        this.publicKeys = new Map();      // Map of username -> their public key
    }

    /**
     * Initialize cryptography - Generate ECDH key pair
     */
    async initialize() {
        try {
            console.log('🔐 Generating ECDH key pair...');

            // Generate ECDH key pair using P-256 curve
            this.keyPair = await window.crypto.subtle.generateKey(
                {
                    name: 'ECDH',
                    namedCurve: 'P-256'
                },
                true,  // extractable
                ['deriveKey', 'deriveBits']
            );

            console.log('✅ Key pair generated successfully');
            return true;
        } catch (error) {
            console.error('❌ Key generation failed:', error);
            return false;
        }
    }

    /**
     * Export public key to send to other users
     */
    async exportPublicKey() {
        try {
            const exported = await window.crypto.subtle.exportKey(
                'raw',
                this.keyPair.publicKey
            );

            // Convert to base64 for transmission
            const base64 = this.arrayBufferToBase64(exported);
            return base64;
        } catch (error) {
            console.error('❌ Public key export failed:', error);
            return null;
        }
    }

    /**
     * Import another user's public key
     */
    async importPublicKey(base64Key, username) {
        try {
            const arrayBuffer = this.base64ToArrayBuffer(base64Key);

            const publicKey = await window.crypto.subtle.importKey(
                'raw',
                arrayBuffer,
                {
                    name: 'ECDH',
                    namedCurve: 'P-256'
                },
                true,
                []
            );

            this.publicKeys.set(username, publicKey);
            console.log(`✅ Imported public key for ${username}`);
            return true;
        } catch (error) {
            console.error(`❌ Failed to import public key for ${username}:`, error);
            return false;
        }
    }

    /**
     * Derive shared AES key from ECDH
     */
    async deriveSharedKey(username) {
        try {
            const theirPublicKey = this.publicKeys.get(username);

            if (!theirPublicKey) {
                throw new Error('Public key not found for user');
            }

            console.log(`🔄 Deriving shared key with ${username}...`);

            // Derive shared secret using ECDH
            const sharedKey = await window.crypto.subtle.deriveKey(
                {
                    name: 'ECDH',
                    public: theirPublicKey
                },
                this.keyPair.privateKey,
                {
                    name: 'AES-GCM',
                    length: 256
                },
                false,  // not extractable for security
                ['encrypt', 'decrypt']
            );

            this.sharedSecrets.set(username, sharedKey);
            console.log(`✅ Shared key derived for ${username}`);
            return true;
        } catch (error) {
            console.error(`❌ Key derivation failed for ${username}:`, error);
            return false;
        }
    }

    /**
     * Encrypt a message using AES-256-GCM
     */
    async encryptMessage(message, username) {
        try {
            const sharedKey = this.sharedSecrets.get(username);

            if (!sharedKey) {
                throw new Error('No shared key found for user');
            }

            // Generate random IV (12 bytes for GCM)
            const iv = window.crypto.getRandomValues(new Uint8Array(12));

            // Encode message
            const encoder = new TextEncoder();
            const data = encoder.encode(message);

            // Encrypt
            const ciphertext = await window.crypto.subtle.encrypt(
                {
                    name: 'AES-GCM',
                    iv: iv
                },
                sharedKey,
                data
            );

            // Combine IV + ciphertext
            const combined = new Uint8Array(iv.length + ciphertext.byteLength);
            combined.set(iv, 0);
            combined.set(new Uint8Array(ciphertext), iv.length);

            // Convert to base64
            const encrypted = this.arrayBufferToBase64(combined.buffer);

            console.log(`🔒 Message encrypted for ${username} (${encrypted.length} chars)`);
            return encrypted;
        } catch (error) {
            console.error('❌ Encryption failed:', error);
            return null;
        }
    }

    /**
     * Decrypt a message using AES-256-GCM
     */
    async decryptMessage(encryptedBase64, username) {
        try {
            const sharedKey = this.sharedSecrets.get(username);

            if (!sharedKey) {
                throw new Error('No shared key found for user');
            }

            // Convert from base64
            const combined = this.base64ToArrayBuffer(encryptedBase64);

            // Extract IV (first 12 bytes) and ciphertext
            const iv = combined.slice(0, 12);
            const ciphertext = combined.slice(12);

            // Decrypt
            const decrypted = await window.crypto.subtle.decrypt(
                {
                    name: 'AES-GCM',
                    iv: iv
                },
                sharedKey,
                ciphertext
            );

            // Decode message
            const decoder = new TextDecoder();
            const message = decoder.decode(decrypted);

            console.log(`🔓 Message decrypted from ${username}`);
            return message;
        } catch (error) {
            console.error('❌ Decryption failed:', error);
            return '[Decryption Error]';
        }
    }

    /**
     * Hash password using SHA-256
     */
    async hashPassword(password) {
        const encoder = new TextEncoder();
        const data = encoder.encode(password);
        const hash = await window.crypto.subtle.digest('SHA-256', data);
        return this.arrayBufferToBase64(hash);
    }

    /**
     * Utility: ArrayBuffer to Base64
     */
    arrayBufferToBase64(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return window.btoa(binary);
    }

    /**
     * Utility: Base64 to ArrayBuffer
     */
    base64ToArrayBuffer(base64) {
        const binary = window.atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes.buffer;
    }

    /**
     * Check if we have a shared key with a user
     */
    hasSharedKey(username) {
        return this.sharedSecrets.has(username);
    }

    /**
     * Get verification fingerprint for debugging
     */
    async getKeyFingerprint() {
        const publicKeyRaw = await this.exportPublicKey();
        const hash = await this.hashPassword(publicKeyRaw);
        return hash.substring(0, 16); // First 16 chars
    }

    // ========================================
    // PHASE 3: TRAFFIC SHAPING & PADDING
    // ========================================

    /**
     * Pad message to fixed bucket size
     */
    padMessage(encrypted) {
        const BUCKETS = [512, 1024, 4096, 8192]; // Bucket sizes in bytes

        // Find appropriate bucket
        const bucket = BUCKETS.find(b => b >= encrypted.length) || 8192;

        // Calculate padding needed
        const paddingLength = bucket - encrypted.length - 4; // 4 bytes for length header

        if (paddingLength <= 0) {
            // Message too large, use as-is (or next bucket)
            return JSON.stringify({
                length: encrypted.length,
                data: encrypted,
                padding: ''
            });
        }

        // Generate random padding
        const padding = Array(paddingLength)
            .fill(0)
            .map(() => Math.random().toString(36).charAt(2))
            .join('');

        // Create padded message
        const paddedMessage = JSON.stringify({
            length: encrypted.length,
            data: encrypted,
            padding: padding
        });

        return paddedMessage;
    }

    /**
     * Remove padding from message
     */
    unpadMessage(paddedMessage) {
        try {
            const parsed = JSON.parse(paddedMessage);
            return parsed.data;
        } catch (e) {
            // Fallback: treat as non-padded
            return paddedMessage;
        }
    }

    /**
     * Generate random delay (100ms - 1000ms)
     */
    getRandomDelay() {
        return Math.floor(Math.random() * 900) + 100; // 100-1000ms
    }

    /**
     * Generate dummy encrypted message
     */
    async generateDummyMessage() {
        const randomLength = Math.floor(Math.random() * 100) + 50;
        const randomData = Array(randomLength)
            .fill(0)
            .map(() => Math.random().toString(36).charAt(2))
            .join('');

        return this.arrayBufferToBase64(new TextEncoder().encode(randomData).buffer);
    }
}

// Export for use in app.js
window.CryptoManager = CryptoManager;

console.log('✅ Cryptography module loaded (Phase 3: Traffic Shaping Enabled)');
