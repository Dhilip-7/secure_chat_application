# SC Chat - Phase 1: Plain Text Communication

## ⚠️ WARNING: INTENTIONALLY INSECURE

This phase demonstrates **insecure plain-text communication**. All messages are transmitted without encryption and can be easily intercepted using tools like Wireshark.

**DO NOT USE IN PRODUCTION!** This is for educational purposes only.

---

## 🎯 Project Overview

Phase 1 creates a basic real-time chat application with:
- ✅ WhatsApp/Signal-like responsive UI
- ✅ WebSocket-based communication
- ✅ Real-time messaging between users
- ✅ Online/offline/typing indicators
- ⚠️ **NO ENCRYPTION** - Messages sent in plain text
- 📊 Server logs showing all traffic details

### What You'll Learn

1. How WebSocket communication works
2. What attackers can see when messages aren't encrypted
3. The importance of encryption in messaging apps
4. How to use Wireshark to analyze network traffic

---

## 📁 File Structure

```
Phase1_Client/
├── index.html      # Main HTML structure
├── style.css       # Glassmorphism UI styling
└── app.js          # Client-side WebSocket logic

Phase1_Server/
├── server.py       # Python WebSocket server
├── requirements.txt # Python dependencies
└── database.db     # SQLite database (auto-created)
```

---

## 🚀 Quick Start Guide

### Prerequisites

- **Python 3.8+** installed on server device
- **Modern web browser** (Chrome, Firefox, Edge)
- **Two devices** on the same local network (or use same device with multiple browsers)

### Step 1: Setup the Server

1. **Navigate to server directory:**
   ```bash
   cd /home/robin/SC_WebApp/Phase1_Server
   ```

2. **Install Python dependencies:**
   ```bash
   pip install -r requirements.txt
   ```
   
   Or install directly:
   ```bash
   pip install websockets
   ```

3. **Find your server's local IP address:**
   
   **Linux/Mac:**
   ```bash
   ip addr show | grep "inet " | grep -v 127.0.0.1
   ```
   or
   ```bash
   ifconfig | grep "inet " | grep -v 127.0.0.1
   ```
   
   **Windows:**
   ```bash
   ipconfig
   ```
   
   Look for your local IP (usually starts with `192.168.x.x` or `10.0.x.x`)
   
   **Example output:**
   ```
   192.168.1.100  ← This is your server IP
   ```

4. **Start the server:**
   ```bash
   python server.py
   ```
   
   You should see:
   ```
   ================================================================================
     SC CHAT SERVER - PHASE 1
     Plain Text Communication (Insecure)
   ================================================================================
   
   Server Configuration:
     • Host: 0.0.0.0
     • Port: 8765
     • Database: database.db
     • Protocol: WebSocket (ws://)
   
   ⚠️  WARNING: All messages are logged in PLAIN TEXT
       This demonstrates security vulnerabilities!
   
   ✓ Server started successfully!
   Waiting for connections...
   ```

### Step 2: Configure the Client

1. **Open the client JavaScript file:**
   ```
   /home/robin/SC_WebApp/Phase1_Client/app.js
   ```

2. **Update the SERVER_IP (lines 10-11):**
   ```javascript
   // 🔧 CHANGE THIS to your server's IP address
   const SERVER_IP = '192.168.1.100';  // Your server's local IP
   const SERVER_PORT = 8765;
   ```
   
   **Important:** Replace `192.168.1.100` with the IP you found in Step 1.3

3. **Save the file**

### Step 3: Open the Client

**Option A: Using Python's built-in HTTP server (recommended)**

1. Navigate to client directory:
   ```bash
   cd /home/robin/SC_WebApp/Phase1_Client
   ```

2. Start HTTP server:
   ```bash
   python -m http.server 8080
   ```

3. Open in browser:
   ```
   http://localhost:8080
   ```
   
   Or from another device:
   ```
   http://192.168.1.100:8080  (use your server's IP)
   ```

**Option B: Open HTML file directly**

1. Open `/home/robin/SC_WebApp/Phase1_Client/index.html` in your browser
2. This works but may have CORS restrictions in some browsers

### Step 4: Test the Chat

1. **On Device 1:**
   - Open the client in a browser
   - Enter username: `Alice`
   - Click "Connect to Chat"

2. **On Device 2:**
   - Open the client in another browser/device
   - Enter username: `Bob`
   - Click "Connect to Chat"

3. **Start chatting:**
   - Click the users icon (👥) to see online users
   - Select a user to chat with
   - Type a message and send

4. **Check server logs:**
   - Look at the terminal running `server.py`
   - You'll see **PLAIN TEXT** messages logged!

---

## 🔍 Understanding the Server Logs

When users communicate, the server logs show:

```
================================================================================
[2026-02-16 10:30:45] PACKET INTERCEPTED
Source IP:      192.168.1.101
Destination IP: 192.168.1.102
Username:       Alice → Bob
Message Type:   CHAT MESSAGE
Packet Size:    156 bytes
⚠️  PLAIN TEXT CONTENT:
    "Hello Bob! This message is NOT encrypted!"
================================================================================
```

**What this means:**
- ✅ **Source/Destination IPs:** Attacker knows who's talking to whom
- ✅ **Username:** Attacker knows identity
- ✅ **Message Type:** Attacker knows the action
- ✅ **Packet Size:** Attacker can guess message length
- ⚠️ **Plain Text Content:** Attacker can READ the entire message!

---

## 🕵️ Wireshark Demonstration

### How to Capture Traffic

1. **Install Wireshark** on your server or client device

2. **Start capture:**
   - Select your network interface (Wi-Fi or Ethernet)
   - Apply filter: `tcp.port == 8765`
   - Click "Start"

3. **Send messages** in the chat application

4. **Analyze packets:**
   - Click on a WebSocket packet
   - Right-click → "Follow" → "TCP Stream"
   - You'll see the **entire conversation in plain text**!

### What You'll See

```json
{"type":"message","recipient":"Bob","content":"Hello Bob!","timestamp":"..."}
```

Every message is readable! This demonstrates why encryption is critical.

---

## 🛠️ Troubleshooting

### Connection Refused Error

**Problem:** Client shows "Failed to connect to server"

**Solutions:**
1. ✅ Verify server is running (`python server.py`)
2. ✅ Check SERVER_IP in `app.js` matches your server's IP
3. ✅ Ensure PORT 8765 isn't blocked by firewall:
   ```bash
   # Linux
   sudo ufw allow 8765
   
   # Windows
   # Add firewall rule in Windows Defender Firewall
   ```
4. ✅ Verify both devices are on the same network

### Username Already Taken

**Problem:** "Username already taken" error

**Solution:** 
- Use a different username, OR
- Restart the server (this clears active connections)

### Server Not Accessible from Other Devices

**Problem:** Client works on server device but not on other devices

**Solutions:**
1. ✅ Use server's **local IP** (192.168.x.x), not `localhost` or `127.0.0.1`
2. ✅ Disable firewall temporarily to test
3. ✅ Ensure server is bound to `0.0.0.0` (it is by default)

### Messages Not Appearing

**Problem:** Messages sent but not received

**Solutions:**
1. ✅ Make sure you've **selected a recipient** (click user in sidebar)
2. ✅ Check server logs for errors
3. ✅ Refresh both browser windows
4. ✅ Check browser console (F12) for JavaScript errors

---

## 📊 Database Structure

The server creates `database.db` with this structure:

```sql
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**View database contents:**
```bash
cd /home/robin/SC_WebApp/Phase1_Server
sqlite3 database.db "SELECT * FROM users;"
```

---

## 🔄 Network Configuration

### How It Works

```
┌─────────────┐                    ┌─────────────┐
│  Client A   │                    │  Client B   │
│ (Browser)   │                    │ (Browser)   │
│             │                    │             │
│ 192.168.1.5 │                    │ 192.168.1.8 │
└──────┬──────┘                    └──────┬──────┘
       │                                  │
       │    Plain Text WebSocket          │
       │         (Port 8765)              │
       │                                  │
       └──────────┬──────────────────────┘
                  │
          ┌───────▼────────┐
          │  Server        │
          │  192.168.1.100 │
          │  Port: 8765    │
          │                │
          │  Logs:         │
          │  ⚠️ ALL DATA    │
          └────────────────┘
```

### IP Configuration Matrix

| Device | Role | IP Configuration |
|--------|------|------------------|
| Laptop (Server) | Runs `server.py` | Find IP: `ip addr` or `ipconfig` |
| Device A (Client) | Opens `index.html` | Set `SERVER_IP` in `app.js` |
| Device B (Client) | Opens `index.html` | Set `SERVER_IP` in `app.js` |

**Key Point:** All clients must set the **same SERVER_IP** (the server's IP).

---

## 🎨 UI Features

- **Responsive Design:** Works on mobile and desktop
- **Glassmorphism:** Modern frosted-glass effect
- **Real-time Updates:** Instant message delivery
- **Online Status:** Green indicator for online users
- **Typing Indicators:** See when someone is typing
- **User Sidebar:** View all online users
- **Dark Theme:** Easy on the eyes

---

## 🚨 Security Vulnerabilities (By Design)

This phase demonstrates the following security flaws:

| Vulnerability | Impact | Visible In |
|---------------|--------|------------|
| Plain text messages | Anyone can read content | Server logs, Wireshark |
| No authentication | Username spoofing possible | Database |
| No message encryption | Complete conversation exposed | Network traffic |
| IP addresses logged | Privacy violation | Server logs |
| Packet sizes visible | Message length analysis | Server logs |

**These will be fixed in Phase 2!**

---

## 📝 Next Steps

After exploring Phase 1, proceed to:

- **Phase 2:** Add AES-256 encryption and user authentication
- **Phase 3:** Implement metadata protection (padding + temporal obfuscation)
- **Phase 4:** Convert to Android app and enable WAN access

---

## 🔗 Additional Resources

- [WebSocket Protocol](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
- [Wireshark User Guide](https://www.wireshark.org/docs/)
- [Why Encryption Matters](https://en.wikipedia.org/wiki/End-to-end_encryption)

---

## 📞 Quick Reference

### Start Server
```bash
cd /home/robin/SC_WebApp/Phase1_Server
python server.py
```

### Start Client (HTTP Server)
```bash
cd /home/robin/SC_WebApp/Phase1_Client
python -m http.server 8080
```

### Access Client
```
http://192.168.1.100:8080  (replace with your IP)
```

### View Database
```bash
sqlite3 Phase1_Server/database.db "SELECT * FROM users;"
```

---

**Remember:** This is Phase 1 - intentionally insecure! Use it to understand the importance of encryption. Never build a real application this way!
