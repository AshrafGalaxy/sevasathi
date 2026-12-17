"""Cross-platform, PC-agnostic runner for SevaSathi."""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT / "backend"
FRONTEND_DIR = ROOT / "frontend"


def find_backend_python() -> str:
    candidates = [
        BACKEND_DIR / ".venv" / "Scripts" / "python.exe",
        BACKEND_DIR / ".venv" / "bin" / "python",
    ]
    for path in candidates:
        if path.is_file():
            return str(path)
    return sys.executable


def find_npm() -> str:
    npm_cmd = shutil.which("npm")
    if not npm_cmd:
        raise RuntimeError("npm was not found on PATH.")
    return npm_cmd


def wait_for_health(url: str, timeout_seconds: int = 15) -> bool:
    deadline = time.time() + timeout_seconds
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.5)
    return False


def stop_process(proc: subprocess.Popen[bytes] | None) -> None:
    if proc is None or proc.poll() is not None:
        return
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()


def run_backend() -> int:
    python_exe = find_backend_python()
    print("Starting backend on http://127.0.0.1:8000", flush=True)
    cmd = [
        python_exe,
        "-m",
        "uvicorn",
        "app.main:app",
        "--reload",
        "--reload-dir",
        "app",
        "--host",
        "127.0.0.1",
        "--port",
        "8000",
    ]
    return subprocess.call(cmd, cwd=str(BACKEND_DIR))


def run_frontend() -> int:
    npm_cmd = find_npm()
    print("Starting frontend on http://localhost:5173", flush=True)
    cmd = [npm_cmd, "run", "dev", "--", "--port", "5173"]
    return subprocess.call(cmd, cwd=str(FRONTEND_DIR))


def run_demo() -> int:
    python_exe = find_backend_python()
    npm_cmd = find_npm()

    print("Starting SevaSathi demo...", flush=True)
    print("Backend:  http://127.0.0.1:8000", flush=True)
    print("Frontend: http://localhost:5173", flush=True)
    print("Press Ctrl+C to stop.", flush=True)

    backend_proc = subprocess.Popen(
        [
            python_exe,
            "-m",
            "uvicorn",
            "app.main:app",
            "--reload",
            "--reload-dir",
            "app",
            "--host",
            "127.0.0.1",
            "--port",
            "8000",
        ],
        cwd=str(BACKEND_DIR),
    )

    frontend_proc: subprocess.Popen[bytes] | None = None
    try:
        if not wait_for_health("http://127.0.0.1:8000/api/health"):
            print("Backend did not become ready in time.", flush=True)
            return 1

        frontend_proc = subprocess.Popen(
            [npm_cmd, "run", "dev", "--", "--port", "5173"],
            cwd=str(FRONTEND_DIR),
        )

        while backend_proc.poll() is None and frontend_proc.poll() is None:
            time.sleep(0.5)
        return 0
    except KeyboardInterrupt:
        print("Stopping servers...", flush=True)
        return 0
    finally:
        stop_process(frontend_proc)
        stop_process(backend_proc)
        print("Stopped.", flush=True)


def run_tests() -> int:
    python_exe = find_backend_python()
    npm_cmd = find_npm()

    env = os.environ.copy()
    env["PYTHONPATH"] = str(BACKEND_DIR)

    print("Running backend tests...", flush=True)
    rc = subprocess.call(
        [python_exe, "-m", "pytest", "-v"],
        cwd=str(BACKEND_DIR),
        env=env,
    )
    if rc != 0:
        return rc

    print("Running frontend lint...", flush=True)
    rc = subprocess.call([npm_cmd, "run", "lint"], cwd=str(FRONTEND_DIR))
    if rc != 0:
        return rc

    print("Running frontend tests...", flush=True)
    rc = subprocess.call([npm_cmd, "test"], cwd=str(FRONTEND_DIR))
    if rc != 0:
        return rc

    print("Building frontend...", flush=True)
    return subprocess.call([npm_cmd, "run", "build"], cwd=str(FRONTEND_DIR))


def main() -> int:
    action = sys.argv[1] if len(sys.argv) > 1 else "demo"
    actions = {
        "demo": run_demo,
        "backend": run_backend,
        "frontend": run_frontend,
        "test": run_tests,
    }
    if action not in actions:
        print("Usage: python scripts/run.py [demo|backend|frontend|test]")
        return 2
    return actions[action]()


if __name__ == "__main__":
    raise SystemExit(main())
