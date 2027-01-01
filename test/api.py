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


def token(user, session=None):
    claims = dict(sub=user, session_id=session or str(uuid.uuid4()), role="authenticated", exp=int(time.time()) + 600)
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
    removal = dict(op="remove", event_id=first, id=players[0]["id"], version=2)
    save(token("00000000-0000-4000-8000-000000000002"), removal, status=403)
    request(member, "rpc/save_run_change", 403, "POST",
            dict(g="10000000-0000-4000-8000-000000000002", request_id=str(uuid.uuid4()), command=removal))
    key = str(uuid.uuid4())
    assert save(member, removal, key) == save(member, removal, key)
    respond(1, 0, 2, 409)
    respond(1, 0, 3)
    save(member, removal, status=409)
    row = next(a for a in request(member, "event_attendance", 200) if a["player_id"] == removal["id"])
    assert row["version"] == 4 and row["removed_at"] is None and row["status"] == "maybe"
    print("versioned removal, retry, denial and re-add passed")
    print("concurrent retry, independent writes and conflict passed")


def play_checks():
    unknown, inactive, member, owner = [token("00000000-0000-4000-8000-00000000000" + i) for i in "1234"]
    other = "10000000-0000-4000-8000-000000000002"
    def sql(statement):
        subprocess.run(["psql", "-X", "-h", directory, "postgres", "-v", "ON_ERROR_STOP=1", "-c", statement], check=True)
    def run(**cmd):
        return request(member, "rpc/save_run_change", 200, "POST", dict(g=group, request_id=str(uuid.uuid4()), command=cmd))
    def event(title):
        return run(op="event", version=0, title=title, starts_at="2030-01-01T10:00Z", status="scheduled", target_team_size=4)
    e = event("Team race")
    def play(jwt, cmd, rid=None, status=200, g=group):
        return request(jwt, "rpc/save_play_change", status, "POST", dict(g=g, request_id=rid or str(uuid.uuid4()), command=dict(event_id=e, **cmd)))
    def read(jwt):
        return request(jwt, "rpc/event_play_snapshot", 200, "POST", dict(booking=e))
    a,b = [run(op="player", version=0, display_name="Race "+i, roster_type="guest", event_id=e) for i in "AB"]
    teams = dict(op="teams", version=0, teams=[[a],[b]])
    with ThreadPoolExecutor(2) as pool:
        def race(fn):
            return list(pool.map(fn, [member,owner]))
        assert sorted(race(lambda jwt: play(jwt, teams, status=(200,409)))) == [200,409]
        rid = str(uuid.uuid4())
        game = dict(op="game", version=0, a=[a], b=[b], winner_side="A", reviewed=1)
        one,two = race(lambda _: play(member,game,rid))
        assert one == two
        play(member,dict(game,winner_side="B"),rid,409)
        play(owner,game,rid,409)
        race(lambda jwt: play(jwt,game))
        assert [x["sequence"] for x in read(owner)["games"]] == [3,2,1]
        edit = dict(game,id=one,version=1,winner_side="B")
        archive = dict(op="archive",id=one,version=1,archived=True)
        assert sorted(race(lambda jwt: play(jwt, edit if jwt==member else archive,status=(200,409)))) == [200,409]
        results = race(lambda jwt: play(jwt,dict(teams,version=1),status=(200,409)) if jwt==member else
                       run(op="rsvp",id=b,event_id=e,status="maybe",version=1))
        assert read(owner)["revision"] == (2 if results[0]==200 else 1)
        play(member,dict(teams,version=read(owner)["revision"]),status=409)
    for table in ("games","soft_teams","game_players","game_lineups"):
        request(None, table, 401)
        assert request(owner,table,200)
        for method in ("POST","PATCH","DELETE"):
            request(member,table,(403,405),method,{"group_id":group} if method!="DELETE" else None)
    request(member,"changes",404)
    play(member,game,status=403,g=other)
    play(None,game,status=401)
    request(None,"rpc/event_play_snapshot",401,"POST",dict(booking=e))
    def stats(jwt, **bounds):
        return request(jwt, "rpc/stats_snapshot", 200, "POST", bounds)
    request(None, "rpc/stats_snapshot", 401, "POST")
    request(member, "rpc/stats_snapshot", 400, "POST", dict(from_time="2031-01-01",until_time="2030-01-01"))
    for jwt in (owner, member):
        snapshot = stats(jwt)
        assert snapshot["group_id"] == group
        assert {x["id"] for x in snapshot["games"]} == {x["id"] for x in read(jwt)["games"] if not x["archived_at"]}
        assert not stats(jwt, until_time="2030-01-01T10:00Z")["games"]
    sql("update memberships set active=false where role='member'")
    for jwt in (unknown,inactive,member):
        assert not read(jwt) and stats(jwt) is None
        play(jwt,game,rid,403)
        for table in ("games","soft_teams","game_players","game_lineups"):
            assert not request(jwt,table,200)
    sql("update memberships set active=true where user_id='00000000-0000-4000-8000-000000000003'")
    assert play(member,game,rid)==one
    sql(f"insert into memberships(group_id,user_id,role,active) values ('{other}','00000000-0000-4000-8000-000000000001','member',true)")
    assert not read(unknown) and stats(unknown)["games"] == [] and stats(unknown)["players"] == []
    assert stats(member)["games"]
    play(unknown,game,status=400,g=other)
    print("Play concurrency, journal, group isolation, revocation and retries passed")
    fixture = event("Eleven")
    for i in range(1,15):
        p=run(op="player",version=0,display_name=f"Court {i:02}",roster_type="regular",event_id=fixture if i<=11 else None)
        if i in (12,13):
            run(op="rsvp",version=0,id=p,event_id=fixture,status="no" if i==12 else "maybe")
    # A separate range for deterministic browser analytics, even when other tests add games.
    stats_event = run(op="event", version=0, title="Stats fixture", starts_at="2029-02-01T01:00Z",
                      status="completed", target_team_size=4)
    players = [run(op="player", version=0, display_name="Sample "+i, roster_type="regular",
                   event_id=stats_event) for i in "ABCDE"]
    for i,(left,right,side) in enumerate([("AB","CD","A"),("AC","BE","B"),("AB","CE","B")]):
        ids = dict(zip("ABCDE", players))
        command = dict(op="game", event_id=stats_event, version=0, reviewed=0,
                       a=[ids[k] for k in left], b=[ids[k] for k in right], winner_side=side)
        if i != 1:
            command.update(score_a=[11,0,9][i],score_b=[7,0,11][i])
        request(member, "rpc/save_play_change", 200, "POST",
                dict(g=group, request_id=str(uuid.uuid4()), command=command))
    for theme in ("dark","light"):
        court = run(op="event", version=0, title=theme+" court", starts_at="2031-01-07T23:00Z",
                    status="scheduled", target_team_size=4)
        if theme=="dark":
            roster=[run(op="player", version=0, display_name=name, roster_type="regular",event_id=court)
                    for name in "Jay Sam Leo Ben Eva Kim Max Ali Aman Kai Noah".split()]
        else:
            for player in roster:
                run(op="rsvp",version=0,id=player,event_id=court,status="yes")
        request(member,"rpc/save_play_change",200,"POST",dict(g=group,request_id=str(uuid.uuid4()),
            command=dict(op="teams",event_id=court,version=0,teams=[roster[:4],roster[4:8],roster[8:]])))
        os.environ["COURT_"+theme]=court
        recap=run(op="event", version=0, title="Evening basketball", location="North Gym",
                  starts_at="2032-01-07T00:00Z",status="completed",target_team_size=3)
        for player in roster[:8]:
            run(op="rsvp",version=0,id=player,event_id=recap,status="yes")
        teams=[roster[:3],roster[3:5],roster[5:8]]
        def record(**values):
            return request(member,"rpc/save_play_change",200,"POST",dict(g=group,request_id=str(uuid.uuid4()),
                command=dict(event_id=recap,version=0,**values)))
        record(op="teams",teams=teams)
        for left,right,score in [(1,2,7),(1,3,9),(2,3,8),(1,2,None)]:
            record(op="game",a=teams[left-1],b=teams[right-1],winner_side="A",reviewed=1,
                   source_team_a=left,source_team_b=right,source_soft_revision=1,
                   score_a=11 if score else None,score_b=score)
        os.environ["RECAP_"+theme]=recap
    os.environ["EMPTY_RECAP"]=run(op="event",version=0,title="Open gym",starts_at="2032-01-09T00:00Z",
        status="completed",target_team_size=4)
    profile=run(op="event",version=0,title="Friday pickup",starts_at="2033-02-05T00:00Z",
                status="completed",target_team_size=2)
    alex,blair,casey=[run(op="player",version=0,display_name=name,roster_type=kind,event_id=profile)
        for name,kind in [("Alex Vale","regular"),("Blair Hill","regular"),("Casey West","guest")]]
    for i,side in enumerate("ABABAABAB"+"AABAA"):
        game=dict(op="game",version=0,event_id=profile,reviewed=0,winner_side=side,
                  a=[alex,blair if i<9 else casey],b=[casey if i<9 else blair])
        request(member,"rpc/save_play_change",200,"POST",dict(g=group,request_id=str(uuid.uuid4()),command=game))
    # Toronto year boundary, two venues and known combinations of actual players.
    for index,when in enumerate(["2034-01-01T04:59Z","2034-01-01T05:00Z","2034-02-07T23:00Z","2034-03-14T23:00Z"]):
        rid=run(op="event",version=0,title="Winter League",location="West Court" if index==3 else "East Court",
                starts_at=when,status="completed",target_team_size=5)
        if index==0:
            ids=[run(op="player",version=0,display_name=name,roster_type="regular",event_id=rid)
                 for name in "Ari Bo Clem Drew Ellis Finn Gray Hayden Ira Jules".split()]
        else:
            for p in ids:
                run(op="rsvp",version=0,id=p,event_id=rid,status="yes")
        for j in range(4 if index else 1):
            i=(index-1)*4+j
            left=ids[:5]
            right=ids[5:]
            if i>=7:
                left[1],right[0]=right[0],left[1]
            if i>=9:
                right.pop()
            if j%2:
                left[3],right[2]=right[2],left[3]
            win=i in (0,1,3,4,6,7,9,11)
            values=dict(op="game",event_id=rid,version=0,reviewed=0,a=left,b=right,winner_side="A" if win else "B")
            if j==0:
                values.update(score_a=11 if win else 8,score_b=8 if win else 11)
            request(member,"rpc/save_play_change",200,"POST",dict(g=group,request_id=str(uuid.uuid4()),command=values))
    os.environ["STATS_EVENT"] = stats_event
    return fixture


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
    os.environ["TEST_EVENT"] = play_checks()
    if sys.argv[-1] == "integration":
        identities = ["00000000-0000-4000-8000-000000000003", "00000000-0000-4000-8000-000000000004"]
        subprocess.run(["npm", "run", "test:e2e"], check=True, env=dict(
            os.environ, TEST_SOCKET=endpoint, TEST_USERS=json.dumps([(i, token(i)) for i in identities])))
        for theme in ("dark","light"):
            rid=os.environ["RECAP_"+theme]
            games=request(token(identities[0]),"rpc/event_play_snapshot",200,"POST",dict(booking=rid))["games"]
            missed,corrected,*earlier=games
            assert missed["sequence"]==5 and len(earlier)==3
            assert corrected["version"]==4 and corrected["winner_side"]=="B" and not corrected["archived_at"]
            assert all(g["score_a"] is None and g["score_b"] is None for g in (corrected,missed))
            assert all(g["version"]==1 for g in earlier)
            print("Recap: correction, archive, restore, missed game, null scores and unchanged earlier games",theme)
            eid=os.environ["COURT_"+theme]
            snapshot=request(token(identities[0]),"rpc/event_play_snapshot",200,"POST",dict(booking=eid))
            pine,lake,ridge=snapshot["teams"]
            assert list(map(len,snapshot["teams"]))==[4,4,3] and snapshot["revision"]==1
            third,second,first=snapshot["games"]
            assert first["winner_side"]=="A" and (first["score_a"],first["score_b"])==(11,8)
            assert sorted(first["a"])==sorted(pine+[ridge[0]]) and first["b"]==lake
            assert second["a"]==pine and second["b"]==ridge+[lake[0]]
            assert second["score_a"] is None and second["score_b"] is None
            assert third["a"]==lake and third["b"]==pine
            assert len([a for a in snapshot["attendance"] if a["status"]=="yes"])==11
            print("Run Mode: three unique games, full credit, no RSVP or shared-team changes",theme)
    from live_api import verify_live
    verify_live(directory, request, token, group)
finally:
    server.terminate()
    server.wait(timeout=10)
