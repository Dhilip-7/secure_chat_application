# SC Chat - Phase 4: Mobile App & WAN Deployment

## 📱 MOBILE & WIDE AREA NETWORK

Phase 4 converts the web application into an Android app and enables internet-wide communication beyond local networks.

---

## 🎯 Phase 4 Goals

### Android Conversion
- **Option A:** WebView wrapper (fastest)
- **Option B:** Native Android with Kotlin (better performance)

### WAN Deployment
- Make server accessible over internet
- Configure port forwarding or cloud hosting
- Use WSS (WebSocket Secure) for encrypted transport

### Optional Enhancements
- Onion routing (Tor integration)
- Push notifications
- Background service
- Contact management

---

## 🚀 Quick Implementation Paths

### Path 1: WebView Wrapper (Recommended for Quick Deploy)

**Create Android WebView App:**

1. **Use Android Studio** to create new project
2. **Add WebView** to main activity:
   ```kotlin
   webView.loadUrl("https://your-server.com:8080")
   webView.settings.javaScriptEnabled = true
   ```
3. **Package APK** and install on Android device

**Advantages:**
- Minimal code changes
- Reuses all existing HTML/CSS/JS
- Quick deployment

**Disadvantages:**
- Less native feel
- Limited OS integration

### Path 2: Native Android App

**Stack:**
- Kotlin + Jetpack Compose for UI
- OkHttp WebSocket client
- Android Keystore for crypto keys
- Room database for local storage

**Architecture:**
```
┌─────────────────────────────┐
│  Android Activity (UI)      │
├─────────────────────────────┤
│  ViewModel (State)          │
├─────────────────────────────┤
│  WebSocket Manager          │
│  Crypto Manager             │
│  Database (Room)            │
└─────────────────────────────┘
```

---

## 🌐 WAN Deployment Options

### Option 1: Cloud Server (Recommended)

**Steps:**
1. Deploy Python server to AWS/DigitalOcean/Linode
2. Get static IP or domain name
3. Configure firewall to allow port 8765
4. Use TLS/SSL certificates (Let's Encrypt)
5. Update WebSocket to WSS (secure)

**nginx Reverse Proxy:**
```nginx
server {
    listen 443 ssl;
    server_name chat.yourdom ain.com;
    
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    
    location / {
        proxy_pass http://localhost:8765;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

### Option 2: ngrok (Quick Testing)

```bash
# Start server locally
python server.py

# In new terminal
ngrok tcp 8765

# Use ngrok URL in client
# Example: tcp://0.tcp.ngrok.io:12345
```

### Option 3: Port Forwarding (Home Network)

1. Login to router admin panel
2. Forward port 8765 to server's local IP
3. Get public IP: `curl ifconfig.me`
4. Update client to use: `ws://YOUR_PUBLIC_IP:8765`

**Security Warning:** Use firewall rules to restrict access!

---

## 🧅 Optional: Onion Routing (Tor)

### Why Onion Routing?
- Hides server IP address
- Hides client IP address
- Additional layer of anonymity

### Implementation

**Server Side:**
```bash
# Install Tor
sudo apt install tor

# Configure hidden service in /etc/tor/torrc
HiddenServiceDir /var/lib/tor/sc_chat/
HiddenServicePort 8765 127.0.0.1:8765

# Restart Tor
sudo service tor restart

# Get .onion address
cat /var/lib/tor/sc_chat/hostname
```

**Client Side:**
- Use Tor SOCKS proxy
- Connect to `.onion` address
- Or use Orbot on Android

---

## 📲 Android Specific Features

### Push Notifications
```kotlin
// Firebase Cloud Messaging
implementation 'com.google.firebase:firebase-messaging'

// Notify on new message when app in background
```

### Background Service
```kotlin
// Keep WebSocket alive
class ChatService : Service() {
    // Maintain persistent connection
}
```

### Secure Storage
```kotlin
// Android Keystore for encryption keys
val keyStore = KeyStore.getInstance("AndroidKeyStore")
```

---

## 🔧 Migration Checklist

### For WebView Approach
- [ ] Create Android Studio project
- [ ] Configure WebView with JavaScript enabled
- [ ] Add internet permission in AndroidManifest.xml
- [ ] Update server URL to public address
- [ ] Test on physical device
- [ ] Build and sign APK

### For Cloud Deployment
- [ ] Choose cloud provider
- [ ] Set up Linux server
- [ ] Install Python and dependencies
- [ ] Copy server files
- [ ] Configure firewall
- [ ] Set up SSL/TLS certificates
- [ ] Update DNS records
- [ ] Test connection from mobile

---

## 📁 File Structure (WebView Example)

```
SC_Chat_Android/
├── app/
│   ├── src/
│   │   └── main/
│   │       ├── java/
│   │       │   └── MainActivity.kt
│   │       ├── res/
│   │       │   └── layout/
│   │       │       └── activity_main.xml
│   │       └── AndroidManifest.xml
│   └── build.gradle
└── build.gradle
```

**MainActivity.kt:**
```kotlin
class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        
        val webView = findViewById<WebView>(R.id.webView)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.webViewClient = WebViewClient()
        
        // Load your hosted web app
        webView.loadUrl("https://your-server.com")
    }
}
```

---

## 🌍 Network Architecture (WAN)

```
┌──────────────┐
│ Android App  │ (Anywhere in world)
│ US: Alice    │
└──────┬───────┘
       │ HTTPS/WSS
       │ (Internet)
       ▼
┌──────────────────┐
│  Cloud Server    │ (AWS/DigitalOcean)
│  chat.domain.com │
│  Port: 443/8765  │
└──────┬───────────┘
       │ Relay encrypted messages
       ▼
┌──────────────┐
│ Android App  │ (Anywhere in world)
│ UK: Bob      │
└──────────────┘
```

---

## 🔐 Security Considerations

### Must-Have for Production
1. **TLS/SSL:** Use WSS instead of WS
2. **Authentication tokens:** Beyond just passwords
3. **Rate limiting:** Prevent abuse
4. **Input validation:** Sanitize all inputs
5. **Regular updates:** Keep dependencies current

### Nice-to-Have
- End-to-end backup encryption
- Multi-device support
- Forward secrecy (rotating keys)
- Self-destructing messages

---

## 📝 Current Status

**Files in `/Phase4_Mobile/`:**
- This README (deployment guide)
- Future: Android project files
- Future: Cloud deployment scripts

**Next Steps:**
1. Choose deployment path (WebView vs Native)
2. Set up cloud server or use ngrok for testing
3. Build Android apk
4. Test end-to-end communication over internet

---

## 🔗 Resources

- [Android WebView Guide](https://developer.android.com/develop/ui/views/layout/webapps/webview)
- [WebSocket on Android](https://square.github.io/okhttp/)
- [Let's Encrypt (Free SSL)](https://letsencrypt.org/)
- [ngrok Documentation](https://ngrok.com/docs)
- [Tor Hidden Services](https://community.torproject.org/onion-services/)

---

**Project Complete!** 🎉 You now have a fully encrypted chat system demonstrating:
- Phase 1: Plain-text vulnerabilities
- Phase 2: End-to-end encryption
- Phase 3: Metadata protection
- Phase 4: Mobile & WAN deployment guide

This is an excellent educational project showcasing modern cryptography and privacy technologies!
