"""Real HTTP requests on a private socket. No hosted target or credentials."""
from concurrent.futures import ThreadPoolExecutor
import base64
import hashlib
import hmac
import http.client
import json
import os
import secrets
import socket
import subprocess
import sys
import time
import uuid

directory = sys.argv[1]
endpoint = directory + "/rest.sock"
secret = secrets.token_hex(32)
group = "10000000-0000-4000-8000-000000000001"


def encode(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=")


def token(user):
    claims = dict(sub=user, role="authenticated", exp=int(time.time()) + 600)
    data = encode(b'{"alg":"HS256","typ":"JWT"}') + b"." + encode(json.dumps(claims).encode())
    return (data + b"." + encode(hmac.digest(secret.encode(), data, hashlib.sha256))).decode()


class Local(http.client.HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX)
        self.sock.settimeout(5)
        self.sock.connect(endpoint)


def request(jwt, table, status, method="GET", body=None):
    headers = {"Content-Type": "application/json"}
    if jwt:
        headers["Authorization"] = "Bearer " + jwt
    with_connection = Local("localhost")
    try:
        with_connection.request(method, "/" + table, json.dumps(body) if body else None, headers)
        response = with_connection.getresponse()
        if isinstance(status, tuple) and response.status in status:
            response.read()
            return response.status
        if response.status != status:
            raise AssertionError((method, table, response.status, status))
        return json.loads(response.read())
    finally:
        with_connection.close()


def check(user, jwt, active):
    memberships = request(jwt, "memberships", 200)
    groups = request(jwt, "groups", 200)
    if [(m["user_id"], m["group_id"]) for m in memberships] != ([(user, group)] if active else []):
        raise AssertionError("membership visibility")
    if [g["id"] for g in groups] != ([group] if active else []):
        raise AssertionError("group visibility")
    snapshot = request(jwt, "rpc/run_snapshot", 200, "POST")
    if bool(snapshot) != active:
        raise AssertionError("snapshot visibility")
    command = dict(g=group, request_id=str(uuid.uuid4()), command=dict(
        op="player", version=0, display_name="Fixture", roster_type="regular"))
    request(jwt, "rpc/save_run_change", 200 if active else 403, "POST", command)
    for table in ("players", "events", "event_attendance"):
        rows = request(jwt, table, 200)
        if rows and not active:
            raise AssertionError("unexpected data")
    for table, values in [("players", {"display_name": "Blocked"}),
                          ("events", {"title": "Blocked"}),
                          ("event_attendance", {"status": "yes"}),("groups", {"name": "Blocked"}),
                          ("memberships", {"role": "owner", "active": True})]:
        for method in ("POST", "PATCH", "DELETE"):
            request(jwt, table, 403, method, None if method == "DELETE" else values)


def concurrent_saves():
    member, owner = [token("00000000-0000-4000-8000-00000000000" + i) for i in ("3", "4")]

    def save(jwt, command, rid=None, status=200):
        payload = dict(g=group, request_id=rid or str(uuid.uuid4()), command=command)
        return request(jwt, "rpc/save_run_change", status, "POST", payload)

    run = dict(op="event", version=0, title="Concurrent test", starts_at="2025-02-01T12:00Z",
               target_team_size=4, status="scheduled")
    with ThreadPoolExecutor(2) as pool:
        rid = str(uuid.uuid4())
        first, second = pool.map(lambda _: save(member, run, rid), range(2))
        if first != second:
            raise AssertionError("concurrent retry duplicated booking")
        players = request(member, "players", 200)
        def respond(i, player, version, status=200):
            return save([member, owner][i], dict(op="rsvp", id=players[player]["id"],
                        event_id=first, version=version, status=["yes", "maybe"][i]), status=status)
        list(pool.map(lambda i: respond(i, i, 0), range(2)))
        results = list(pool.map(lambda i: respond(i, 0, 1, (200, 409)), range(2)))
        if sorted(results) != [200, 409]:
            raise AssertionError("lost RSVP update")
        if len(request(owner, "event_attendance", 200)) != 2:
            raise AssertionError("independent writes")
    print("concurrent retry, independent writes and conflict passed")


env = dict(PATH=os.environ["PATH"], PGRST_DB_URI="postgres://api_client@/postgres?host=" + directory,
           PGRST_DB_ANON_ROLE="anon", PGRST_SERVER_UNIX_SOCKET=endpoint,
           PGRST_JWT_SECRET=secret, PGRST_LOG_LEVEL="error")
server = subprocess.Popen(["postgrest"], env=env)
try:
    for _ in range(100):
        if server.poll() is not None:
            raise RuntimeError("PostgREST stopped")
        if os.path.exists(endpoint):
            try:
                request(None, "groups", 401)
                break
            except (ConnectionError, AssertionError):
                pass
        time.sleep(.05)
    for table in ("groups", "memberships", "players", "events", "event_attendance"):
        request(None, table, 401)
    for i, role in enumerate(["unapproved", "inactive", "member", "owner"], 1):
        user = "00000000-0000-4000-8000-00000000000" + str(i)
        jwt = token(user)
        check(user, jwt, i >= 3)
        print(role, "passed")
        if role == "member":
            for active in (False, True):
                subprocess.run(["psql", "-X", "-h", directory, "postgres", "-c",
                                f"update memberships set active={active} where user_id='{user}'"], check=True)
                check(user, jwt, active)
            print("same-token revocation and restoration passed")
    request(None, "rpc/save_run_change", 401, "POST", dict(
        g=group, request_id=str(uuid.uuid4()), command={"op": "player"}))
    concurrent_saves()
    if sys.argv[-1] == "integration":
        identities = ["00000000-0000-4000-8000-000000000003", "00000000-0000-4000-8000-000000000004"]
        subprocess.run(["npm", "run", "test:e2e"], check=True, env=dict(
            os.environ, TEST_SOCKET=endpoint, TEST_USERS=json.dumps([(i, token(i)) for i in identities])))
finally:
    server.terminate()
    server.wait(timeout=10)
