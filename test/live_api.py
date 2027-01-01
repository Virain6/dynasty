"""Isolated PostgREST checks. Use only the cluster supplied by test/postgres.sh."""
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
import os
import secrets
import subprocess
import time


def uid():
    return str(uuid4())


def verify_live(directory, request, token, group):
    assert directory.startswith("/tmp/")
    psql = ["psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-h", directory, "postgres"]

    def sql(statement):
        return subprocess.check_output(psql + ["-c", statement], text=True).strip()

    def account(n):
        return "00000000-0000-4000-8000-00000000000" + str(n)

    def session(n):
        return token(account(n)), dict(g=group, device=uid(), proof=secrets.token_hex(32))

    member, owner, peer = session(3), session(4), session(3)

    def rpc(client, name, body, status=200):
        return request(client[0], "rpc/" + name, status, "POST", body)

    def snapshot(client, court):
        return rpc(client, "live_snapshot", dict(g=group, court=court))

    def register(client, status=200):
        return rpc(client, "live_register", client[1], status)

    def run(command, status=200):
        return rpc(member, "save_run_change", dict(g=group, request_id=uid(), command=command), status)

    booking = dict(op="event", version=0, title="Synthetic shared court", status="in_progress",
                   starts_at="2031-01-01T17:00Z", target_team_size=4)
    event = run(booking)

    def play(command, status=200):
        return rpc(member, "save_play_change", dict(g=group, request_id=uid(),
                                                   command=dict(command, event_id=event)), status)

    def act(client, op, state, status=200, rid=None, **args):
        cmd = dict(op=op, event=event, **args)
        cmd.update({k: state[k] for k in ("court", "revision", "epoch") if k in state})
        return rpc(client, "live_command", dict(client[1], command=cmd, request_id=rid or uid()), status)

    def stats():
        return [x for x in rpc(member, "stats_snapshot", {})["games"] if x["event_id"] == event]

    for table in ("live_enabled", "live_actions", "live_devices", "live_courts", "live_transfers"):
        request(member[0], table, 404)
    register((None, member[1]), 401)
    register(member, 403)
    sql(f"insert into dynatasy_private.live_enabled values ('{group}')")
    for n in (1, 2):
        register(session(n), 403)
    assert register(member) == register(member)
    expiring = session(3)
    register(expiring)
    sql(f"update dynatasy_private.live_devices set registered_at=now()-interval '2 days', "
        f"expires_at=now()-interval '1 day' where id='{expiring[1]['device']}'")
    register(expiring, 403)
    register(peer)
    register(owner)
    register((token(account(3)), member[1]), 403)
    register((owner[0], member[1]), 403)
    register((member[0], dict(member[1], g="10000000-0000-4000-8000-000000000002")), 403)
    a, b, sub = [run(dict(op="player", version=0, display_name="Live " + letter,
                          roster_type="guest", event_id=event)) for letter in "ABC"]
    play(dict(op="teams", version=0, teams=[[a, sub], [b]]))
    draft = dict(sequence=0, draw=1, a=[a], b=[b], source_a=1, source_b=2)
    zero = dict(epoch=0, revision=0)
    act(member, "start", zero, 403, **draft)
    sql(f"update dynatasy_private.live_enabled set allow_starts=true where group_id='{group}'")
    act(member, "start", zero, 400, **dict(draft, b=[a]))
    act(member, "start", zero, 400, **dict(draft, b=[uid()]))
    act(member, "start", zero, 409, **dict(draft, draw=0))

    def race(fn, barrier=False):
        # On native PostgreSQL, hold the event row until TWO distinct HTTP
        # backends demonstrably overlap waiting for locks. Never infer from timing.
        with ThreadPoolExecutor(2) as pool:
            if not barrier or os.environ.get("DYNASTY_SERIAL_TEST") == "1":
                return list(pool.map(fn, [0, 1]))
            with subprocess.Popen(psql, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as blocker:
                try:
                    blocker.stdin.write(f"begin; select id from public.events where id='{event}' for update;\n")
                    blocker.stdin.flush()
                    assert blocker.stdout.readline().strip() == event
                    futures = [pool.submit(fn, i) for i in (0, 1)]
                    for _ in range(60):
                        if int(sql("select count(*) from pg_stat_activity where datname=current_database() "
                                   "and usename='api_client' and state='active' and wait_event_type='Lock'")) >= 2:
                            break
                        time.sleep(.05)
                    else:
                        raise AssertionError("two blocked native writers not observed")
                finally:
                    blocker.stdin.close()
                    blocker.wait(timeout=10)
            return [f.result() for f in futures]

    assert sorted(race(lambda i: act((member, peer)[i], "start", zero, (200,409), **draft), True)) == [200,409]
    court = sql(f"select id from dynatasy_private.live_courts where event_id='{event}'")
    state = snapshot(owner, court)
    scorer, watcher = (member, peer) if state["device"] == member[1]["device"] else (peer, member)
    assert not {"actor","proof_hash","session_id","game_key"} & state.keys()
    rpc(session(2), "live_snapshot", dict(g=group, court=court), 403)
    rpc(owner, "live_snapshot", dict(g=uid(), court=court), 403)
    point = dict(side="A", points=2)
    act(watcher, "point", state, 403, **point)
    act((scorer[0], dict(scorer[1], proof=secrets.token_hex(32))), "point", state, 403, **point)
    act(scorer, "point", state, 400, side="A", points=0)
    act(scorer, "point", state, 400, actor=account(4), **point)
    legacy = dict(op="game", version=0, a=[a], b=[b], reviewed=1, winner_side="A")
    play(legacy, 409)
    play(dict(legacy, reviewed_sequence=0), 409)
    run(dict(booking, version=1, id=event, status="completed"), 409)
    rid = uid()
    one, two = race(lambda _: act(scorer, "point", state, rid=rid, **point))
    assert one == two and one["score_a"] == 2
    act(scorer, "point", state, 409, rid=rid, side="B", points=1)
    act(scorer, "point", state, 409, **point)
    state = one
    assert sorted(race(lambda _: act(scorer, "point", state, (200,409), **point), True)) == [200,409]
    state = snapshot(owner, court)
    assert state["score_a"] == 4 and len(state["history"]) == 2
    state = act(scorer, "lineup", state, a=[sub], b=[b])
    act(scorer, "lineup", state, 400, a=[sub], b=[a,b])
    state = act(scorer, "lineup", state, a=[a], b=[b])
    assert snapshot(owner, court)["credit_a"] == [a,sub] and stats() == []
    target = owner[1]["device"]
    act(watcher, "recover", state, 403, target=target, reason="Lost device")
    for resolution in ("decline","cancel","expire","accept"):
        rid = uid()
        state = act(scorer, "offer", state, rid=rid, target=target)
        act(scorer, "point", state, 409, **point)
        act(watcher, "accept", state, 403, transfer=rid)
        if resolution == "expire":
            sql(f"update dynatasy_private.live_transfers set expires_at=now() where id='{rid}'")
            act(owner, "accept", state, 409, transfer=rid)
        if resolution == "accept":
            assert sorted(race(lambda _: act(owner, "accept", state, (200,409), transfer=rid), True)) == [200,409]
            state = snapshot(owner, court)
        else:
            state = act(scorer if resolution == "cancel" else owner, resolution, state, transfer=rid)
    assert state["epoch"] == 2 and state["score_a"] == 4
    act(scorer, "point", state, 403, **point)
    act(owner, "point", dict(state, epoch=1), 409, **point)
    # Return control to the old device, then simulate membership loss.
    rid = uid()
    state = act(owner, "offer", state, rid=rid, target=scorer[1]["device"])
    state = act(scorer, "accept", state, transfer=rid)
    sql(f"update public.memberships set active=false where user_id='{account(3)}'")
    act(scorer, "point", state, 403, **point)
    rpc(scorer, "live_snapshot", dict(g=group, court=court), 403)
    sql(f"update public.memberships set active=true where user_id='{account(3)}'")
    act(scorer, "point", state, 403, **point)
    rid = uid()
    state = act(owner, "recover", state, rid=rid, target=target, reason="Lost device")
    state = act(owner, "accept", state, transfer=rid)
    assert state["epoch"] == 4
    assert sql(f"select status from dynatasy_private.live_transfers where id='{rid}' and reason='Lost device'")=="accepted"
    state = act(owner, "adjust", state, a=5, b=5)
    act(owner, "finish", state, 400, winner="A")
    state = act(owner, "adjust", state, a=7, b=5)
    act(owner, "finish", state, 400, winner="B")
    rid = uid()
    finished, replay = race(lambda _: act(owner, "finish", state, rid=rid, winner="A"), True)
    assert finished == replay and finished["result"]
    act(owner, "finish", state, 409, winner="A")
    play(legacy, 409)
    game, = stats()
    assert game["id"]==finished["result"] and game["a"]==[a,sub] and game["b"]==[b]
    assert (game["score_a"],game["score_b"])==(7,5)
    state = act(owner, "start", zero, **dict(draft,sequence=1))
    edit = dict(legacy, id=game["id"],version=1, a=[a,sub],winner_side="B")
    play(edit)
    assert stats()[0]["winner_side"]=="B"
    for version, archive in ((2,True),(3,False)):
        play(dict(op="archive",id=game["id"],version=version,archived=archive))
        assert len(stats())==int(not archive)
    play(dict(op="teams", version=1, teams=[[a],[b,sub]]))
    sql(f"update dynatasy_private.live_enabled set allow_starts=false where group_id='{group}'")
    state = act(owner,"point",state,**point)
    state = act(owner,"reset",state)
    act(owner,"finish",state,409,winner="B")
    act(owner,"finish",state,409,winner="B",reviewed=1)
    act(owner,"finish",state,winner="B",reviewed=2)
    assert len(stats())==2 and all(x["score_a"] is None and x["score_b"] is None for x in stats())
    assert sql(f"select count(*) from dynatasy_private.live_actions where court_id='{court}'")==str(finished["revision"])
    readback = rpc(member,"event_play_snapshot",dict(booking=event))
    assert readback["teams"] == [[a],[b,sub]] and readback["revision"] == 2
    assert readback["games"][0]["source_soft_revision"] == 1
    assert readback["games"][0]["a"] == [a] and readback["games"][0]["b"] == [b]
    assert len(readback["attendance"]) == 3
    with open("scripts/verify-p5a.sql", encoding="utf8") as checks:
        sql(checks.read())
    play(dict(legacy,reviewed=2,reviewed_sequence=1),409)
    # Two previous completed games and their credits must survive abandonment.
    sql(f"update dynatasy_private.live_enabled set allow_starts=true where group_id='{group}'")
    fresh, observer = session(3), session(3)
    register(fresh)
    register(observer)
    start = dict(draft, sequence=2, draw=2)
    ordinary = dict(legacy, reviewed=2, reviewed_sequence=2)
    def current():
        return next(x for x in rpc(owner, "run_snapshot", {})["events"] if x["id"] == event)

    def records():
        data = rpc(member, "event_play_snapshot", dict(booking=event))
        return (data["games"], data["teams"], sorted(data["attendance"], key=lambda r:r["player_id"]),
                sorted(stats(), key=lambda r:r["id"]))

    baseline = records()
    state = act(fresh, "start", zero, **start)
    state = act(fresh, "lineup", state, a=[sub], b=[b])
    point_id = uid()
    last = state
    state = act(fresh, "point", last, rid=point_id, **point)
    before = snapshot(owner, state["court"])
    assert before["status"] == "active"
    act(observer, "abandon", state, 403, reason="Wrong device")
    act(fresh, "abandon", state, 400)
    for reason in ("  \t", None, "x"*257):
        act(fresh, "abandon", state, 400, reason=reason)
    act(fresh, "abandon", last, 409, reason="Stale")
    transfer = uid()
    state = act(fresh, "offer", state, rid=transfer, target=target)
    reason = "Court closed early"
    rid = uid()
    abandoned, again = race(lambda _: act(fresh, "abandon", state, rid=rid, reason=reason), True)
    assert abandoned == again and abandoned["status"] == "abandoned" and abandoned["result"] is None
    act(fresh, "abandon", state, 409, rid=rid, reason="Changed reason")
    act(fresh, "point", last, 409, rid=point_id, **point)
    dead = state["court"]
    assert snapshot(owner, dead) == dict(court=dead, event=event, status="abandoned",
                                         revision=abandoned["revision"])
    for op, args in (("point",point), ("finish",dict(winner="A")), ("abandon",dict(reason=reason))):
        act(fresh, op, abandoned, 409, **args)
    act(owner, "accept", state, 409, transfer=transfer)
    assert sql(f"select status from dynatasy_private.live_transfers where id='{transfer}'") == "invalidated"
    assert sql(f"""select count(*) from dynatasy_private.live_courts
        where id='{dead}' and status='abandoned' and abandoned_by='{account(3)}'
          and abandoned_at is not null and abandonment_reason='{reason}' and result_id is null
          and score_a=2 and score_b=0 and lineup_a=array['{sub}'::uuid]
          and credit_a=array['{a}'::uuid,'{sub}'::uuid] and credit_b=array['{b}'::uuid]""") == "1"
    assert records() == baseline and current()["game_sequence_counter"] == 2
    generation = current()["live_generation"]
    assert generation
    act(fresh, "start", zero, 409, **start)
    play(legacy,409)
    play(ordinary,409)
    run(dict(booking, version=1, id=event, status="completed"),409)

    # Expired scoring device cannot mutate. Recovery keeps the confirmed state.
    state = act(fresh, "start", zero, **start, generation=generation)
    state = act(fresh, "point", state, **point)
    state = act(fresh, "lineup", state, a=[sub], b=[b])
    before = snapshot(owner, state["court"])
    sql(f"update dynatasy_private.live_devices set registered_at=now()-interval '2 days', "
        f"expires_at=now()-interval '1 day' where id='{fresh[1]['device']}'")
    act(fresh, "point", state, 403, **point)
    act(fresh, "abandon", state, 403, reason=reason)
    rid = uid()
    state = act(owner, "recover", state, rid=rid, target=target, reason="Expired registration")
    act(owner, "point", state, 403, **point)
    state = act(owner, "accept", state, transfer=rid)
    after = snapshot(owner, state["court"])
    assert after["epoch"] == before["epoch"]+1 and after["device"] == target
    for key in ("score_a","score_b","a","b","credit_a","credit_b","history","sequence","draw"):
        assert before[key] == after[key]
    state = act(owner, "point", state, **point)
    assert state["score_a"] == 4
    act(owner, "abandon", state, reason=reason)
    assert records() == baseline
    play(dict(ordinary,reviewed_generation=generation),409)
    act(observer, "start", zero, 409, **start, generation=generation)

    # Owner can terminate a different scorer's court without taking control.
    state = act(observer, "start", zero, **start, generation=current()["live_generation"])
    state = act(observer, "point", state, **point)
    act(owner, "abandon", state, reason=reason)
    assert records() == baseline
    assert sql(f"select abandoned_by from dynatasy_private.live_courts where id='{state['court']}'")==account(4)

    # Both terminal commands target one revision. Only one can commit.
    state = act(observer, "start", zero, **start, generation=current()["live_generation"])
    state = act(observer, "point", state, **point)
    def terminal(i):
        if i:
            return act(owner,"abandon",state,(200,409),reason=reason)
        return act(observer,"finish",state,(200,409),winner="A")
    outcomes = race(terminal, True)
    assert sorted(outcomes) == [200,409]
    terminal_state = snapshot(owner,state["court"])
    official = int(outcomes[0]==200)
    assert terminal_state["status"] == ("completed" if official else "abandoned")
    assert len(stats()) == 2+official and current()["game_sequence_counter"] == 2+official
    if not official:
        assert records() == baseline
    state = act(owner, "start", zero, **dict(start,sequence=2+official,generation=current()["live_generation"]))
    done = act(owner, "finish", state, winner="B")
    assert done["status"] == "completed" and len(stats()) == 3+official
    act(owner,"abandon",done,409,reason=reason)
    with open("scripts/verify-p5a.sql", encoding="utf8") as checks:
        sql(checks.read())
    play(dict(ordinary,reviewed_sequence=3+official,reviewed_generation=current()["live_generation"]))
    run(dict(booking, version=current()["version"], id=event, status="completed"))
    assert current()["status"] == "completed"
    print("Abandonment, expiry recovery, stale clients, terminal race and subsequent games passed")
    print("Live foundation passed", "serialized" if os.environ.get("DYNASTY_SERIAL_TEST")=="1" else "parallel lock overlap verified")
