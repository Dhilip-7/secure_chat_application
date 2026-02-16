#!/usr/bin/env python3
"""
Clear old encrypted messages from database

Run this to delete old messages that were encrypted with lost keys.
New messages sent after the localStorage fix will decrypt properly.
"""

import sqlite3
import os

db_path = 'database.db'

if not os.path.exists(db_path):
    print(f"❌ Database not found: {db_path}")
    exit(1)

print("🗑️  Clearing old encrypted messages...")

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Count messages before
cursor.execute('SELECT COUNT(*) FROM messages')
before_count = cursor.fetchone()[0]
print(f"📊 Messages before: {before_count}")

# Delete all messages
cursor.execute('DELETE FROM messages')
conn.commit()

# Count messages after
cursor.execute('SELECT COUNT(*) FROM messages')
after_count = cursor.fetchone()[0]
print(f"📊 Messages after: {after_count}")

conn.close()

print(f"✅ Deleted {before_count} old messages")
print("💡 Now send NEW messages - they will decrypt correctly!")
