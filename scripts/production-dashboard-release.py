#!/usr/bin/python3
"""Install a verified static production dashboard bundle on the EC2 host."""

import fcntl
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
from urllib.parse import urlsplit


BUCKET = "agrowtrack-dashboard-releases-985539771936-us-east-1"
PUBLIC_CA = "/etc/ssl/certs/ca-certificates.crt"


def verify_input(site, revision, checksum, source_url):
    if site not in {"admin", "user"}:
        raise ValueError("Unknown dashboard")
    if not re.fullmatch(r"[0-9a-f]{40}", revision) or not re.fullmatch(r"[0-9a-f]{64}", checksum):
        raise ValueError("Invalid revision or SHA-256")
    url = urlsplit(source_url)
    hosts = {f"{BUCKET}.s3.amazonaws.com", f"{BUCKET}.s3.us-east-1.amazonaws.com"}
    if (
        url.scheme != "https"
        or url.netloc not in hosts
        or url.path != f"/production/{site}/{revision}.tar.gz"
        or not url.query
        or url.fragment
    ):
        raise ValueError("Release URL does not match the dashboard artifact")


def unpack(archive, release):
    size = 0
    with tarfile.open(archive, "r:gz") as bundle:
        for member in bundle:
            name = PurePosixPath(member.name)
            if name.is_absolute() or ".." in name.parts or "\\" in member.name:
                raise ValueError("Unexpected archive path")
            if member.isdir():
                (release / name).mkdir(parents=True, exist_ok=True)
                continue
            if not member.isfile() or not name.parts:
                raise ValueError("Only regular files and directories may be deployed")
            size += member.size
            if size > 128 * 1024 * 1024:
                raise ValueError("Expanded dashboard exceeds 128 MiB")
            target = release / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with bundle.extractfile(member) as data, target.open("xb") as output:
                shutil.copyfileobj(data, output)
            target.chmod(0o644)
    if not (release / "index.html").is_file():
        raise ValueError("Missing dashboard index")


def switch_release(current, release):
    link = current.with_name(".next-" + release.name)
    try:
        link.symlink_to(release)
        link.replace(current)
    finally:
        link.unlink(missing_ok=True)


def request(host, uri, *extra):
    return subprocess.check_output(
        [
            "/usr/bin/curl", "--noproxy", "*", "--cacert", PUBLIC_CA,
            "--resolve", f"{host}:443:127.0.0.1", "--fail", "--silent",
            "--show-error", "--max-time", "5", *extra, f"https://{host}{uri}",
        ]
    )


def health_check(site, release):
    host = f"{site}.agrowtein.com"
    expected = (release / "index.html").read_bytes()
    index = request(host, "/")
    if index != expected or request(host, "/dashboard/deployment-check") != expected:
        raise ValueError("Unexpected dashboard HTML or SPA response")
    asset = re.search(rb'src="(/assets/[^" ]+\.js)"', index)
    if not asset:
        raise ValueError("Dashboard entrypoint is missing")
    if b"content-type: application/javascript" not in request(host, asset[1].decode(), "-I").lower():
        raise ValueError("Dashboard JavaScript asset is unavailable")
    if site == "user" and b"content-type: application/javascript" not in request(host, "/sw.js", "-I").lower():
        raise ValueError("User service worker is unavailable")
    if json.loads(request(host, "/health")).get("message") != "Ok":
        raise ValueError("Production API health probe failed")


def keep_previous_assets(previous, release, metadata):
    asset_root = release / "assets"
    owned = [str(path.relative_to(asset_root)) for path in asset_root.rglob("*") if path.is_file()]
    previous_root = previous / "assets"
    manifest = metadata / f"{previous.name}.json"
    old = (
        json.loads(manifest.read_text(encoding="utf-8"))
        if manifest.is_file()
        else [str(path.relative_to(previous_root)) for path in previous_root.rglob("*") if path.is_file()]
    )
    for item in old:
        name = PurePosixPath(item)
        if name.is_absolute() or ".." in name.parts or not name.parts:
            continue
        source, target = previous_root / name, asset_root / name
        if source.is_file() and not source.is_symlink() and not target.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            os.link(source, target)
    (metadata / f"{release.name}.json").write_text(json.dumps(owned), encoding="utf-8")


def deploy(site, revision, checksum, source_url):
    verify_input(site, revision, checksum, source_url)
    os.umask(0o022)
    root = Path(f"/srv/agrowtrack-production/{site}")
    releases = (root / "releases").resolve(strict=True)
    current = root / "current"
    metadata = root / "release-assets"
    metadata.mkdir(mode=0o700, exist_ok=True)
    with (root / ".deployment.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        previous = current.resolve(strict=True)
        if not current.is_symlink() or previous.parent != releases:
            raise ValueError("Unexpected current release")
        release = Path(tempfile.mkdtemp(prefix=f"{revision}.", dir=releases))
        switched = False
        try:
            with tempfile.NamedTemporaryFile() as archive:
                result = subprocess.run(
                    [
                        "/usr/bin/curl", "--fail", "--silent", "--proto", "=https",
                        "--max-time", "75", "--max-filesize", str(64 * 1024 * 1024),
                        "--output", archive.name, source_url,
                    ],
                    check=False,
                )
                if result.returncode:
                    raise RuntimeError(f"Static artifact download failed with curl exit {result.returncode}")
                with open(archive.name, "rb") as downloaded:
                    digest = hashlib.sha256()
                    for block in iter(lambda: downloaded.read(1024 * 1024), b""):
                        digest.update(block)
                    if digest.hexdigest() != checksum:
                        raise ValueError("Dashboard SHA-256 mismatch")
                unpack(archive.name, release)
            keep_previous_assets(previous, release, metadata)
            release.chmod(0o755)
            switch_release(current, release)
            switched = True
            for attempt in range(3):
                try:
                    health_check(site, release)
                    break
                except (ValueError, subprocess.CalledProcessError):
                    if attempt == 2:
                        raise
                    time.sleep(2)
        except Exception:
            if switched:
                switch_release(current, previous)
                print(f"Restored previous {site} dashboard release", file=sys.stderr)
            shutil.rmtree(release)
            (metadata / f"{release.name}.json").unlink(missing_ok=True)
            raise
        print(f"Production {site} dashboard is healthy on {revision}")
        for old in releases.iterdir():
            if old not in {release, previous} and old.is_dir() and not old.is_symlink():
                if re.fullmatch(r"[0-9a-f]{40}\.[A-Za-z0-9_-]+", old.name):
                    shutil.rmtree(old)
                    (metadata / f"{old.name}.json").unlink(missing_ok=True)


if __name__ == "__main__":
    try:
        deploy(*sys.argv[1:])
    except (OSError, RuntimeError, ValueError, tarfile.TarError, subprocess.CalledProcessError) as error:
        print(f"Dashboard deployment failed: {error}", file=sys.stderr)
        sys.exit(1)
