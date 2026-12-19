"""Local test server. Put this file next to index.html (same folder as style_v12.css and data/).
Run:  python serve.py        then open http://localhost:8000
Sends no-cache headers, so a normal refresh (F5) always loads your latest files."""
import http.server, socketserver, webbrowser, os, sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
os.chdir(os.path.dirname(os.path.abspath(__file__)))

class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        super().end_headers()
    def log_message(self, fmt, *a):
        if self.path.endswith((".json", ".html", ".css")) or "404" in fmt % a:
            super().log_message(fmt, *a)

socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("", PORT), H) as srv:
    url = f"http://localhost:{PORT}/index.html"
    print(f"Serving {os.getcwd()}\nOpen {url}   (Ctrl+C to stop)")
    if not os.path.exists("index.html"): print("WARNING: index.html not found in this folder")
    if not os.path.isdir("data"): print("WARNING: no data/ folder here - stock/ETF info will be empty")
    webbrowser.open(url)
    try: srv.serve_forever()
    except KeyboardInterrupt: print("\nStopped")
