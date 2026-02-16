"""
╔═══════════════════════════════════════════════════════╗
║  SC CHAT - PHASE 1 SERVER                             ║
║  WebSocket Server with Plain Text Communication       ║
║  ⚠️  INTENTIONALLY INSECURE FOR DEMONSTRATION         ║
╚═══════════════════════════════════════════════════════╝

This server demonstrates INSECURE communication.
All messages are logged in PLAIN TEXT to show vulnerabilities.
"""

import asyncio
import websockets
import json
import sqlite3
from datetime import datetime
import sys
from typing import Dict, Set
import logging

# ==========================================
# CONFIGURATION
# ==========================================

HOST = '0.0.0.0'  # Listen on all network interfaces
PORT = 8765
DB_PATH = 'database.db'

# ==========================================
# LOGGING SETUP
# ==========================================

# Configure colorful console logging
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
    UNDERLINE = '\033[4m'

# ==========================================
# DATABASE MANAGEMENT
# ==========================================

class Database:
    def __init__(self, db_path):
        self.db_path = db_path
        self.init_database()
    
    def init_database(self):
        """Initialize database with users table"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        conn.commit()
        conn.close()
        logger.info(f"{Colors.GREEN}✓ Database initialized: {self.db_path}{Colors.ENDC}")
    
    def add_user(self, username):
        """Add a new user to the database"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        try:
            cursor.execute('INSERT INTO users (username) VALUES (?)', (username,))
            conn.commit()
            user_id = cursor.lastrowid
            logger.info(f"{Colors.CYAN}📝 User registered in DB: {username} (ID: {user_id}){Colors.ENDC}")
            return True
        except sqlite3.IntegrityError:
            # User already exists
            return False
        finally:
            conn.close()
    
    def user_exists(self, username):
        """Check if user exists in database"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        cursor.execute('SELECT id FROM users WHERE username = ?', (username,))
        exists = cursor.fetchone() is not None
        
        conn.close()
        return exists
    
    def get_all_users(self):
        """Get all registered users"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        cursor.execute('SELECT username, created_at FROM users')
        users = cursor.fetchall()
        
        conn.close()
        return users

# ==========================================
# CONNECTION MANAGEMENT
# ==========================================

class ConnectionManager:
    def __init__(self):
        # Map: websocket -> username
        self.connections: Dict = {}
        # Map: username -> websocket
        self.users: Dict = {}
    
    async def register(self, websocket, username):
        """Register a new connection"""
        self.connections[websocket] = username
        self.users[username] = websocket
        
        # Get client address
        try:
            remote_addr = websocket.remote_address
            ip = remote_addr[0] if remote_addr else "Unknown"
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
        return self.users.get(username)
    
    def get_online_users(self):
        """Get list of all online users"""
        return list(self.users.keys())
    
    async def broadcast(self, message, exclude=None):
        """Broadcast message to all connections except excluded"""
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
    
    def log_packet(self, source_ip, dest_ip, username, message_type, content=None, size=0):
        """
        ⚠️ PHASE 1: LOG EVERYTHING IN PLAIN TEXT
        This demonstrates what an attacker can see
        """
        timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        
        print(f"\n{Colors.HEADER}{'='*80}{Colors.ENDC}")
        print(f"{Colors.BOLD}[{timestamp}] PACKET INTERCEPTED{Colors.ENDC}")
        print(f"{Colors.CYAN}Source IP:{Colors.ENDC}      {source_ip}")
        print(f"{Colors.CYAN}Destination IP:{Colors.ENDC} {dest_ip}")
        print(f"{Colors.CYAN}Username:{Colors.ENDC}       {username}")
        print(f"{Colors.CYAN}Message Type:{Colors.ENDC}   {message_type}")
        print(f"{Colors.CYAN}Packet Size:{Colors.ENDC}    {size} bytes")
        
        if content:
            print(f"{Colors.RED}⚠️  PLAIN TEXT CONTENT:{Colors.ENDC}")
            print(f"{Colors.RED}    \"{content}\"{Colors.ENDC}")
        
        print(f"{Colors.HEADER}{'='*80}{Colors.ENDC}\n")
    
    async def handle_client(self, websocket):
        """Handle individual client connection"""
        username = None
        client_ip = "Unknown"
        
        try:
            # Get client IP
            try:
                client_ip = websocket.remote_address[0]
            except:
                pass
            
            async for message in websocket:
                data = json.loads(message)
                message_type = data.get('type')
                
                # Calculate packet size
                packet_size = len(message.encode('utf-8'))
                
                if message_type == 'register':
                    # Handle user registration
                    username = data.get('username')
                    
                    if not username:
                        await websocket.send(json.dumps({
                            'type': 'error',
                            'message': 'Username required'
                        }))
                        continue
                    
                    # Check if username is already taken
                    if username in self.manager.users:
                        await websocket.send(json.dumps({
                            'type': 'error',
                            'message': 'Username already taken'
                        }))
                        continue
                    
                    # Register user
                    user_ip = await self.manager.register(websocket, username)
                    self.db.add_user(username)
                    
                    # Log registration
                    self.log_packet(
                        source_ip=client_ip,
                        dest_ip='SERVER',
                        username=username,
                        message_type='REGISTRATION',
                        content=f"User '{username}' registered",
                        size=packet_size
                    )
                    
                    # Confirm registration
                    await websocket.send(json.dumps({
                        'type': 'registered',
                        'username': username
                    }))
                    
                    # Send current online users list
                    await websocket.send(json.dumps({
                        'type': 'users_list',
                        'users': self.manager.get_online_users()
                    }))
                    
                    # Notify others
                    await self.manager.broadcast({
                        'type': 'user_joined',
                        'username': username
                    }, exclude=websocket)
                
                elif message_type == 'message':
                    # Handle chat message
                    recipient = data.get('recipient')
                    content = data.get('content')
                    timestamp = data.get('timestamp')
                    
                    if not username:
                        continue
                    
                    # Get recipient's websocket
                    recipient_ws = self.manager.get_websocket(recipient)
                    
                    if recipient_ws:
                        # Get recipient IP
                        try:
                            recipient_ip = recipient_ws.remote_address[0]
                        except:
                            recipient_ip = "Unknown"
                        
                        # ⚠️ LOG PLAIN TEXT MESSAGE
                        self.log_packet(
                            source_ip=client_ip,
                            dest_ip=recipient_ip,
                            username=f"{username} → {recipient}",
                            message_type='CHAT MESSAGE',
                            content=content,
                            size=packet_size
                        )
                        
                        # Forward message to recipient
                        await recipient_ws.send(json.dumps({
                            'type': 'message',
                            'sender': username,
                            'content': content,
                            'timestamp': timestamp
                        }))
                    else:
                        # Recipient offline
                        await websocket.send(json.dumps({
                            'type': 'error',
                            'message': f'User {recipient} is offline'
                        }))
                
                elif message_type == 'typing':
                    # Handle typing indicator
                    recipient = data.get('recipient')
                    recipient_ws = self.manager.get_websocket(recipient)
                    
                    if recipient_ws:
                        await recipient_ws.send(json.dumps({
                            'type': 'typing',
                            'username': username
                        }))
                
                elif message_type == 'stop_typing':
                    # Handle stop typing
                    recipient = data.get('recipient')
                    recipient_ws = self.manager.get_websocket(recipient)
                    
                    if recipient_ws:
                        await recipient_ws.send(json.dumps({
                            'type': 'stop_typing',
                            'username': username
                        }))
        
        except websockets.exceptions.ConnectionClosed:
            pass
        except Exception as e:
            logger.error(f"{Colors.RED}Error: {e}{Colors.ENDC}")
        finally:
            # Unregister user
            username = self.manager.unregister(websocket)
            
            if username:
                # Notify others
                await self.manager.broadcast({
                    'type': 'user_left',
                    'username': username
                })
    
    async def start(self):
        """Start the WebSocket server"""
        print(f"\n{Colors.BOLD}{Colors.BLUE}{'='*80}{Colors.ENDC}")
        print(f"{Colors.BOLD}{Colors.BLUE}  SC CHAT SERVER - PHASE 1{Colors.ENDC}")
        print(f"{Colors.BOLD}{Colors.BLUE}  Plain Text Communication (Insecure)  {Colors.ENDC}")
        print(f"{Colors.BOLD}{Colors.BLUE}{'='*80}{Colors.ENDC}\n")
        
        print(f"{Colors.GREEN}Server Configuration:{Colors.ENDC}")
        print(f"  • Host: {HOST}")
        print(f"  • Port: {PORT}")
        print(f"  • Database: {DB_PATH}")
        print(f"  • Protocol: WebSocket (ws://)")
        print(f"\n{Colors.YELLOW}⚠️  WARNING: All messages are logged in PLAIN TEXT{Colors.ENDC}")
        print(f"{Colors.YELLOW}    This demonstrates security vulnerabilities!{Colors.ENDC}\n")
        
        async with websockets.serve(self.handle_client, HOST, PORT):
            logger.info(f"{Colors.GREEN}✓ Server started successfully!{Colors.ENDC}")
            logger.info(f"{Colors.CYAN}Waiting for connections...{Colors.ENDC}\n")
            await asyncio.Future()  # Run forever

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
