import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen

BASE = "http://127.0.0.1:8787"

with urlopen(BASE, timeout=5) as response:
    assert response.status == 200
    assert b"Timo" in response.read()

with urlopen(f"{BASE}/api/health", timeout=5) as response:
    assert json.loads(response.read()) == {"status": "ok"}

request = Request(
    f"{BASE}/api/schedule/extract",
    data=json.dumps({"fileName": "schedule.png", "mimeType": "image/png", "dataBase64": ""}).encode(),
    headers={"Content-Type": "application/json"},
    method="POST",
)
try:
    urlopen(request, timeout=5)
    raise AssertionError("Schedule extraction should explain that AI setup is missing.")
except HTTPError as error:
    assert error.code == 503
    assert "manually" in json.loads(error.read())["error"]

print("Production smoke checks passed: static app, API health, and missing-key fallback.")
