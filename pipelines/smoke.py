"""Exercise the built SPA and proxy using only the Python standard library."""

import hashlib
import json
import re
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.request import urlopen, Request


class EchoAPI(BaseHTTPRequestHandler):
    def do_GET(self):
        self.echo(404 if self.path == "/api/missing" else 200)

    def do_POST(self):
        self.echo(201)

    def echo(self, status):
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({
            "path": self.path,
            "method": self.command,
            "type": self.headers.get("Content-Type"),
            "sha256": hashlib.sha256(body).hexdigest(),
        }).encode())


def check(base):
    def request(path, status=200, **kwargs):
        try:
            response = urlopen(Request(base + path, **kwargs), timeout=5)
        except HTTPError as error:
            response = error
        with response:
            assert response.status == status, (path, response.status, status)
            return response.read(), response.headers

    for attempt in range(30):
        try:
            request("/health/live")
            request("/health/ready")
            request("/api")
            break
        except (URLError, OSError, AssertionError):
            if attempt == 29:
                raise
            time.sleep(0.5)

    page, headers = request("/")
    assert b'id="root"' in page and "no-cache" in headers["Cache-Control"]
    assert request("/journal/today")[0] == page
    script = re.search(rb'src="(/static/js/main\.[a-f0-9]+\.js)"', page)[1].decode()
    data, headers = request(script)
    assert data and "immutable" in headers["Cache-Control"]
    request(script + ".map", 404)
    request("/static/missing.js", 404)

    for path in ("/api", "/api/users?limit=1&offset=0"):
        assert json.loads(request(path)[0])["path"] == path
    assert json.loads(request("/api/missing", 404)[0])["path"] == "/api/missing"
    body = (b'--test\r\nContent-Disposition: form-data; name="photo"; filename="meal.jpg"\r\n'
            b'Content-Type: image/jpeg\r\n\r\n' + b"x" * (8 * 1024**2) + b"\r\n--test--\r\n")
    content_type = "multipart/form-data; boundary=test"
    result, _ = request("/api/meals", 201, data=body, headers={"Content-Type": content_type})
    assert json.loads(result) == {
        "path": "/api/meals", "method": "POST", "type": content_type,
        "sha256": hashlib.sha256(body).hexdigest(),
    }
    print("Meal Coach SPA, assets, probes and API proxy passed")


if __name__ == "__main__":
    if sys.argv[1] == "serve":
        ThreadingHTTPServer(("0.0.0.0", 8080), EchoAPI).serve_forever()
    else:
        check(sys.argv[1])
