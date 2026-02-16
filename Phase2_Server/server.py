"""
╔═══════════════════════════════════════════════════════╗
║  SC CHAT - PHASE 2 SERVER                             ║
║  WebSocket Server with Encryption Support             ║
║  🔒 End-to-End Encrypted Communication                ║
╚═══════════════════════════════════════════════════════╝

Phase 2 adds encryption and authentication.
Server logs show metadata only - no plaintext messages!
"""

import asyncio
import websockets
import json
import sqlite3
from datetime import datetime
import sys
import hashlib
from typing import Dict, Set
import logging

# ==========================================
#CONFIGURATION
# ==========================================

HOST = '0.0.0.0'
PORT = 8765
DB_PATH = 'database.db'

# ==========================================
# LOGGING SETUP
# ==========================================

logging.basicConfig(
    level=logging.INFO,
    format='%(message)s',
    handlers=[logging.StreamHandler(sys.stdout)]
)
logger = logging.getLogger(__name__)

# ANSI Color Codes
class Colors:
    HEADER = '\033[95m'
    BLUE = '\033[94m'
    CYAN = '\033[96m'
    GREEN = '\033[92m'
    YELLOW = '\033[93m'
    RED = '\033[91m'
    ENDC = '\033[0m'
    BOLD = '\033[1m'

# ==========================================
# DATABASE MANAGEMENT
# ==========================================

class Database:
    def __init__(self, db_path):
        self.db_path = db_path
        self.init_database()
    
    def init_database(self):
        """Initialize database with enhanced schema for Phase 2"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        # Users table with authentication
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                public_key TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Encrypted messages table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sender_id INTEGER NOT NULL,
                receiver_id INTEGER NOT NULL,
                encrypted_content TEXT NOT NULL,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (sender_id) REFERENCES users(id),
                FOREIGN KEY (receiver_id) REFERENCES users(id)
            )
        ''')
        
        conn.commit()
        conn.close()
        logger.info(f"{Colors.GREEN}✓ Database initialized: {self.db_path}{Colors.ENDC}")
    
    def signup_user(self, username, password_hash, public_key):
        """Register a new user"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        try:
            cursor.execute(
                'INSERT INTO users (username, password_hash, public_key) VALUES (?, ?, ?)',
                (username, password_hash, public_key)
            )
            conn.commit()
            user_id = cursor.lastrowid
            logger.info(f"{Colors.CYAN}📝 User registered: {username} (ID: {user_id}){Colors.ENDC}")
            return True, user_id
        except sqlite3.IntegrityError:
            return False, None
        finally:
            conn.close()
    
    def authenticate_user(self, username, password_hash):
        """Authenticate user with password"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        cursor.execute(
            'SELECT id, public_key FROM users WHERE username = ? AND password_hash = ?',
            (username, password_hash)
        )
        result = cursor.fetchone()
        
        conn.close()
        
        if result:
            logger.info(f"{Colors.GREEN}✓ User authenticated: {username}{Colors.ENDC}")
            return True, result[0], result[1]
        else:
            logger.warning(f"{Colors.RED}✗ Authentication failed: {username}{Colors.ENDC}")
            return False, None, None
    
    def update_public_key(self, username, public_key):
        """Update user's public key"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        cursor.execute(
            'UPDATE users SET public_key = ? WHERE username = ?',
            (public_key, username)
        )
        conn.commit()
        conn.close()
    
    def get_user_id(self, username):
        """Get user ID by username"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        cursor.execute('SELECT id FROM users WHERE username = ?', (username,))
        result = cursor.fetchone()
        
        conn.close()
        return result[0] if result else None
    
    def save_message(self, sender_username, receiver_username, encrypted_content):
        """Save encrypted message to database"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        sender_id = self.get_user_id(sender_username)
        receiver_id = self.get_user_id(receiver_username)
        
        if sender_id and receiver_id:
            cursor.execute(
                'INSERT INTO messages (sender_id, receiver_id, encrypted_content) VALUES (?, ?, ?)',
                (sender_id, receiver_id, encrypted_content)
            )
            conn.commit()
            logger.info(f"{Colors.CYAN}💾 Message stored (encrypted){Colors.ENDC}")
        
        conn.close()
    
    def get_message_history(self, username, other_username, limit=50):
        """Get message history between two users (encrypted)"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        user_id = self.get_user_id(username)
        other_id = self.get_user_id(other_username)
        
        if not user_id or not other_id:
            conn.close()
            return []
        
        # Get messages between these two users
        cursor.execute('''
            SELECT 
                u.username as sender,
                m.encrypted_content,
                m.timestamp
            FROM messages m
            JOIN users u ON m.sender_id = u.id
            WHERE (m.sender_id = ? AND m.receiver_id = ?)
               OR (m.sender_id = ? AND m.receiver_id = ?)
            ORDER BY m.timestamp ASC
            LIMIT ?
        ''', (user_id, other_id, other_id, user_id, limit))
        
        results = cursor.fetchall()
        conn.close()
        
        messages = []
        for row in results:
            messages.append({
                'sender': row[0],
                'content': row[1],  # Encrypted content
                'timestamp': row[2]
            })
        
        logger.info(f"{Colors.CYAN}📜 Retrieved {len(messages)} messages for {username} ↔ {other_username}{Colors.ENDC}")
        return messages

# ==========================================
# CONNECTION MANAGEMENT
# ==========================================

class ConnectionManager:
    def __init__(self):
        self.connections: Dict = {}  # websocket -> username
        self.users: Dict = {}        # username -> {websocket, public_key}
    
    async def register(self, websocket, username, public_key=None):
        """Register a connection"""
        self.connections[websocket] = username
        self.users[username] = {
            'websocket': websocket,
            'public_key': public_key
        }
        
        try:
            ip = websocket.remote_address[0] if websocket.remote_address else "Unknown"
        except:
            ip = "Unknown"
        
        logger.info(f"{Colors.GREEN}✓ User connected: {Colors.BOLD}{username}{Colors.ENDC}{Colors.GREEN} from {ip}{Colors.ENDC}")
        return ip
    
    def unregister(self, websocket):
        """Unregister a connection"""
        username = self.connections.get(websocket)
        if username:
            del self.connections[websocket]
            if username in self.users:
                del self.users[username]
            logger.info(f"{Colors.YELLOW}✗ User disconnected: {username}{Colors.ENDC}")
        return username
    
    def get_username(self, websocket):
        """Get username from websocket"""
        return self.connections.get(websocket)
    
    def get_websocket(self, username):
        """Get websocket from username"""
        user_data = self.users.get(username)
        return user_data['websocket'] if user_data else None
    
    def get_public_key(self, username):
        """Get public key for username"""
        user_data = self.users.get(username)
        return user_data['public_key'] if user_data else None
    
    def get_online_users(self):
        """Get list of all online users with their public keys"""
        return [
            {
                'username': username,
                'publicKey': user_data['public_key']
            }
            for username, user_data in self.users.items()
        ]
    
    async def broadcast(self, message, exclude=None):
        """Broadcast message to all connections"""
        if self.connections:
            tasks = []
            for websocket in self.connections:
                if websocket != exclude:
                    tasks.append(websocket.send(json.dumps(message)))
            
            if tasks:
                await asyncio.gather(*tasks, return_exceptions=True)

# ==========================================
# SERVER LOGIC
# ==========================================

class ChatServer:
    def __init__(self):
        self.db = Database(DB_PATH)
        self.manager = ConnectionManager()
    
    def log_metadata(self, source_ip, dest_ip, username, message_type, packet_size, encrypted=False):
        """
        🔒 PHASE 2: LOG METADATA ONLY (NO PLAINTEXT)
        Shows what encrypted communication looks like
        """
        timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        
        print(f"\n{Colors.HEADER}{'='*80}{Colors.ENDC}")
        print(f"{Colors.BOLD}[{timestamp}] ENCRYPTED PACKET{Colors.ENDC}")
        print(f"{Colors.CYAN}Source IP:{Colors.ENDC}      {source_ip}")
        print(f"{Colors.CYAN}Destination IP:{Colors.ENDC} {dest_ip}")
        print(f"{Colors.CYAN}Username:{Colors.ENDC}       {username}")
        print(f"{Colors.CYAN}Message Type:{Colors.ENDC}   {message_type}")
        print(f"{Colors.CYAN}Packet Size:{Colors.ENDC}    {packet_size} bytes")
        
        if encrypted:
            print(f"{Colors.GREEN}🔒 Content: ENCRYPTED (E2E){Colors.ENDC}")
            print(f"{Colors.GREEN}    Server cannot read the message!{Colors.ENDC}")
        
        print(f"{Colors.HEADER}{'='*80}{Colors.ENDC}\n")
    
    async def handle_client(self, websocket):
        """Handle individual client connection"""
        username = None
        client_ip = "Unknown"
        
        try:
            try:
                client_ip = websocket.remote_address[0]
            except:
                pass
            
            async for message in websocket:
                data = json.loads(message)
                message_type = data.get('type')
                packet_size = len(message.encode('utf-8'))
                
                if message_type == 'signup':
                    # Handle user signup
                    username = data.get('username')
                    password_hash = data.get('passwordHash')
                    public_key = data.get('publicKey')
                    
                    if not all([username, password_hash, public_key]):
                        await websocket.send(json.dumps({
                            'type': 'error',
                            'message': 'Missing required fields'
                        }))
                        continue
                    
                    # Register user in database
                    success, user_id = self.db.signup_user(username, password_hash, public_key)
                    
                    if not success:
                        await websocket.send(json.dumps({
                            'type': 'error',
                            'message': 'Username already exists'
                        }))
                        continue
                    
                    # Log connection
                    self.log_metadata(
                        source_ip=client_ip,
                        dest_ip='SERVER',
                        username=username,
                        message_type='SIGNUP',
                        packet_size=packet_size
                    )
                    
                    # Register connection
                    await self.manager.register(websocket, username, public_key)
                    
                    # Confirm signup
                    await websocket.send(json.dumps({
                        'type': 'auth_success',
                        'username': username
                    }))
                    
                    logger.info(f"{Colors.GREEN}✓ User '{username}' signed up and connected{Colors.ENDC}")
                    
                    # Send online users list
                    users = self.manager.get_online_users()
                    await websocket.send(json.dumps({
                        'type': 'users_list',
                        'users': users
                    }))
                    logger.info(f"{Colors.CYAN}📤 Sent {len(users)} online users to {username}{Colors.ENDC}")
                    
                    # Notify others
                    await self.manager.broadcast({
                        'type': 'user_joined',
                        'username': username,
                        'publicKey': public_key
                    }, exclude=websocket)
                
                elif message_type == 'login':
                    # Handle user login
                    username = data.get('username')
                    password_hash = data.get('passwordHash')
                    public_key = data.get('publicKey')
                    
                    if not all([username, password_hash]):
                        await websocket.send(json.dumps({
                            'type': 'error',
                            'message': 'Missing credentials'
                        }))
                        continue
                    
                    # Authenticate
                    success, user_id, stored_public_key = self.db.authenticate_user(username, password_hash)
                    
                    if not success:
                        await websocket.send(json.dumps({
                            'type': 'error',
                            'message': 'Invalid credentials'
                        }))
                        continue
                    
                    # Update public key if provided
                    if public_key:
                        self.db.update_public_key(username, public_key)
                        actual_public_key = public_key
                    else:
                        actual_public_key = stored_public_key
                    
                    # Log connection
                    self.log_metadata(
                        source_ip=client_ip,
                        dest_ip='SERVER',
                        username=username,
                        message_type='LOGIN',
                        packet_size=packet_size
                    )
                    
                    # Register connection
                    await self.manager.register(websocket, username, actual_public_key)
                    
                    # Confirm login
                    await websocket.send(json.dumps({
                        'type': 'auth_success',
                        'username': username
                    }))
                    
                    logger.info(f"{Colors.GREEN}🔐 User '{username}' logged in successfully{Colors.ENDC}")
                    
                    # Send online users list
                    users = self.manager.get_online_users()
                    await websocket.send(json.dumps({
                        'type': 'users_list',
                        'users': users
                    }))
                    logger.info(f"{Colors.CYAN}📤 Sent {len(users)} online users to {username}{Colors.ENDC}")
                    
                    # Notify others
                    await self.manager.broadcast({
                        'type': 'user_joined',
                        'username': username,
                        'publicKey': actual_public_key
                    }, exclude=websocket)
                
                elif message_type == 'request_history':
                    # Client requesting message history with another user
                    if not username:
                        continue
                    
                    other_user = data.get('otherUser')
                    if other_user:
                        history = self.db.get_message_history(username, other_user)
                        await websocket.send(json.dumps({
                            'type': 'message_history',
                            'otherUser': other_user,
                            'messages': history
                        }))
                        logger.info(f"{Colors.GREEN}📤 Sent {len(history)} messages history to {username}{Colors.ENDC}")
                
                elif message_type == 'encrypted_message':
                    # Handle encrypted message
                    if not username:
                        continue
                    
                    recipient = data.get('recipient')
                    encrypted_content = data.get('content')
                    timestamp = data.get('timestamp')
                    
                    recipient_ws = self.manager.get_websocket(recipient)
                    
                    if recipient_ws:
                        # Get recipient IP
                        try:
                            recipient_ip = recipient_ws.remote_address[0]
                        except:
                            recipient_ip = "Unknown"
                        
                        # 🔒 LOG METADATA ONLY (NO MESSAGE CONTENT)
                        self.log_metadata(
                            source_ip=client_ip,
                            dest_ip=recipient_ip,
                            username=f"{username} → {recipient}",
                            message_type='ENCRYPTED MESSAGE',
                            packet_size=packet_size,
                            encrypted=True
                        )
                        
                        # Save to database (encrypted)
                        self.db.save_message(username, recipient, encrypted_content)
                        
                        # Forward encrypted message
                        await recipient_ws.send(json.dumps({
                            'type': 'encrypted_message',
                            'sender': username,
                            'content': encrypted_content,
                            'timestamp': timestamp
                        }))
                    else:
                        await websocket.send(json.dumps({
                            'type': 'error',
                            'message': f'User {recipient} is offline'
                        }))
                
                elif message_type == 'typing':
                    recipient = data.get('recipient')
                    recipient_ws = self.manager.get_websocket(recipient)
                    
                    if recipient_ws:
                        await recipient_ws.send(json.dumps({
                            'type': 'typing',
                            'username': username
                        }))
                
                elif message_type == 'stop_typing':
                    recipient = data.get('recipient')
                    recipient_ws = self.manager.get_websocket(recipient)
                    
                    if recipient_ws:
                        await recipient_ws.send(json.dumps({
                            'type': 'stop_typing',
                            'username': username
                        }))
                
                elif message_type == 'key_exchange_request':
                    # User requesting key exchange
                    recipient = data.get('recipient')
                    logger.info(f"{Colors.YELLOW}🔑 Key exchange: {username} → {recipient}{Colors.ENDC}")
                    
                    recipient_ws = self.manager.get_websocket(recipient)
                    if recipient_ws:
                        await recipient_ws.send(json.dumps({
                            'type': 'key_exchange_request',
                            'sender': username
                        }))
                
                elif message_type == 'key_exchange_response':
                    # User responding to key exchange
                    recipient = data.get('recipient')
                    public_key = data.get('publicKey')
                    logger.info(f"{Colors.GREEN}✓ Key exchange complete: {username} ↔ {recipient}{Colors.ENDC}")
                    
                    recipient_ws = self.manager.get_websocket(recipient)
                    if recipient_ws:
                        await recipient_ws.send(json.dumps({
                            'type': 'key_exchange_response',
                            'sender': username,
                            'publicKey': public_key
                        }))
        
        except websockets.exceptions.ConnectionClosed:
            pass
        except Exception as e:
            logger.error(f"{Colors.RED}Error: {e}{Colors.ENDC}")
        finally:
            username = self.manager.unregister(websocket)
            
            if username:
                await self.manager.broadcast({
                    'type': 'user_left',
                    'username': username
                })
    
    async def start(self):
        """Start the WebSocket server"""
        print(f"\n{Colors.BOLD}{Colors.BLUE}{'='*80}{Colors.ENDC}")
        print(f"{Colors.BOLD}{Colors.BLUE}  SC CHAT SERVER - PHASE 2{Colors.ENDC}")
        print(f"{Colors.BOLD}{Colors.BLUE}  End-to-End Encrypted Communication{Colors.ENDC}")
        print(f"{Colors.BOLD}{Colors.BLUE}{'='*80}{Colors.ENDC}\n")
        
        print(f"{Colors.GREEN}Server Configuration:{Colors.ENDC}")
        print(f"  • Host: {HOST}")
        print(f"  • Port: {PORT}")
        print(f"  • Database: {DB_PATH}")
        print(f"  • Encryption: AES-256-GCM (End-to-End)")
        print(f"\n{Colors.GREEN}🔒 Server logs show METADATA ONLY{Colors.ENDC}")
        print(f"{Colors.GREEN}   Message content is encrypted and unreadable!{Colors.ENDC}\n")
        
        async with websockets.serve(self.handle_client, HOST, PORT):
            logger.info(f"{Colors.GREEN}✓ Server started successfully!{Colors.ENDC}")
            logger.info(f"{Colors.CYAN}Waiting for connections...{Colors.ENDC}\n")
            await asyncio.Future()

# ==========================================
# MAIN ENTRY POINT
# ==========================================

def main():
    """Main entry point"""
    server = ChatServer()
    
    try:
        asyncio.run(server.start())
    except KeyboardInterrupt:
        print(f"\n{Colors.YELLOW}Server stopped by user{Colors.ENDC}")
    except Exception as e:
        print(f"{Colors.RED}Fatal error: {e}{Colors.ENDC}")
        sys.exit(1)

if __name__ == '__main__':
    main()
