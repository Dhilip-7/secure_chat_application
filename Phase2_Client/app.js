/* ========================================
   PHASE 2: SC CHAT - CLIENT APPLICATION
   End-to-End Encrypted Communication
   ======================================== */

// ==========================================
// CONFIGURATION
// ==========================================

// 🔧 CHANGE THIS to your server's IP address  
const SERVER_IP = '192.168.0.159'; // Your server's actual IP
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
let crypto = new CryptoManager();
// Note: crypto.initialize() will be called with username/password during login/signup
console.log('✅ Crypto manager created (will initialize on login)');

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

async function handleLogin(e) {
    e.preventDefault();

    const username = loginUsername.value.trim();
    const password = loginPassword.value;

    if (!username || !password) {
        alert('Please fill in all fields');
        return;
    }

    // Initialize crypto with username/password for key persistence
    crypto = new CryptoManager();
    await crypto.initialize(username, password);
    console.log('✅ Crypto initialized with key persistence');

    // Hash password
    const passwordHash = await crypto.hashPassword(password);

    // Export public key
    const publicKey = await crypto.exportPublicKey();

    // Connect and authenticate
    currentUser = username;
    connectToServer('login', { username, passwordHash, publicKey });
}

// ==========================================
// AUTHENTICATION
// ==========================================

async function handleSignup(e) {
    e.preventDefault();
    console.log('🎯 Signup form submitted');

    const username = signupUsername.value.trim();
    const password = signupPassword.value;
    const confirm = signupConfirm.value;

    console.log('📝 Form values:', { username, passwordLength: password.length, confirmMatch: password === confirm });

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

    console.log('✅ Validation passed');

    // Initialize crypto with username/password for key persistence
    crypto = new CryptoManager();
    await crypto.initialize(username, password);
    console.log('✅ Crypto initialized with key persistence');

    console.log('🔐 Hashing password...');
    // Hash password
    const passwordHash = await crypto.hashPassword(password);
    console.log('✅ Password hashed');

    console.log('🔑 Exporting public key...');
    // Export public key
    const publicKey = await crypto.exportPublicKey();
    console.log('✅ Public key exported:', publicKey.substring(0, 50) + '...');

    // Connect and register
    currentUser = username;
    console.log('🔌 Connecting to server:', WS_URL);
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
    console.log(`📤 Auth type: ${authType}`);

    try {
        ws = new WebSocket(WS_URL);
        console.log('⏳ WebSocket created, waiting for connection...');
    } catch (error) {
        console.error('❌ Failed to create WebSocket:', error);
        alert('Failed to connect: ' + error.message);
        return;
    }

    ws.onopen = () => {
        console.log('✅ Connected to server');

        // Send authentication message
        const authMsg = {
            type: authType,
            ...credentials,
            timestamp: new Date().toISOString()
        };

        console.log('📤 Sending auth message:', { type: authType, username: credentials.username });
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
            console.log('👥 Received users list:', message.users.length, 'users');
            console.log('Users:', message.users);
            updateOnlineUsers(message.users);

            // Import public keys
            for (const user of message.users) {
                if (user.username !== currentUser && user.publicKey) {
                    await crypto.importPublicKey(user.publicKey, user.username);
                    console.log(`🔑 Imported public key for ${user.username}`);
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
            ws.send(JSON.stringify({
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
            const decrypted = await crypto.decryptMessage(message.content, message.sender);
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

        case 'message_history':
            // Received message history
            console.log('📜 Received message history:', message.messages.length, 'messages');
            displayMessageHistory(message.messages, message.otherUser);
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

    // Create message object with encrypted content
    const message = {
        type: 'encrypted_message',
        recipient: selectedRecipient,
        content: encrypted,  // 🔒 ENCRYPTED!
        timestamp: new Date().toISOString()
    };

    // Send to server
    ws.send(JSON.stringify(message));
    console.log('📤 Sent encrypted message');

    // Display in UI (decrypted for own view)
    displayMessage(currentUser, content, true, message.timestamp);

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
    console.log('🔄 Updating online users display, received:', users);
    onlineUsers = new Set(users.filter(u => u.username !== currentUser).map(u => u.username));
    userCount.textContent = onlineUsers.size;
    console.log(`👤 Online users (excluding self): ${onlineUsers.size}`, Array.from(onlineUsers));

    usersList.innerHTML = '';

    if (onlineUsers.size === 0) {
        usersList.innerHTML = `
            <li style="padding: 20px; text-align: center; color: var(--text-tertiary);">
                No other users online
            </li>
        `;
        console.log('ℹ️ No other users online');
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

    console.log(`✅ Added ${onlineUsers.size} users to sidebar`);

    // 📱 Mobile UX Improvement: Auto-open sidebar if on mobile and not currently chatting
    if (window.innerWidth <= 768 && !selectedRecipient && onlineUsers.size > 0) {
        console.log('📱 Mobile: Auto-opening sidebar to show online users');
        usersSidebar.classList.add('active');

        // Add pulse animation to button to draw attention
        onlineUsersBtn.classList.add('pulse-animation');
        setTimeout(() => onlineUsersBtn.classList.remove('pulse-animation'), 2000);
    }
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
            🔒 Secure chat with ${escapeHtml(username)} - End-to-end encrypted<br>
            <small>📖 Loading message history...</small>
        </div>
    `;

    // 📜 Request message history
    requestMessageHistory(username);
}

function requestMessageHistory(otherUser) {
    if (!ws || !currentUser) return;

    console.log(`📬 Requesting message history with ${otherUser}`);
    ws.send(JSON.stringify({
        type: 'request_history',
        otherUser: otherUser
    }));
}

async function displayMessageHistory(messages, otherUser) {
    if (selectedRecipient !== otherUser) {
        console.log('🚫 Ignoring history for non-selected user');
        return;
    }

    // Clear container
    messagesContainer.innerHTML = '';

    if (messages.length === 0) {
        messagesContainer.innerHTML = `
            <div style="text-align: center; padding: 20px; color: var(--text-tertiary); font-size: 0.875rem;">
                🔒 Secure chat with ${escapeHtml(otherUser)} - End-to-end encrypted<br>
                <small>No previous messages</small>
            </div>
        `;
        return;
    }

    console.log(`📜 Decrypting and displaying ${messages.length} messages`);

    let decryptedCount = 0;
    let failedCount = 0;

    // Display all messages
    for (const msg of messages) {
        try {
            // IMPORTANT: Always use otherUser for shared key lookup
            // The shared key is stored under the other user's name,
            // regardless of who sent the message
            const decrypted = await crypto.decryptMessage(msg.content, otherUser);
            const isSent = msg.sender === currentUser;
            displayMessage(msg.sender, decrypted, isSent, msg.timestamp);
            decryptedCount++;
        } catch (error) {
            console.warn('⚠️ Could not decrypt old message, skipping:', error.message);
            failedCount++;
            // Silently skip unrecoverable messages instead of showing error
        }
    }

    if (decryptedCount === 0 && failedCount > 0) {
        messagesContainer.innerHTML = `
            <div style="text-align: center; padding: 20px; color: var(--text-tertiary); font-size: 0.875rem;">
                🔒 Secure chat with ${escapeHtml(otherUser)} - End-to-end encrypted<br>
                <small>⚠️ ${failedCount} old messages could not be decrypted (keys changed)</small>
            </div>
        `;
    }

    console.log(`✅ History: ${decryptedCount} decrypted, ${failedCount} skipped`);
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
║   SC CHAT - PHASE 2                    ║
║   End-to-End Encrypted                 ║
║   🔒 AES-256-GCM + ECDH                ║
╚════════════════════════════════════════╝

Server: ${WS_URL}
Encryption: Enabled
Change SERVER_IP in app.js to match your server
`);
