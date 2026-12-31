#!/usr/bin/env python3
"""Mint a Google Drive refresh token for the DZOFT automated backup.

Run this ONCE on your own computer. It opens Google's sign-in in your browser
(loopback redirect + PKCE, scope drive.file only) and shows the refresh token
in THIS terminal only, so you can paste it straight into the GitHub Actions
secret GOOGLE_OAUTH_REFRESH_TOKEN. Never paste the token into chat, e-mail or
a file you keep. The OAuth app must be "In production" first: in "Testing",
refresh tokens expire after 7 days. See docs/automated-drive-backup.md.

Usage:
  python tools/google_drive_oauth_setup.py
  (prompts for the Desktop-app client ID and client secret; the secret prompt
  does not echo. Or set GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET
  in your shell first.)
"""
from __future__ import annotations

import argparse
import base64
import getpass
import hashlib
import json
import os
import secrets
import sys
import urllib.parse
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer

SCOPE = "https://www.googleapis.com/auth/drive.file"
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"


def pkce_pair() -> tuple[str, str]:
    verifier = base64.urlsafe_b64encode(secrets.token_bytes(48)).rstrip(b"=").decode()
    challenge = base64.urlsafe_b64encode(
        hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    return verifier, challenge


def build_auth_url(client_id: str, redirect_uri: str, state: str, challenge: str) -> str:
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": SCOPE,
        "access_type": "offline",   # ask for a refresh token
        "prompt": "consent",        # always return one, even on re-runs
        "state": state,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
    }
    return AUTH_URL + "?" + urllib.parse.urlencode(params)


def exchange_code(client_id: str, client_secret: str, code: str,
                  redirect_uri: str, verifier: str, opener=urllib.request.urlopen) -> dict:
    body = urllib.parse.urlencode({
        "client_id": client_id,
        "client_secret": client_secret,
        "code": code,
        "redirect_uri": redirect_uri,
        "grant_type": "authorization_code",
        "code_verifier": verifier,
    }).encode()
    request = urllib.request.Request(
        TOKEN_URL, data=body, method="POST",
        headers={"Content-Type": "application/x-www-form-urlencoded"})
    with opener(request, timeout=60) as response:
        return json.loads(response.read())


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Mint the DZOFT Drive refresh token (local only)")
    parser.add_argument("--no-browser", action="store_true",
                        help="Print the sign-in URL instead of opening a browser")
    args = parser.parse_args(argv)

    client_id = os.environ.get("GOOGLE_OAUTH_CLIENT_ID") or input(
        "Desktop OAuth client ID (…apps.googleusercontent.com): ").strip()
    client_secret = os.environ.get("GOOGLE_OAUTH_CLIENT_SECRET") or getpass.getpass(
        "Desktop OAuth client secret (not echoed, not stored): ")
    if not client_id.endswith(".apps.googleusercontent.com") or not client_secret:
        print("ERROR: a Desktop-app client ID and secret are required.", file=sys.stderr)
        return 2

    state = secrets.token_urlsafe(24)
    verifier, challenge = pkce_pair()
    captured: dict = {}

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802 - http.server API
            query = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            captured.update({k: v[0] for k, v in query.items()})
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(
                "<p>DZOFT : autorisation reçue. Vous pouvez fermer cet onglet "
                "et revenir au terminal.</p>".encode())
        def log_message(self, *a):  # keep the code out of any log
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    redirect_uri = "http://127.0.0.1:%d/" % server.server_address[1]
    url = build_auth_url(client_id, redirect_uri, state, challenge)
    print("Opening Google sign-in (scope: drive.file only — files this app creates).")
    if args.no_browser or not webbrowser.open(url):
        print("Open this URL in your browser:\n" + url)
    server.timeout = 300
    server.handle_request()
    server.server_close()

    if captured.get("state") != state or not captured.get("code"):
        print("ERROR: Google did not return an authorization code "
              "(" + str(captured.get("error", "no code")) + "). Nothing was stored.",
              file=sys.stderr)
        return 1
    tokens = exchange_code(client_id, client_secret, captured["code"],
                           redirect_uri, verifier)
    refresh = tokens.get("refresh_token")
    if not refresh:
        print("ERROR: Google returned no refresh token. Revoke the app's access "
              "in your Google account, then run this again (consent is forced, "
              "so this is unusual).", file=sys.stderr)
        return 1
    print()
    print("=" * 72)
    print("GOOGLE_OAUTH_REFRESH_TOKEN (shown once, in this terminal only):")
    print(refresh)
    print("=" * 72)
    print("Paste it NOW directly into GitHub: rdzoagbe/dzoft → Settings →")
    print("Secrets and variables → Actions → GOOGLE_OAUTH_REFRESH_TOKEN.")
    print("Do not paste it into chat or keep it in a file. Clear this terminal")
    print("afterwards. Reminder: the OAuth app must be 'In production', or")
    print("this token expires after 7 days.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
