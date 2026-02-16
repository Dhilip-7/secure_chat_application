# Phase 2 - Enhanced Logging & Debug Guide 🔍

## ✅ What's Fixed

### Server-Side Logging (Terminal)
When you run the server, you'll now see clear messages for:

✅ **User Signup:**
```
📝 User registered: alice (ID: 1)
✓ User 'alice' signed up and connected
📤 Sent 0 online users to alice
```

✅ **User Login:**
```
✓ User authenticated: bob
🔐 User 'bob' logged in successfully
✓ User connected: bob from 192.168.0.195
📤 Sent 1 online users to bob
```

✅ **Key Exchange:**
```
🔑 Key exchange: alice → bob
✓ Key exchange complete: alice ↔ bob
```

✅ **Message History:**
```
📜 Retrieved 5 messages for alice ↔ bob
📤 Sent 5 messages history to alice
```

### Client-Side Debugging (Browser Console)
Open browser console (F12) to see:

✅ **Users List Received:**
```
👥 Received users list: 1 users
Users: [{username: "bob", publicKey: "..."}]
🔄 Updating online users display
👤 Online users (excluding self): 1 ["bob"]
✅ Added 1 users to sidebar
🔑 Imported public key for bob
```

## 🔧 How to Test

### 1. Restart Server
```bash
# Stop current server (Ctrl+C)
cd /home/robin/SC_WebApp/Phase2_Server
python server.py
```

You should see:
```
✓ Database initialized: database.db
================================================================================
  SC CHAT SERVER - PHASE 2
  End-to-End Encrypted Communication
================================================================================
✓ Server started successfully!
Waiting for connections...
```

### 2. Refresh Browser
Press **F5** or **Ctrl+R** to reload the page with new code

### 3. Open Browser Console
Press **F12** and click the "Console" tab

### 4. Test Login
1. Enter username and password
2. Click "Login Securely"

**Watch Server Terminal:**
```
✓ User authenticated: yourname
🔐 User 'yourname' logged in successfully
✓ User connected: yourname from 192.168.0.xxx
📤 Sent X online users to yourname
```

**Watch Browser Console:**
```
✅ Connected to server
📤 login request sent
📥 Received: {type: "auth_success", ...}
✅ Logged in successfully
📥 Received: {type: "users_list", users: [...]}
👥 Received users list: X users
🔄 Updating online users display
✅ Added X users to sidebar
```

### 5. Click Users Button (👥)
Click the users button in top-right to open the sidebar and see online users

### 6. Select a User
Click on a user to start chatting

**Watch Server Terminal:**
```
🔑 Key exchange: alice → bob
✓ Key exchange complete: alice ↔ bob
📜 Retrieved 0 messages for alice ↔ bob
📤 Sent 0 messages history to alice
```

**Watch Browser Console:**
```
📬 Requesting message history with bob
🔑 Exporting public key...
✓ Key exchange completed with bob
📜 Received message history: 0 messages
```

## 🐛 Troubleshooting

### Issue: No users showing after login

**Check Browser Console:**
1. Do you see `👥 Received users list`?
   - **NO** → Server not sending users list (check server terminal)
   - **YES** → Continue to next check

2. Do you see `✅ Added X users to sidebar`?
   - **NO** → JavaScript error (check console for red errors)
   - **YES** → Sidebar might not be visible

**Check Server Terminal:**
1. Do you see `📤 Sent X online users to...`?
   - **NO** → Server code issue
   - **YES** → Data being sent correctly

### Issue: Can't click on users

**Solution:** Click the **users button (👥)** in the top-right corner to open the sidebar first!

### Issue: "No other users online"

**This is normal if:**
- You're the only user logged in
- Other users are logged in from the same account (can't chat with yourself)

**To test with 2 users:**
1. Open browser with User 1
2. Open incognito/private window with User 2
3. Both should see each other in the users list

## 📊 Full Login Flow Logs

### Server Terminal
```
connection open
✓ User authenticated: alice
🔐 User 'alice' logged in successfully
✓ User connected: alice from 192.168.0.195
📤 Sent 1 online users to alice
```

### Browser Console (alice)
```
🔌 Connecting to server: ws://192.168.0.159:8765
📤 Auth type: login
⏳ WebSocket created, waiting for connection...
✅ Connected to server
📤 Sending auth message: {type: "login", username: "alice"}
📤 login request sent
📥 Received: {type: "auth_success", username: "alice"}
📥 Received: {type: "users_list", users: Array(1)}
👥 Received users list: 1 users
Users: [{username: "bob", publicKey: "..."}]
🔄 Updating online users display, received: [{...}]
👤 Online users (excluding self): 1 ["bob"]
✅ Added 1 users to sidebar
🔑 Imported public key for bob
```

## 🎯 What to Look For

### ✅ Good Signs
- Server shows `🔐 User 'X' logged in successfully`
- Browser shows `👥 Received users list: X users`
- Browser shows `✅ Added X users to sidebar`
- User count (👥 badge) shows correct number

### ❌ Problem Signs
- No `📤 Sent X online users` in server
- No `👥 Received users list` in browser
- JavaScript errors in red in browser console
- User count shows 0 when others are online

---

**Remember:** Use **F12 browser console** for client debugging, **server terminal** for server debugging!
