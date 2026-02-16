/* ========================================
   PHASE 2: SC CHAT - CLIENT APPLICATION
   End-to-End Encrypted Communication
   ======================================== */

// ==========================================
// CONFIGURATION
// ==========================================

// 🔧 CHANGE THIS to your server's IP address
const SERVER_IP = '192.168.1.159'; // Example: Your laptop's local IP
const SERVER_PORT = 8765;
const WS_URL = `ws://${SERVER_IP}:${SERVER_PORT}`;

// ==========================================
// STATE MANAGEMENT
// ==========================================

let ws = null;
let currentUser = null;
let selectedRecipient = null;
let onlineUsers = new Set();
let typingTimeout = null;
let crypto = null; // CryptoManager instance
let heartbeatInterval = null; // Dummy traffic heartbeat
let messageQueue = []; // Queue for delayed messages

// ==========================================
// DOM ELEMENTS
// ==========================================

// Screens
const authScreen = document.getElementById('authScreen');
const chatScreen = document.getElementById('chatScreen');

// Auth
const loginForm = document.getElementById('loginForm');
const signupForm = document.getElementById('signupForm');
const tabBtns = document.querySelectorAll('.tab-btn');

// Login inputs
const loginUsername = document.getElementById('loginUsername');
const loginPassword = document.getElementById('loginPassword');

// Signup inputs
const signupUsername = document.getElementById('signupUsername');
const signupPassword = document.getElementById('signupPassword');
const signupConfirm = document.getElementById('signupConfirm');

// Chat Header
const recipientAvatar = document.getElementById('recipientAvatar');
const recipientName = document.getElementById('recipientName');
const recipientStatus = document.getElementById('recipientStatus');
const encryptionStatus = document.getElementById('encryptionStatus');
const userCount = document.getElementById('userCount');
const onlineUsersBtn = document.getElementById('onlineUsersBtn');
const logoutBtn = document.getElementById('logoutBtn');

// Messages
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const typingIndicator = document.getElementById('typingIndicator');
const typingUsername = document.getElementById('typingUsername');
const keyExchangeNotif = document.getElementById('keyExchangeNotif');
const keyExchangeText = document.getElementById('keyExchangeText');

// Sidebar
const usersSidebar = document.getElementById('usersSidebar');
const closeSidebar = document.getElementById('closeSidebar');
const usersList = document.getElementById('usersList');

// ==========================================
// EVENT LISTENERS
// ==========================================

// Tab switching
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Forms
loginForm.addEventListener('submit', handleLogin);
signupForm.addEventListener('submit', handleSignup);

// Chat
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});
messageInput.addEventListener('input', handleTyping);
onlineUsersBtn.addEventListener('click', () => usersSidebar.classList.add('active'));
closeSidebar.addEventListener('click', () => usersSidebar.classList.remove('active'));
logoutBtn.addEventListener('click', handleLogout);

// ==========================================
// INITIALIZATION
// ==========================================

async function init() {
    console.log('🚀 Initializing Phase 2 Client...');

    // Initialize crypto manager
    crypto = new CryptoManager();
    await crypto.initialize();

    console.log('✅ Client initialized');
}

// Call init on load
init();

// ==========================================
// TAB SWITCHING
// ==========================================

function switchTab(tab) {
    // Update tab buttons
    tabBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
    });

    // Update forms
    loginForm.classList.toggle('active', tab === 'login');
    signupForm.classList.toggle('active', tab === 'signup');
}

// ==========================================
// AUTHENTICATION
// ==========================================

async function handleSignup(e) {
    e.preventDefault();

    const username = signupUsername.value.trim();
    const password = signupPassword.value;
    const confirm = signupConfirm.value;

    if (!username || !password) {
        alert('Please fill in all fields');
        return;
    }

    if (password !== confirm) {
        alert('Passwords do not match');
        return;
    }

    if (password.length < 6) {
        alert('Password must be at least 6 characters');
        return;
    }

    // Hash password
    const passwordHash = await crypto.hashPassword(password);

    // Export public key
    const publicKey = await crypto.exportPublicKey();

    // Connect and register
    currentUser = username;
    connectToServer('signup', { username, passwordHash, publicKey });
}

async function handleLogin(e) {
    e.preventDefault();

    const username = loginUsername.value.trim();
    const password = loginPassword.value;

    if (!username || !password) {
        alert('Please fill in all fields');
        return;
    }

    // Hash password
    const passwordHash = await crypto.hashPassword(password);

    // Export public key
    const publicKey = await crypto.exportPublicKey();

    // Connect and login
    currentUser = username;
    connectToServer('login', { username, passwordHash, publicKey });
}

// ==========================================
// CONNECTION
// ==========================================

function connectToServer(authType, credentials) {
    console.log(`🔌 Connecting to server: ${WS_URL}`);

    ws = new WebSocket(WS_URL);

    ws.onopen = () => {
        console.log('✅ Connected to server');

        // Send authentication message
        const authMsg = {
            type: authType,
            ...credentials,
            timestamp: new Date().toISOString()
        };

        ws.send(JSON.stringify(authMsg));
        console.log(`📤 ${authType} request sent`);
    };

    ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        console.log('📥 Received:', message);
        handleServerMessage(message);
    };

    ws.onerror = (error) => {
        console.error('❌ WebSocket error:', error);
        alert('Failed to connect to server. Check if server is running and IP is correct.');
    };

    ws.onclose = () => {
        console.log('🔌 Disconnected from server');
        if (chatScreen.classList.contains('active')) {
            alert('Connection lost. Please reconnect.');
            handleLogout();
        }
    };
}

// ==========================================
// MESSAGE HANDLING
// ==========================================

async function handleServerMessage(message) {
    switch (message.type) {
        case 'auth_success':
            // Successfully authenticated
            authScreen.classList.remove('active');
            chatScreen.classList.add('active');
            showSystemMessage('✅ Logged in successfully - All messages encrypted');
            break;

        case 'users_list':
            // Update online users and their public keys
            updateOnlineUsers(message.users);

            // Import public keys
            for (const user of message.users) {
                if (user.username !== currentUser && user.publicKey) {
                    await crypto.importPublicKey(user.publicKey, user.username);
                }
            }
            break;

        case 'user_joined':
            // New user joined
            onlineUsers.add(message.username);
            updateOnlineUsers(Array.from(onlineUsers).map(u => ({ username: u })));
            showSystemMessage(`${message.username} joined the chat`);

            // Import their public key
            if (message.publicKey) {
                await crypto.importPublicKey(message.publicKey, message.username);
            }
            break;

        case 'user_left':
            // User left
            onlineUsers.delete(message.username);
            updateOnlineUsers(Array.from(onlineUsers).map(u => ({ username: u })));
            showSystemMessage(`${message.username} left the chat`);

            // If chatting with this user, update status
            if (selectedRecipient === message.username) {
                recipientStatus.textContent = 'Offline';
                recipientStatus.classList.remove('online');
                encryptionStatus.style.display = 'none';
            }
            break;

        case 'key_exchange_request':
            // Someone requested our public key
            const ourPublicKey = await crypto.exportPublicKey();
            ws.send(JSON.dumps({
                type: 'key_exchange_response',
                recipient: message.sender,
                publicKey: ourPublicKey
            }));
            break;

        case 'key_exchange_response':
            // Received public key from another user
            await crypto.importPublicKey(message.publicKey, message.sender);
            await crypto.deriveSharedKey(message.sender);

            // Hide key exchange notification
            keyExchangeNotif.style.display = 'none';

            // Show encryption status
            if (message.sender === selectedRecipient) {
                encryptionStatus.style.display = 'flex';
            }

            showSystemMessage(`🔒 Secure connection established with ${message.sender}`);
            break;

        case 'encrypted_message':
            // Received encrypted message
            // 🎯 PHASE 3: Remove padding first
            const unpadded = crypto.unpadMessage(message.content);
            const decrypted = await crypto.decryptMessage(unpadded, message.sender);

            // Check if it's a dummy message
            if (message.isDummy) {
                console.log('🔄 Received dummy message (discarded)');
                break;
            }

            displayMessage(message.sender, decrypted, false, message.timestamp);

            // Hide typing indicator
            if (message.sender === selectedRecipient) {
                hideTypingIndicator();
            }
            break;

        case 'typing':
            if (message.username === selectedRecipient) {
                showTypingIndicator(message.username);
            }
            break;

        case 'stop_typing':
            if (message.username === selectedRecipient) {
                hideTypingIndicator();
            }
            break;

        case 'error':
            alert('Error: ' + message.message);
            if (message.message.includes('Invalid credentials') || message.message.includes('not found')) {
                // Disconnect and show login screen
                handleLogout();
            }
            break;
    }
}

async function sendMessage() {
    const content = messageInput.value.trim();

    if (!content || !selectedRecipient) return;

    // Check if we have a shared key
    if (!crypto.hasSharedKey(selectedRecipient)) {
        alert('Encryption keys not yet exchanged. Please wait...');
        return;
    }

    // Encrypt message
    const encrypted = await crypto.encryptMessage(content, selectedRecipient);

    if (!encrypted) {
        alert('Encryption failed');
        return;
    }

    // 🎯 PHASE 3: Apply padding
    const padded = crypto.padMessage(encrypted);

    // 🎯 PHASE 3: Add random delay before sending
    const delay = crypto.getRandomDelay();

    setTimeout(async () => {
        // Create message object with padded encrypted content
        const message = {
            type: 'encrypted_message',
            recipient: selectedRecipient,
            content: padded,  // 🔒 ENCRYPTED + PADDED!
            timestamp: new Date().toISOString()
        };

        // Send to server
        ws.send(JSON.stringify(message));
        console.log(`📤 Sent padded message (${padded.length} bytes) after ${delay}ms delay`);
    }, delay);

    // Display in UI immediately (decrypted for own view)
    displayMessage(currentUser, content, true, new Date().toISOString());

    // Clear input
    messageInput.value = '';

    // Stop typing indicator
    sendTypingStatus(false);
}

function displayMessage(sender, content, isSent, timestamp) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;

    const time = new Date(timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
    });

    messageDiv.innerHTML = `
        <div class="message-bubble">
            ${!isSent ? `<div class="message-sender">${sender}</div>` : ''}
            <div class="message-text">${escapeHtml(content)}</div>
            <div class="message-time">
                ${time}
                ${isSent ? ' <span class="encrypted-badge">🔒</span>' : ''}
            </div>
        </div>
    `;

    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    // Remove welcome message if exists
    const welcomeMsg = messagesContainer.querySelector('.welcome-message');
    if (welcomeMsg) welcomeMsg.remove();
}

function showSystemMessage(text) {
    const systemDiv = document.createElement('div');
    systemDiv.style.textAlign = 'center';
    systemDiv.style.padding = '8px';
    systemDiv.style.fontSize = '0.875rem';
    systemDiv.style.color = 'var(--text-tertiary)';
    systemDiv.textContent = text;

    messagesContainer.appendChild(systemDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// ==========================================
// TYPING INDICATOR
// ==========================================

function handleTyping() {
    if (!selectedRecipient) return;

    sendTypingStatus(true);

    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        sendTypingStatus(false);
    }, 2000);
}

function sendTypingStatus(isTyping) {
    if (!ws || !selectedRecipient) return;

    ws.send(JSON.stringify({
        type: isTyping ? 'typing' : 'stop_typing',
        recipient: selectedRecipient
    }));
}

function showTypingIndicator(username) {
    typingUsername.textContent = username;
    typingIndicator.style.display = 'flex';
}

function hideTypingIndicator() {
    typingIndicator.style.display = 'none';
}

// ==========================================
// USERS MANAGEMENT
// ==========================================

function updateOnlineUsers(users) {
    onlineUsers = new Set(users.filter(u => u.username !== currentUser).map(u => u.username));
    userCount.textContent = onlineUsers.size;

    usersList.innerHTML = '';

    if (onlineUsers.size === 0) {
        usersList.innerHTML = `
            <li style="padding: 20px; text-align: center; color: var(--text-tertiary);">
                No other users online
            </li>
        `;
        return;
    }

    onlineUsers.forEach(username => {
        const li = document.createElement('li');
        li.className = 'user-item';
        if (username === selectedRecipient) {
            li.classList.add('active');
        }

        li.innerHTML = `
            <div class="user-item-avatar">👤</div>
            <div class="user-item-info">
                <div class="user-item-name">${escapeHtml(username)}</div>
                <div class="user-item-status online">Online</div>
            </div>
        `;

        li.addEventListener('click', () => selectUser(username));
        usersList.appendChild(li);
    });
}

async function selectUser(username) {
    selectedRecipient = username;

    // Update header
    recipientName.textContent = username;
    recipientStatus.textContent = 'Online';
    recipientStatus.classList.add('online');

    // Check if we need to exchange keys
    if (!crypto.hasSharedKey(username)) {
        // Show key exchange notification
        keyExchangeNotif.style.display = 'flex';
        keyExchangeText.textContent = `Exchanging keys with ${username}...`;

        // Request their public key and derive shared secret
        await crypto.deriveSharedKey(username);

        // Hide notification
        keyExchangeNotif.style.display = 'none';

        console.log(`✅ Key exchange completed with ${username}`);
    }

    // Show encryption badge
    encryptionStatus.style.display = 'flex';

    // 🎯 PHASE 3: Start dummy traffic heartbeat
    startHeartbeat();

    // Enable message input
    messageInput.disabled = false;
    sendBtn.disabled = false;
    messageInput.placeholder = `Message ${username}...`;
    messageInput.focus();

    // Close sidebar on mobile
    if (window.innerWidth <= 768) {
        usersSidebar.classList.remove('active');
    }

    // Update active state
    document.querySelectorAll('.user-item').forEach(item => {
        item.classList.remove('active');
    });
    event.target.closest('.user-item')?.classList.add('active');

    // Clear messages
    messagesContainer.innerHTML = `
        <div style="text-align: center; padding: 20px; color: var(--text-tertiary); font-size: 0.875rem;">
            🔒 Secure chat with ${escapeHtml(username)} - Traffic obfuscation enabled
        </div>
    `;
}

// ==========================================
// LOGOUT
// ==========================================

function handleLogout() {
    if (ws) {
        ws.close();
    }

    // Reset state
    currentUser = null;
    selectedRecipient = null;
    onlineUsers.clear();
    crypto = new CryptoManager();
    crypto.initialize();

    // Reset UI
    chatScreen.classList.remove('active');
    authScreen.classList.add('active');
    loginUsername.value = '';
    loginPassword.value = '';
    signupUsername.value = '';
    signupPassword.value = '';
    signupConfirm.value = '';
    messagesContainer.innerHTML = '';
    messageInput.disabled = true;
    sendBtn.disabled = true;
    usersSidebar.classList.remove('active');
    encryptionStatus.style.display = 'none';
}

// ==========================================
// UTILITIES
// ==========================================

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==========================================
// STARTUP
// ==========================================

console.log(`
╔════════════════════════════════════════╗
║   SC CHAT - PHASE 3                    ║
║   Metadata Protection                  ║
║   🔒 E2E + Padding + Dummy Traffic     ║
╚════════════════════════════════════════╝

Server: ${WS_URL}
Encryption: AES-256-GCM + ECDH
Traffic Shaping: Enabled
Temporal Obfuscation: Enabled
Change SERVER_IP in app.js to match your server
`);

// ==========================================
// PHASE 3: DUMMY TRAFFIC & HEARTBEAT
// ==========================================

function startHeartbeat() {
    // Stop existing heartbeat
    if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
    }

    // Send dummy message every 5-10 seconds
    heartbeatInterval = setInterval(async () => {
        if (!selectedRecipient || !crypto.hasSharedKey(selectedRecipient)) {
            return;
        }

        // Generate dummy encrypted data
        const dummyData = await crypto.generateDummyMessage();
        const padded = crypto.padMessage(dummyData);

        // Send dummy message
        const dummyMessage = {
            type: 'encrypted_message',
            recipient: selectedRecipient,
            content: padded,
            isDummy: true,
            timestamp: new Date().toISOString()
        };

        ws.send(JSON.stringify(dummyMessage));
        console.log('🔄 Sent dummy heartbeat message');
    }, Math.random() * 5000 + 5000); // Random 5-10 seconds
}

function stopHeartbeat() {
    if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
    }
}
