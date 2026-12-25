"""Tiny static server for local testing. Camera works on localhost in modern browsers."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import os

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
address = ("0.0.0.0", 8000)
print(f"Serving {ROOT} at http://localhost:8000")
print("For phone camera, deploy to HTTPS; plain HTTP over LAN is normally blocked by browsers.")
ThreadingHTTPServer(address, SimpleHTTPRequestHandler).serve_forever()
