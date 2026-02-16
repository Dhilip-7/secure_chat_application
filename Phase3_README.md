# SC Chat - Phase 3: Metadata Protection

## 🛡️ ADVANCED PRIVACY

Phase 3 adds **metadata protection** through traffic shaping and temporal obfuscation. Even with encryption, Phase 2 leaked metadata (who talks to whom, when, message sizes). Phase 3 fixes these leaks.

---

## 🎯 New Features

### Defense Mechanisms
- ✅ **Traffic Shaping:** Fixed-size packets (512B, 1KB, 4KB, 8KB buckets)
- ✅ **Message Padding:** Random noise added to hide real message length
- ✅ **Temporal Obfuscation:** Random delays (100ms-1s) before sending
- ✅ **Dummy Traffic:** Heartbeat messages every 5-10 seconds
- ✅ **Constant timing:** Traffic patterns look uniform

### What's Protected Now
| Metadata | Phase 2 | Phase 3 |
|----------|---------|---------|
| Message content | ✅ Encrypted | ✅ Encrypted |
| Message length | ⚠️ Visible | ✅ Hidden (padding) |
| Timing patterns | ⚠️ Visible | ✅ Obscured (delays) |
| Communication frequency | ⚠️ Visible | ✅ Hidden (dummy traffic) |

---

## 🚀 Quick Start

### Setup (Same as Phase 2)

1. **Start server:**
   ```bash
   cd /home/robin/SC_WebApp/Phase3_Server
   pip install -r requirements.txt
   python server.py
   ```

2. **Configure client:** Edit `Phase3_Client/app.js` line 10
   ```javascript
   const SERVER_IP = '192.168.1.100';
   ```

3. **Run client:**
   ```bash
   cd /home/robin/SC_WebApp/Phase3_Client
   python -m http.server 8080
   ```

4. **Access:** `http://192.168.1.100:8080`

---

## 🔍 How It Works

### 1. Traffic Shaping (Padding)

**Problem:** Attacker sees "Alice sent 15 bytes" → probably "Yes"

**Solution:**
```javascript
// Original encrypted message: 156 bytes
// Finds bucket: 512 bytes
// Adds padding: 356 bytes random noise
// Result: Always 512 bytes (or 1KB, 4KB, 8KB)
```

**Result:** All messages in same bucket look identical!

### 2. Temporal Obfuscation (Random Delays)

**Problem:** Alice presses Enter → message arrives instantly → timing correlation

**Solution:**
```javascript
// Add random delay before sending
setTimeout(() => send(message), randomDelay(100, 1000));
```

**Result:** Send time disconnected from user action

### 3. Dummy Traffic (Heartbeats)

**Problem:** Long silence → user not chatting. Burst of messages → active conversation

**Solution:**
```javascript
// Every 5-10 seconds, send dummy encrypted message
setInterval(() => sendDummy(), random(5000, 10000));
```

**Result:** Constant traffic stream, real messages hidden in noise

---

## 📊 Server Logs Comparison

### Phase 2 Logs
```
[10:30:00] Source: 192.168.1.5 → Dest: 192.168.1.8
Packet Size: 156 bytes  ← LEAK: Message length visible
🔒 Content: ENCRYPTED
```

### Phase 3 Logs
```
[10:30:00] Source: 192.168.1.5 → Dest: 192.168.1.8
Packet Size: 1024 bytes  ← CONSTANT SIZE
🔒 Content: ENCRYPTED + PADDED

[10:30:07] Source: 192.168.1.5 → Dest: 192.168.1.8
Packet Size: 1024 bytes  ← Same size (dummy or real?)
🔒 Content: ENCRYPTED + PADDED

[10:30:15] Source: 192.168.1.5 → Dest:192.168.1.8
Packet Size: 1024 bytes  ← Uniform pattern
🔒 Content: ENCRYPTED + PADDED
```

**Key Difference:** Attacker cannot distinguish real messages from dummy traffic!

---

## 🕵️ Wireshark Analysis

### Phase 2 vs Phase 3

**Phase 2 Capture:**
```
10:30:00.124 | 156 bytes  | {"type":"encrypted_message"...}
10:30:45.891 | 234 bytes  | {"type":"encrypted_message"...}
10:31:02.456 | 89 bytes   | {"type":"encrypted_message"...}
                ↑ Variable sizes = information leak!
```

**Phase 3 Capture:**
```
10:30:00.XXX | 1024 bytes | {"type":"encrypted_message"...}
10:30:07.XXX | 1024 bytes | {"type":"encrypted_message"...}
10:30:14.XXX | 1024 bytes | {"type":"encrypted_message"...}
10:30:21. XXX | 1024 bytes | {"type":"encrypted_message"...}
                ↑ Uniform sizes + timing = no patterns!
```

---

## 🛠️ Configuration

### Adjust Padding Buckets

Edit `/Phase3_Client/crypto.js` line 266:
```javascript
const BUCKETS = [512, 1024, 4096, 8192];  // Customize sizes
```

### Adjust Delay Range

Edit `crypto.js` line 306:
```javascript
return Math.floor(Math.random() * 900) + 100;  // 100-1000ms
```

### Adjust Heartbeat Interval

Edit `app.js` line 620:
```javascript
}, Math.random() * 5000 + 5000);  // 5-10 seconds
```

---

## 📈 Traffic Analysis

### Bandwidth Impact

| Message Size | Phase 2 | Phase 3 | Overhead |
|--------------|---------|---------|----------|
| 10 bytes | 10 B | 512 B | 50x |
| 100 bytes | 100 B | 512 B | 5x |
| 500 bytes | 500 B | 512 B | 1.02x |
| 2000 bytes | 2000 B | 4096 B | 2x |

**Trade-off:** Privacy vs bandwidth. Phase 3 uses more data but protects metadata.

### Dummy Traffic Cost

- Heartbeat every 5-10s
- Each dummy:approx. 512-1024 bytes
- Hourly overhead: ~360-720 KB
- **Small price for privacy!**

---

## 🔐 Security Benefits

### What Attackers Can't See
- ❌ Message length (all padded to buckets)
- ❌ Real send time (random delays)
- ❌ Conversation activity (dummy traffic masks silence)
- ❌ Chat partners (sealed sender - future enhancement)

### What's Still Visible
- ⚠️ Source/destination IPs
- ⚠️ Total connection time
- ⚠️ Approximate message count (but many are dummies)

**Note:** Phase 4 can add Onion Routing (Tor) to hide IP addresses!

---

## 🆚 All Phases Comparison

| Feature | Phase 1 | Phase 2 | Phase 3 |
|---------|---------|---------|---------|
| Content Protection | ❌ | ✅ | ✅ |
| Length Protection | ❌ | ❌ | ✅ |
| Timing Protection | ❌ | ❌ | ✅ |
| Traffic Analysis Resistance | ❌ | ⚠️ | ✅ |

---

## 📝 What's Next: Phase 4

**Phase 4** will add:
- Android app conversion
- WAN (internet-wide) access
- Optional: Onion routing for IP protection
- Mobile-specific optimizations

---

## 🔗 Quick Reference

### Start Everything
```bash
# Server
cd /home/robin/SC_WebApp/Phase3_Server && python server.py

# Client (new terminal)
cd /home/robin/SC_WebApp/Phase3_Client && python -m http.server 8080
```

### Monitor Traffic
```bash
# In browser console (F12)
# Real messages show: "📤 Sent padded message (1024 bytes) after 456ms delay"
# Dummy messages show: "🔄 Sent dummy heartbeat message"
```

---

**Phase 3 Complete!** 🛡️ Your metadata is now protected. Ready for mobile deployment in Phase 4!
