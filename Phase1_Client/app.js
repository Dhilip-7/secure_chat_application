/* ========================================
   PHASE 1: SC CHAT - CLIENT APPLICATION
   Plain Text Communication (Vulnerable)
   ======================================== */

// ==========================================
// CONFIGURATION
// ==========================================

// 🔧 CHANGE THIS to your server's IP address
const SERVER_IP = '192.168.0.159'; // Example: Your laptop's local IP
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
const loginScreen = document.getElementById('loginScreen');
const chatScreen = document.getElementById('chatScreen');

// Login
const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');

// Chat Header
const recipientAvatar = document.getElementById('recipientAvatar');
const recipientName = document.getElementById('recipientName');
const recipientStatus = document.getElementById('recipientStatus');
const userCount = document.getElementById('userCount');
const onlineUsersBtn = document.getElementById('onlineUsersBtn');
const logoutBtn = document.getElementById('logoutBtn');

// Messages
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const typingIndicator = document.getElementById('typingIndicator');
const typingUsername = document.getElementById('typingUsername');

// Sidebar
const usersSidebar = document.getElementById('usersSidebar');
const closeSidebar = document.getElementById('closeSidebar');
const usersList = document.getElementById('usersList');

// ==========================================
// EVENT LISTENERS
// ==========================================

loginForm.addEventListener('submit', handleLogin);
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});
messageInput.addEventListener('input', handleTyping);
onlineUsersBtn.addEventListener('click', () => usersSidebar.classList.add('active'));
closeSidebar.addEventListener('click', () => usersSidebar.classList.remove('active'));
logoutBtn.addEventListener('click', handleLogout);

// ==========================================
// LOGIN & CONNECTION
// ==========================================

function handleLogin(e) {
    e.preventDefault();
    const username = usernameInput.value.trim();

    if (!username) {
        alert('Please enter a username');
        return;
    }

    currentUser = username;
    connectToServer();
}

function connectToServer() {
    console.log(`🔌 Connecting to server: ${WS_URL}`);

    ws = new WebSocket(WS_URL);

    ws.onopen = () => {
        console.log('✅ Connected to server');

        // Send registration message (PLAIN TEXT!)
        const registerMsg = {
            type: 'register',
            username: currentUser,
            timestamp: new Date().toISOString()
        };

        ws.send(JSON.stringify(registerMsg));
        console.log('📤 Registration sent:', registerMsg);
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

function handleServerMessage(message) {
    switch (message.type) {
        case 'registered':
            // Successfully registered
            loginScreen.classList.remove('active');
            chatScreen.classList.add('active');
            break;

        case 'users_list':
            // Update online users
            updateOnlineUsers(message.users);
            break;

        case 'user_joined':
            // New user joined
            onlineUsers.add(message.username);
            updateOnlineUsers(Array.from(onlineUsers));
            showSystemMessage(`${message.username} joined the chat`);
            break;

        case 'user_left':
            // User left
            onlineUsers.delete(message.username);
            updateOnlineUsers(Array.from(onlineUsers));
            showSystemMessage(`${message.username} left the chat`);

            // If chatting with this user, update status
            if (selectedRecipient === message.username) {
                recipientStatus.textContent = 'Offline';
                recipientStatus.classList.remove('online');
            }
            break;

        case 'message':
            // Received a message
            displayMessage(message.sender, message.content, false, message.timestamp);

            // Hide typing indicator if this user was typing
            if (message.sender === selectedRecipient) {
                hideTypingIndicator();
            }
            break;

        case 'typing':
            // User is typing
            if (message.username === selectedRecipient) {
                showTypingIndicator(message.username);
            }
            break;

        case 'stop_typing':
            // User stopped typing
            if (message.username === selectedRecipient) {
                hideTypingIndicator();
            }
            break;

        case 'error':
            // Server error
            alert('Error: ' + message.message);
            break;
    }
}

function sendMessage() {
    const content = messageInput.value.trim();

    if (!content || !selectedRecipient) return;

    // Create message object (PLAIN TEXT - NO ENCRYPTION!)
    const message = {
        type: 'message',
        recipient: selectedRecipient,
        content: content,  // ⚠️ PLAIN TEXT!
        timestamp: new Date().toISOString()
    };

    // Send to server
    ws.send(JSON.stringify(message));
    console.log('📤 Sent (PLAIN TEXT):', message);

    // Display in UI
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
            <div class="message-time">${time}</div>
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

    // Send typing status
    sendTypingStatus(true);

    // Clear previous timeout
    clearTimeout(typingTimeout);

    // Set timeout to stop typing after 2 seconds of inactivity
    typingTimeout = setTimeout(() => {
        sendTypingStatus(false);
    }, 2000);
}

function sendTypingStatus(isTyping) {
    if (!ws || !selectedRecipient) return;

    const message = {
        type: isTyping ? 'typing' : 'stop_typing',
        recipient: selectedRecipient
    };

    ws.send(JSON.stringify(message));
}

function showTypingIndicator(username) {
    typingUsername.textContent = username;
    typingIndicator.style.display = 'flex';
}

function hideTypingIndicator() {
    typingIndicator.style.display = 'none';
}

// ==========================================
// ONLINE USERS MANAGEMENT
// ==========================================

function updateOnlineUsers(users) {
    onlineUsers = new Set(users.filter(u => u !== currentUser));
    userCount.textContent = onlineUsers.size;

    // Update users list in sidebar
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

function selectUser(username) {
    selectedRecipient = username;

    // Update header
    recipientName.textContent = username;
    recipientStatus.textContent = 'Online';
    recipientStatus.classList.add('online');

    // Enable message input
    messageInput.disabled = false;
    sendBtn.disabled = false;
    messageInput.placeholder = `Message ${username}...`;
    messageInput.focus();

    // Close sidebar on mobile
    if (window.innerWidth <= 768) {
        usersSidebar.classList.remove('active');
    }

    // Update active state in users list
    document.querySelectorAll('.user-item').forEach(item => {
        item.classList.remove('active');
    });
    event.target.closest('.user-item')?.classList.add('active');

    // Clear messages (in a real app, you'd load chat history)
    messagesContainer.innerHTML = `
        <div style="text-align: center; padding: 20px; color: var(--text-tertiary); font-size: 0.875rem;">
            Chatting with ${escapeHtml(username)} - Messages sent in PLAIN TEXT ⚠️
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

    // Reset UI
    chatScreen.classList.remove('active');
    loginScreen.classList.add('active');
    usernameInput.value = '';
    messagesContainer.innerHTML = '';
    messageInput.disabled = true;
    sendBtn.disabled = true;
    usersSidebar.classList.remove('active');
}

// ==========================================
// UTILITY FUNCTIONS
// ==========================================

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==========================================
// INITIALIZATION
// ==========================================

console.log(`
╔════════════════════════════════════════╗
║   SC CHAT - PHASE 1                    ║
║   Plain Text Communication             ║
║   ⚠️  INSECURE BY DESIGN               ║
╚════════════════════════════════════════╝

Server: ${WS_URL}
Change SERVER_IP in app.js to match your server
`);
