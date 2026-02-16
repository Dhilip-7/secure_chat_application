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
     * Initialize cryptography - Generate or restore ECDH key pair
     * @param {string} username - Username for key storage
     * @param {string} password - Password for key storage identifier
     */
    async initialize(username = null, password = null) {
        try {
            // Try to restore keys from localStorage if username/password provided
            if (username && password) {
                console.log('🔐 Checking for saved encryption keys...');

                const storageKey = await this.getStorageKey(username, password);
                const savedKeys = localStorage.getItem(storageKey);

                if (savedKeys) {
                    try {
                        const keyData = JSON.parse(savedKeys);

                        // Import saved private key
                        const privateKey = await window.crypto.subtle.importKey(
                            'jwk',
                            keyData.privateKey,
                            {
                                name: 'ECDH',
                                namedCurve: 'P-256'
                            },
                            true,
                            ['deriveKey', 'deriveBits']
                        );

                        // Import saved public key
                        const publicKey = await window.crypto.subtle.importKey(
                            'jwk',
                            keyData.publicKey,
                            {
                                name: 'ECDH',
                                namedCurve: 'P-256'
                            },
                            true,
                            []
                        );

                        this.keyPair = { privateKey, publicKey };
                        console.log('✅ Restored saved encryption  keys - old messages will decrypt!');
                        return true;
                    } catch (error) {
                        console.log('⚠️ Could not restore saved keys, generating new ones');
                    }
                }
            }

            // Generate new ECDH key pair
            console.log('🔐 Generating new ECDH key pair...');
            this.keyPair = await window.crypto.subtle.generateKey(
                {
                    name: 'ECDH',
                    namedCurve: 'P-256'
                },
                true,  // extractable (needed to save to localStorage)
                ['deriveKey', 'deriveBits']
            );

            // Save keys to localStorage if username/password provided
            if (username && password) {
                try {
                    const storageKey = await this.getStorageKey(username, password);

                    // Export keys to JWK format
                    const privateKeyJwk = await window.crypto.subtle.exportKey('jwk', this.keyPair.privateKey);
                    const publicKeyJwk = await window.crypto.subtle.exportKey('jwk', this.keyPair.publicKey);

                    // Save to localStorage
                    localStorage.setItem(storageKey, JSON.stringify({
                        privateKey: privateKeyJwk,
                        publicKey: publicKeyJwk
                    }));

                    console.log('💾 Encryption keys saved for future logins');
                } catch (error) {
                    console.log('⚠️ Could not save keys (will generate new ones next time)');
                }
            }

            console.log('✅ Key pair ready');
            return true;
        } catch (error) {
            console.error('❌ Key initialization failed:', error);
            return false;
        }
    }

    /**
     * Get localStorage key for this user's encryption keys
     */
    async getStorageKey(username, password) {
        const identifier = `${username}:${password}`;
        const hash = await this.hashPassword(identifier);
        return `sc_chat_keys_${hash.substring(0, 16)}`;
    }

    /**
     * Clear saved keys (for logout/reset)
     */
    async clearSavedKeys(username, password) {
        if (username && password) {
            const storageKey = await this.getStorageKey(username, password);
            localStorage.removeItem(storageKey);
            console.log('🗑️ Cleared saved encryption keys');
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
}

// Export for use in app.js
window.CryptoManager = CryptoManager;

console.log('✅ Cryptography module loaded');
