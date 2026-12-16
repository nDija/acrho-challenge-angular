#!/usr/bin/env python3
"""Install static assets from GHCR without running the image or replacing the Caddy mount."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError
from urllib.request import urlopen

IMAGE = "ghcr.io/ndija/acrho-challenge-angular"
ROOT = Path("/mnt/datas/services/acrho-challenge")


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True).strip()


def describe_image(image):
    labels = json.loads(docker("image", "inspect", "--format", "{{json .Config.Labels}}", image)) or {}
    version = labels.get("org.opencontainers.image.version")
    revision = labels.get("org.opencontainers.image.revision")
    name = f"v{version}" if version else "version inconnue"
    commit = f" · commit {revision[:8]}" if revision else ""
    return f"Frontend {name}{commit} · image {image.removeprefix('sha256:')[:12]}"


def replace_file(source, destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=destination.parent, delete=False) as tmp:
        staged = Path(tmp.name)
    try:
        shutil.copyfile(source, staged)
        staged.chmod(0o644)
        os.replace(staged, destination)
    finally:
        staged.unlink(missing_ok=True)


def publish(site, front):
    files = {}
    for path in site.rglob("*"):
        relative = path.relative_to(site)
        if path.is_symlink() or (front / relative).is_symlink():
            raise ValueError(f"Unexpected symlink: {relative}")
        if path.is_file():
            files[relative.as_posix()] = path
    for name in ("index.html", "ngsw.json", "maintenance.html", "maintenance.json"):
        if name not in files or not files[name].stat().st_size:
            raise ValueError(f"Missing file: {name}")
    if not isinstance(json.loads(files["maintenance.json"].read_bytes())["enabled"], bool):
        raise ValueError("Invalid maintenance flag")
    hashes = json.loads(files["ngsw.json"].read_bytes())["hashTable"]
    if "/index.html" not in hashes or "/maintenance.json" in hashes:
        raise ValueError("Unexpected Angular service worker configuration")
    for url, expected in hashes.items():
        if hashlib.sha1(files[url.lstrip("/")].read_bytes()).hexdigest() != expected:
            raise ValueError(f"Invalid asset: {url}")

    # Older tabs may still request chunks from the previous release.
    if (front / "maintenance.json").exists():
        files.pop("maintenance.json")
    index = files.pop("index.html")
    manifest = files.pop("ngsw.json")
    for name, source in files.items():
        replace_file(source, front / name)
    replace_file(index, front / "index.html")
    replace_file(manifest, front / "ngsw.json")


def event(name, value):
    directory = os.getenv("ACRHO_NOTIFY_DIR")
    if directory:
        try:
            (Path(directory) / name).write_text(value)
        except OSError:
            print("Cannot record deployment event", file=sys.stderr)


def wait_ssr():
    # This legacy URL serves the Angular shell without querying Spring.
    for _ in range(15):
        try:
            with urlopen("http://127.0.0.1:4000/?course=1", timeout=2) as response:
                if b"<app-root" in response.read():
                    return
        except HTTPError as error:
            if error.code == 503 and b"Maintenance en cours" in error.read():
                return
        except OSError:
            pass
        time.sleep(1)
    raise RuntimeError("SSR unavailable")


def deploy(image, reference, compose, state):
    with tempfile.TemporaryDirectory(dir=state) as directory:
        site = Path(directory) / "site"
        container = docker("create", "--network=none", image, "/unused")
        try:
            docker("cp", container + ":/site", str(site))
        finally:
            docker("rm", container)
        publish(site, ROOT / "front")
        if compose.is_file():
            subprocess.run(
                ["docker", "compose", "-p", "acrho-ssr", "-f", str(compose),
                 "up", "-d", "--pull", "never", "ssr"],
                env={**os.environ, "ACRHO_IMAGE": reference}, check=True,
            )
            if docker("inspect", "--format", "{{.Image}}", "acrho-ssr-ssr-1") != image:
                raise RuntimeError("Unexpected SSR image")
            wait_ssr()


def update(state, reference):
    marker = state / "image"
    old = marker.read_text().strip() if marker.exists() else ""
    compose = ROOT / "compose.ssr.yaml"
    previous = old.removesuffix("-ssr")
    failed = state / "failed"
    event("pull", "started")
    try:
        docker("pull", "--quiet", reference)
    except subprocess.CalledProcessError:
        event("pull", "failed")
        raise
    event("pull", "ok")
    image = docker("image", "inspect", "--format", "{{.Id}}", reference)
    event("target", image)
    mode = image + ("-ssr" if compose.is_file() else "")
    description = describe_image(image)
    if old == mode:
        print(f"{description} · déjà installé")
        return
    if failed.exists() and failed.read_text().strip() == mode:
        print(f"{description} · image déjà rejetée")
        return
    can_restore = (bool(re.fullmatch(r"sha256:[0-9a-f]{64}", previous))
                   and old.endswith("-ssr") == compose.is_file())
    backup = IMAGE + ":previous"
    if can_restore:
        docker("tag", previous, backup)
    try:
        deploy(image, reference, compose, state)
        temporary = state / "image.next"
        temporary.write_text(mode)
        temporary.replace(marker)
    except Exception:
        if can_restore:
            event("rollback", "started")
            deploy(previous, backup, compose, state)
            event("rollback", "restored")
            failed.write_text(mode)
            print("Frontend · version précédente restaurée")
        raise
    failed.unlink(missing_ok=True)
    print(f"{description} · déploiement terminé")


def main(tag):
    import fcntl
    if tag != "latest" and not re.fullmatch("[0-9a-f]{40}", tag):
        raise ValueError("Expected latest or a full commit SHA")
    front = ROOT / "front"
    if not os.path.ismount("/mnt/datas") or not front.is_dir() or front.is_symlink():
        raise RuntimeError("Missing data mount or invalid frontend directory")
    state = ROOT / ".frontend-deploy"
    state.mkdir(exist_ok=True)
    with (state / "lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        update(state, f"{IMAGE}:{tag}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "latest")
