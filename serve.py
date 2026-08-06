#!/usr/bin/env python3
"""Serve the static project page with HTTP byte-range support for videos."""

from __future__ import annotations

import argparse
import os
import re
import shutil
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


RANGE_PATTERN = re.compile(r"^bytes=(\d*)-(\d*)$")


class RangeRequestHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionAbortedError, ConnectionResetError):
            # A browser may close a keep-alive connection before sending its
            # next request, particularly while replacing video range requests.
            return

    def send_head(self):  # noqa: PLR0911 - mirrors the standard library handler
        self._byte_range: tuple[int, int] | None = None
        path = self.translate_path(urlsplit(self.path).path)

        if os.path.isdir(path):
            if not urlsplit(self.path).path.endswith("/"):
                self.send_response(301)
                self.send_header("Location", urlsplit(self.path).path + "/")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return None
            for index in ("index.html", "index.htm"):
                candidate = os.path.join(path, index)
                if os.path.isfile(candidate):
                    path = candidate
                    break
            else:
                return self.list_directory(path)

        try:
            source = open(path, "rb")
        except OSError:
            self.send_error(404, "File not found")
            return None

        try:
            stat = os.fstat(source.fileno())
            size = stat.st_size
            content_type = self.guess_type(path)
            requested_range = self.headers.get("Range")

            if requested_range:
                parsed_range = self._parse_range(requested_range, size)
                if parsed_range is None:
                    source.close()
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return None

                start, end = parsed_range
                self._byte_range = (start, end)
                source.seek(start)
                self.send_response(206)
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                content_length = end - start + 1
            else:
                self.send_response(200)
                content_length = size

            self.send_header("Content-Type", content_type)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(content_length))
            self.send_header("Last-Modified", self.date_time_string(stat.st_mtime))
            self.end_headers()
            return source
        except Exception:
            source.close()
            raise

    @staticmethod
    def _parse_range(value: str, size: int) -> tuple[int, int] | None:
        match = RANGE_PATTERN.fullmatch(value.strip())
        if not match or size <= 0:
            return None

        start_text, end_text = match.groups()
        if not start_text and not end_text:
            return None

        if not start_text:
            suffix_length = int(end_text)
            if suffix_length <= 0:
                return None
            start = max(size - suffix_length, 0)
            return start, size - 1

        start = int(start_text)
        if start >= size:
            return None
        end = min(int(end_text), size - 1) if end_text else size - 1
        if end < start:
            return None
        return start, end

    def copyfile(self, source, outputfile):
        try:
            if self._byte_range is None:
                shutil.copyfileobj(source, outputfile)
                return

            start, end = self._byte_range
            remaining = end - start + 1
            while remaining:
                chunk = source.read(min(64 * 1024, remaining))
                if not chunk:
                    break
                outputfile.write(chunk)
                remaining -= len(chunk)
        except (BrokenPipeError, ConnectionAbortedError, ConnectionResetError):
            # Browsers routinely cancel an in-flight range request when the
            # user seeks again, pauses loading, or navigates away.
            return


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bind", default="127.0.0.1", help="address to bind (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="port to use (default: 8000)")
    parser.add_argument("--directory", type=Path, default=Path(__file__).resolve().parent, help="site directory")
    args = parser.parse_args()

    handler = partial(RangeRequestHandler, directory=str(args.directory.resolve()))
    with ThreadingHTTPServer((args.bind, args.port), handler) as server:
        print(f"Serving F-ERG at http://{args.bind}:{args.port}/")
        print("Video byte-range requests are enabled. Press Ctrl+C to stop.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")


if __name__ == "__main__":
    main()
