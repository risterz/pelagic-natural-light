"""Serve the bundled browser game on this computer only."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--port", type=int, default=8000)
parser.add_argument("--no-browser", action="store_true")
options = parser.parse_args()
game = Path(__file__).resolve().parent / "game"
if not (game / "index.html").is_file():
    sys.exit("Can't find the game. Extract the whole ZIP before running it.")
handler = partial(SimpleHTTPRequestHandler, directory=str(game))
try:
    server = ThreadingHTTPServer(("127.0.0.1", options.port), handler)
except OSError as exc:
    sys.exit(f"Can't start Pelagic on port {options.port}: {exc}. Close any previous Pelagic launcher and try again.")
with server:
    address = f"http://127.0.0.1:{server.server_port}/"
    print(f"Pelagic: {address}\nKeep this window open while playing. Press Ctrl+C to stop.", flush=True)
    if not options.no_browser:
        try:
            webbrowser.open(address)
        except webbrowser.Error:
            print(f"Open {address} in your browser.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
