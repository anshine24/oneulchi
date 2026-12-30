"""집 PC에서 도는 프로그램. 앱에 담긴 자료를 가져와 글을 뽑고, Claude로 요약노트를 써서 앱에 돌려준다.

로그인할 때 창 없이 시작해 10초마다 새 자료가 있는지 묻는다. 받은 글과 기록은 이 PC의 data 폴더에만 남는다.
"""
import base64, hashlib, json, logging, logging.handlers, os, re, secrets, socket, subprocess, sys, time, urllib.error, urllib.request
from pathlib import Path

import book
import notes
import task
import tidy

HERE = Path(__file__).resolve().parent
DATA = HERE / "data"
CFG = {
    "url": "https://azsapxaewutuwyatdccb.supabase.co",
    "key": "sb_publishable_p9K9aHx03Qi7ZENLVrVLUA_MizW1mJh",  # 공개용 키
    "claude": str(Path.home() / ".local/bin/claude.exe"),
    "model": "sonnet",
    "ocr_python": os.path.expandvars(r"%LOCALAPPDATA%\oneulchi-ocr\venv-cpu\Scripts\python.exe"),
    "whisper_python": os.path.expandvars(r"%LOCALAPPDATA%\Programs\Python\Python311\python.exe"),
}
if (HERE / "config.json").exists():
    CFG.update(json.loads((HERE / "config.json").read_text("utf-8")))
NOWIN = getattr(subprocess, "CREATE_NO_WINDOW", 0)
log = logging.getLogger("oneulchi")


class Stop(Exception):
    """다시 해도 같은 결과라 앱에 까닭을 알리고 끝낸다."""


class Later(Exception):
    """잠시 뒤에 다시 하면 될 수 있다."""


# ── 앱 저장소 ──
def device_key():
    f = HERE / "key.txt"
    if not f.exists():
        f.write_text(secrets.token_hex(32))
    return f.read_text().strip()


def rpc(name, **args):
    req = urllib.request.Request(f"{CFG['url']}/rest/v1/rpc/{name}", json.dumps({"k": device_key(), **args}).encode(),
                                 {"apikey": CFG["key"], "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        body = r.read()
    return json.loads(body) if body else None


def run(cmd, timeout, **kw):
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith(("CLAUDE", "ANTHROPIC"))}
    env["PYTHONUTF8"] = "1"
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout,
                          env=env, creationflags=NOWIN, **kw)


# ── 글 뽑기. 결과는 [[시점(초) 또는 쪽 번호, 글], ...] ──
def video_info(vid):
    try:
        with urllib.request.urlopen(f"https://www.youtube.com/oembed?format=json&url=https://youtu.be/{vid}", timeout=20) as r:
            d = json.load(r)
        return d["title"], d["author_name"]
    except urllib.error.HTTPError as e:
        if e.code in (400, 401, 403, 404):
            raise Stop("영상을 열 수 없어요. 비공개이거나 지워진 영상일 수 있어요.")
        raise


def captions(vid):
    from youtube_transcript_api import YouTubeTranscriptApi, _errors as E
    try:
        all_ = list(YouTubeTranscriptApi().list(vid))
        if not all_:
            return None
        # 직접 올린 한국어, 자동 한국어, 직접 올린 다른 언어, 자동 다른 언어 순서
        t = min(all_, key=lambda t: (not t.language_code.startswith("ko"), t.is_generated))
        return [[int(s.start), s.text.replace("\n", " ")] for s in t.fetch()], t.is_generated
    except (E.TranscriptsDisabled, E.NoTranscriptFound):
        return None
    except (E.VideoUnavailable, E.VideoUnplayable, E.AgeRestricted, E.InvalidVideoId):
        raise Stop("영상을 열 수 없어요. 비공개, 회원 전용, 연령 제한 영상일 수 있어요.")
    except E.CouldNotRetrieveTranscript as e:
        raise Later(f"captions {type(e).__name__}")


def listen(vid, d):
    """자막이 없는 영상은 소리를 받아 Whisper로 옮긴다."""
    r = run([sys.executable, "-m", "yt_dlp", "-q", "--no-playlist", "--match-filter", "duration<7200 & !is_live", "-f", "ba[ext=m4a]/ba", "-o", str(d / "audio.%(ext)s"),
             f"https://youtu.be/{vid}"], 1800)
    f = next(d.glob("audio.*"), None)
    if not f:
        if r.returncode == 0:
            raise Stop("자막이 없고, 두 시간이 넘거나 실시간 영상이라 받아쓰지 못했어요.")
        raise Later("yt-dlp " + r.stderr[-200:])
    try:
        r = run([CFG["whisper_python"], "-m", "whisper", str(f), "--model", "large-v3-turbo", "--output_format", "json",
                 "--output_dir", str(d), "--verbose", "False"], 3 * 3600)
        out = d / "audio.json"
        if not out.exists():
            raise Later("whisper " + r.stderr[-200:])
        return [[int(s["start"]), s["text"].strip()] for s in json.loads(out.read_text("utf-8"))["segments"]]
    finally:
        f.unlink(missing_ok=True)


def read_video(m, d):
    title, who = video_info(m["vid"])
    got = captions(m["vid"])
    lines, how = (got[0], "자동 자막을 읽고 정리했습니다." if got[1] else "") if got else (listen(m["vid"], d), "자막이 없어 소리를 받아써서 정리했습니다.")
    if sum(len(x[1]) for x in lines) < 100:
        raise Stop("영상에 말이 거의 없어 노트로 만들 내용이 없어요.")
    n = lines[-1][0]
    return {"t": title, "w": f"유튜브 · {who} · {max(1, round(n / 60))}분", "from": f"근거 영상: {who}, {title}. {how}".strip(), "unit": "sec", "lines": lines}


def photo(p, need=True):
    """앱 보관함의 사진(사용자/자료/번호.jpg)을 이 PC의 data/자료/번호.jpg로 둔다. 책을 나눠도 같은 사진을 다시 받지 않는다."""
    x = re.fullmatch(r"[\w-]+/([\w-]+)/(\d+)\.jpg", p["p"])
    if not x:
        raise Stop("책 사진의 주소가 잘못됐어요. 사진을 다시 담아 주세요.")
    f = DATA / x[1] / f"{x[2]}.jpg"
    if need and not f.exists():
        f.parent.mkdir(parents=True, exist_ok=True)
        try:
            with urllib.request.urlopen(p["u"], timeout=60) as r:
                f.write_bytes(r.read())
        except urllib.error.HTTPError as e:
            raise Stop("책 사진을 내려받지 못했어요. 다시 시도를 눌러 주세요.") if e.code in (400, 403, 404) else Later(f"photo {e.code}")
        except KeyError:
            raise Stop("책 사진을 내려받지 못했어요. 다시 시도를 눌러 주세요.")
    return f


def read_pages(m, d, blank=False):
    """쪽마다 읽은 글. 한 번 읽은 사진은 옆에 둔 번호.txt를 쓴다."""
    files = [photo(p, need=False) for p in m["pages"]]
    todo = [i for i, f in enumerate(files) if not f.with_suffix(".txt").exists()]
    if todo:
        for i in todo:
            photo(m["pages"][i])
        r = run([CFG["ocr_python"], str(HERE / "ocr.py"), str(d / "ocr.json"), *(str(files[i]) for i in todo)], 300 + 15 * len(todo))
        if r.returncode:
            raise Later("ocr " + r.stderr[-300:])
        for i, t in zip(todo, json.loads((d / "ocr.json").read_text("utf-8"))):
            files[i].with_suffix(".txt").write_text(t, "utf-8")
    pages = [f.with_suffix(".txt").read_text("utf-8") for f in files]
    if not blank and not any(p.strip() for p in pages):
        raise Stop("사진에서 글자를 찾지 못했어요. 더 밝고 또렷하게 찍어 주세요.")
    return pages


def named(m):
    """담은 사람이 적은 제목. auto가 w면 담은 뒤에 고친 것이다."""
    return "" if m.get("auto") not in (None, "w") else m["t"]


def cut_book(m):
    """통째로 담은 책을 어디서 나눌지 정한다. 쪽은 나눠 올린 묶음(parts)이 먼저 읽어 두었다."""
    texts = []
    for x in m["parts"]:
        for n in range(1, x["n"] + 1):
            f = DATA / x["id"] / f"{n}.txt"
            if not re.fullmatch(r"[\w-]+", x["id"]) or not f.exists():
                raise Stop("읽지 못한 사진이 있어요. 다시 시도를 눌러 주세요.")
            texts.append(f.read_text("utf-8"))
    n = len(texts)
    listing = "\n".join(f'<사진 번호="{i + 1}">\n{book.gist(t)}\n</사진>' for i, t in enumerate(texts))
    try:
        out = ask_claude(f"책 제목: {named(m) or '적지 않음'}\n사진은 모두 {n}장입니다. 묶음으로 나누세요.\n{listing}{wish(m)}", "cut.md", book.CUTS)
        t = notes.title(out["title"])
        return {"cuts": book.cuts(out["parts"], n), **({"t": t} if m.get("auto") and t else {})}
    except Exception as e:
        if limited(e):
            raise
        log.info("cut %s %s", type(e).__name__, str(e)[:300])
        return {"cuts": book.even(n), "rough": True}


def clean_pages(m, d):
    """읽은 글을 사진과 대조해 바로잡고, 사람이 볼 곳을 골라 book.json에 둔다."""
    f = d / "book.json"
    if f.exists():
        return json.loads(f.read_text("utf-8"))
    raw, pages, ask = read_pages(m, d), [], []
    for a in range(0, len(raw), 5):
        part, done = raw[a:a + 5], d / f"tidy{a}.json"  # 중간에 멈춰도 한 만큼은 남는다
        if not done.exists():
            text = "\n".join(f'<쪽 번호="{i + 1}">\n{t}\n</쪽>' for i, t in enumerate(part))
            try:
                got = book.check(ask_claude(f"사진 {len(part)}장과, 기계가 그 사진에서 차례로 읽은 글입니다. 사진과 대조해 바로잡으세요.\n{book.MORE}\n\n{text}", "tidy.md", book.PAGES,
                                            [photo(p) for p in m["pages"][a:a + 5]], 300 + 60 * len(part)), part)
            except Exception as e:
                if limited(e):
                    raise
                log.info("clean %s %s", type(e).__name__, str(e)[:300])
                got = part, [{"i": i, "q": t, "all": True, "why": "사진과 맞는지 확인하지 못했어요"} for i, t in enumerate(part)]
            done.write_text(json.dumps(got, ensure_ascii=False), "utf-8")
        p, q = json.loads(done.read_text("utf-8"))
        pages += p
        ask += [{**x, "i": x["i"] + a} for x in q]
    out = {"pages": pages, "ask": ask}
    f.write_text(json.dumps(out, ensure_ascii=False), "utf-8")
    log.info("%s cleaned, %d pages, %d to check", m["id"], len(pages), len(ask))
    return out


def source(m, d):
    if m["k"] == "yt":
        f = d / "source.json"
        if not f.exists():
            f.write_text(json.dumps(read_video(m, d), ensure_ascii=False), "utf-8")
        return json.loads(f.read_text("utf-8"))
    if m["k"] == "pic":
        return {"from": f"근거: {m['t']}, 책 사진 {len(m['read'])}장", "unit": "page",
                "lines": [[i + 1, x] for i, t in enumerate(m["read"]) for x in t.split("\n") if x.strip()]}
    return {"from": "붙여 넣은 글", "unit": None, "lines": [[0, x] for x in m["text"].split("\n") if x.strip()]}


# ── 노트 쓰기 ──
def ask_claude(prompt, system="prompt.md", schema=notes.SCHEMA, images=(), timeout=1200):
    box = HERE / "empty"  # 다른 파일이 없는 폴더에서, 도구 없이 부른다. 자료 속 글이 PC에 무언가를 시킬 수 없다
    box.mkdir(exist_ok=True)
    cmd = [CFG["claude"], "-p", "--model", CFG["model"], "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence",
           "--disable-slash-commands", "--system-prompt-file", str(HERE / system), "--json-schema", json.dumps(schema)]
    if images:  # 사진은 글과 함께 메시지 하나로 넣는다
        pics = [{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": base64.b64encode(Path(f).read_bytes()).decode()}} for f in images]
        prompt = json.dumps({"type": "user", "message": {"role": "user", "content": [*pics, {"type": "text", "text": prompt}]}}) + "\n"
        cmd += ["--input-format", "stream-json", "--output-format", "stream-json", "--verbose"]
    else:
        cmd += ["--output-format", "json"]
    r = run(cmd, timeout, input=prompt, cwd=box)
    try:
        o = next(x for x in map(json.loads, filter(str.strip, reversed(r.stdout.splitlines()))) if x.get("type") == "result")
    except (ValueError, StopIteration):
        raise Later("claude " + (r.stderr or r.stdout)[-300:])
    if o.get("is_error") or not o.get("structured_output"):
        raise Later("claude " + str(o.get("result"))[:300])
    log.info("claude %.0fs, turns %s", o.get("duration_ms", 0) / 1000, o.get("num_turns"))
    return o["structured_output"]


def tidy_pages(raw, d):
    """메모에 넣을 글을 사진과 대조해 다듬는다. 어떤 까닭으로든 안 되면 읽은 글을 그대로 준다."""
    try:
        text = "\n".join(f'<쪽 번호="{i + 1}">\n{t}\n</쪽>' for i, t in enumerate(raw))
        out = ask_claude(f"사진 {len(raw)}장과, 기계가 그 사진에서 차례로 읽은 글입니다. 사진과 대조해 바로잡으세요.\n{text}", "tidy.md", tidy.SCHEMA,
                         [d / f"{i + 1}.jpg" for i in range(len(raw))], 300 + 60 * len(raw))
        (d / "tidy.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), "utf-8")
        pages, rough, back = tidy.build(out, raw)
        log.info("tidy: rough %d, numbers back %d, changed %d", rough, back, len(out["changed"]))
        return {"pages": pages, "rough": rough == len(raw)}
    except Exception as e:
        log.info("tidy %s %s", type(e).__name__, str(e)[:300])
        return {"pages": raw, "rough": True}


def kinds():
    """자료 종류별 기준. kinds 폴더에 이름.md를 더하면 종류가 늘어난다."""
    return {f.stem: f.read_text("utf-8").strip() for f in sorted((HERE / "kinds").glob("*.md"))}


def ask_note(prompt):
    """공통 기준(prompt.md) 뒤에 종류별 기준을 붙여, 자료에 맞는 것을 Claude가 고르게 한다."""
    all_ = kinds()
    full = DATA / "prompt_full.md"
    full.write_text((HERE / "prompt.md").read_text("utf-8") + "".join(f"\n## 종류: {k}\n{t}\n" for k, t in all_.items()), "utf-8")
    schema = json.loads(json.dumps(notes.SCHEMA))
    schema["properties"]["kind"]["enum"] = ["common", *all_]
    return ask_claude(prompt, full, schema)


def wish(m):
    """담은 사람이 적은 요청. 처음 적은 것과, 노트를 보고 고쳐 달라고 한 것."""
    l = [x for x in [m.get("req"), *(m.get("more") or [])] if x]
    if not l:
        return ""
    book = " 책이나 긴 글 전체에 대해 적은 것이라, 이 자료에 없는 내용에 관한 말은 넘기세요." if m.get("book") or m["k"] == "book" else ""
    return f"\n\n요청(자료를 담은 사람이 적음. 서로 다르면 뒤의 것이 최근).{book}\n" + "\n".join("- " + x for x in l) + "\n"


def again(m, bad, what):
    skip = " 요청대로 하느라 걸린 것은 그대로 두세요." if wish(m) else ""
    return f"검사에서 걸린 곳입니다. 이곳만 고쳐 {what}.{skip}\n" + "\n".join("- " + b for b in bad)


def write_note(m, src):
    text = notes.listing(src)
    if len(text) > 400_000:
        raise Stop("자료가 너무 길어요. 나눠서 담아 주세요.")
    draft = DATA / m["id"] / "draft.json"  # 문제를 만들다 막히면 다음 시도에서 노트는 다시 쓰지 않는다
    if m.get("ask") and draft.exists() and (kept := json.loads(draft.read_text("utf-8")))["ask"] == m["ask"]:
        note = kept["note"]
        note["task"] = write_tasks(m, note, text)
        return note
    prompt = f"<자료 제목=\"{named(m) or src.get('t', '')}\">\n{text}\n</자료>\n"
    if m.get("note"):
        prompt += f"\n꼭 넣을 것(담은 사람이 적음{', 책 전체에 대해 적은 것이라 이 자료에 없는 것은 넘기세요' if m.get('book') else ''}):\n{m['note']}\n"
    old = DATA / m["id"] / "raw.json"
    if m.get("more"):
        if old.exists():
            prompt += f"\n지난번에 쓴 노트:\n{old.read_text('utf-8')}\n"
    prompt += wish(m) + "\n이 자료로 요약노트를 만드세요."
    raw = ask_note(prompt)
    note, bad = notes.build(raw, src)
    log.info("kind %s", raw.get("kind"))
    if bad:
        log.info("first draft problems: %d", len(bad))
        raw2 = ask_note(prompt + f"\n\n직전에 쓴 노트:\n{json.dumps(raw, ensure_ascii=False)}\n\n" + again(m, bad, "전체를 다시 쓰세요"))
        note2, bad2 = notes.build(raw2, src)
        if note2 and (not note or len(bad2) <= len(bad)):
            raw, note, bad = raw2, note2, bad2
        log.info("second draft problems: %d", len(bad))
    if not note:
        raise Stop("자료의 글에 근거한 노트를 만들지 못했어요. 다시 시도해 보세요.")
    old.write_text(json.dumps(raw, ensure_ascii=False), "utf-8")
    note["title"], note["re"] = notes.title(raw.get("title")), notes.clean(raw.get("reply")) if wish(m) else ""
    draft.write_text(json.dumps({"ask": m.get("ask"), "note": note}, ensure_ascii=False), "utf-8")
    note["task"] = write_tasks(m, note, text)
    return note


def write_tasks(m, note, text):
    """카드마다 응용문제 하나. 앱은 문제 없이는 복습을 낼 수 없으므로, 부르지 못하면 자료를 통째로 다시 시도한다."""
    prompt = task.ask(note, text) + wish(m)
    raw = ask_claude(prompt, "task.md", task.SCHEMA)
    out, bad = task.build(raw, note, bool(wish(m)))
    log.info("task: %d of %d, problems %d", len(out), len(notes.cards(note)), len(bad))
    if bad:
        log.info("task problems: %s", " / ".join(b[:120] for b in bad))
        raw = ask_claude(prompt + f"\n\n직전에 만든 문제:\n{json.dumps(raw, ensure_ascii=False)}\n\n" + again(m, bad, "전체를 다시 쓰세요"), "task.md", task.SCHEMA)
        out2, bad = task.build(raw, note, bool(wish(m)))
        out = {**out, **out2}
        log.info("task again: %d, problems %d", len(out), len(bad))
    if not out and not (wish(m) and all(x["light"] for x in raw["cards"])):  # 문제를 내지 말라는 요청이면 비어 있어도 된다
        raise Later("task none")
    if wish(m):
        note["re"] = " ".join(filter(None, [note.get("re"), notes.clean(raw.get("reply"))]))
    if not note.get("re"):
        note.pop("re", None)
    return out


def fix_task(m, note, cid, want):
    """문제 하나를 새로 만든다. 지금 문제의 결함을 먼저 스스로 따져 보게 한다."""
    try:
        if m["k"] == "pic" and not m.get("read"):
            got = json.loads((DATA / m["id"] / "book.json").read_text("utf-8"))
            m = {**m, "read": book.fixed(got["pages"], got["ask"], m.get("fix") or [x["q"] for x in got["ask"]])}
        (DATA / m["id"]).mkdir(parents=True, exist_ok=True)
        text = notes.listing(source(m, DATA / m["id"]))
    except Exception as e:  # 카드만 있어도 만들 수 있다
        log.info("fix source %s", type(e).__name__)
        text = ""
    full = DATA / "fix_full.md"
    full.write_text((HERE / "task.md").read_text("utf-8") + (HERE / "fix.md").read_text("utf-8"), "utf-8")
    free = bool(task.SHAPE.search(wish(m) + (want.get("why") or "")))  # 형식을 바꿔 달라는 말이 있을 때만 검사를 느슨하게 한다
    prompt = task.ask_fix(note, cid, want, text if len(text) <= 150_000 else "") + wish(m)
    raw = ask_claude(prompt, full, task.FIX)
    out, bad = task.fixed(raw, note, cid, free)
    log.info("fix: problems %d %s", len(bad), " / ".join(b[:120] for b in bad))
    if bad:
        raw = ask_claude(prompt + f"\n\n직전에 만든 문제:\n{json.dumps(raw, ensure_ascii=False)}\n\n검사에서 걸린 곳입니다. 고쳐서 다시 쓰세요. 까닭이나 요청대로 하느라 걸린 것은 그대로 두세요.\n" + "\n".join("- " + b for b in bad), full, task.FIX)
        out2, bad2 = task.fixed(raw, note, cid, free)
        if out2 and (not out or len(bad2) <= len(bad)):
            out, bad = out2, bad2
        log.info("fix again: problems %d %s", len(bad), " / ".join(b[:120] for b in bad))
    if not out:
        raise Later("fix none")
    return out


# ── 한 건 처리 ──
def limited(e):
    return str(e).startswith("claude") and "limit" in str(e).lower()


def handle(m, job):
    d = DATA / m["id"]
    d.mkdir(parents=True, exist_ok=True)
    keep = {k: job[k] for k in ("t", "w", "pages") if job and job.get(k)}
    say = lambda s, **x: rpc("pc_put", id="job:" + m["id"], v={**keep, "n": m["ask"], "s": s, **x})
    try:
        if m.get("scan"):  # 메모는 읽은 글이 그대로 보이므로 한 번 다듬는다
            say("read")
            keep["pages"] = read_pages(m, d)
            say("tidy")
            keep.update(tidy_pages(keep["pages"], d))
            return say("check")
        if m.get("part"):  # 통째로 담은 책의 한 토막. 읽어만 둔다
            say("read")
            read_pages(m, d, blank=True)
            return say("done")
        if m["k"] == "book":
            say("write")
            return say("cut", **cut_book(m))
        if m["k"] == "pic" and not m.get("read"):
            keep.pop("pages", None)
            say("tidy")
            got = clean_pages(m, d)
            if got["ask"] and len(m.get("fix") or []) != len(got["ask"]):
                return say("check", ask=got["ask"])
            m = {**m, "read": book.fixed(got["pages"], got["ask"], m.get("fix") or [])}
        if m["k"] == "yt":
            say("read")
        src = source(m, d)
        keep.update({k: src[k] for k in ("t", "w") if src.get(k)})
        say("write")
        note = write_note(m, src)
        t = note.pop("title")
        if m.get("auto") and t and not src.get("t"):  # 제목을 비워 두고 담았다. 영상은 영상 제목이 있다
            keep["t"] = t
        rpc("pc_put", id="note:" + m["id"], v=note)
        say("done")
        log.info("%s done", m["id"])
    except Stop as e:
        log.info("%s stopped", m["id"])
        say("fail", why=str(e))


def fixes(tries):
    """앱에서 새로 만들어 달라고 한 문제를 하나 처리한다. 한 일이 있으면 True."""
    for x in rpc("pc_fixes"):
        key = (x["id"], x["c"], x["n"])
        n, at = tries.get(key, (0, 0))
        if time.time() < at:
            continue
        got = rpc("pc_note", id=x["id"])
        want = ((got or {}).get("mat", {}).get("tfix") or {}).get(x["c"]) or {}
        if want.get("n") != x["n"] or want.get("del"):
            continue
        try:
            if not task.card(got["note"], x["c"]):
                raise Stop("카드가 없어요")
            out = fix_task(got["mat"], got["note"], x["c"], want)
            rpc("pc_task", id=x["id"], c=x["c"], v={**out, "n": x["n"]})
            tries.pop(key, None)
            log.info("%s %s fixed", x["id"], x["c"])
        except Exception as e:
            n += 1
            tries[key] = (n, time.time() + min(3600, 120 * 2 ** n))
            log.info("%s %s fix try %d: %s %s", x["id"], x["c"], n, type(e).__name__, str(e)[:400])
            if isinstance(e, Stop) or n >= 4 and not limited(e):
                rpc("pc_task", id=x["id"], c=x["c"], v={"n": x["n"], "bad": True})
        return True
    return False


def main():
    DATA.mkdir(exist_ok=True)
    if "--hash" in sys.argv:
        return print(hashlib.sha256(device_key().encode()).hexdigest())
    if "--fix" in sys.argv:  # 앱에 넣지 않고 문제 하나만 새로 만들어 본다: --fix 자료.json(mat, note, c, want) 결과.json
        logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
        a = sys.argv[sys.argv.index("--fix") + 1:]
        x = json.loads(Path(a[0]).read_text("utf-8"))
        return Path(a[1]).write_text(json.dumps(fix_task(x["mat"], x["note"], x["c"], x["want"]), ensure_ascii=False, indent=1), "utf-8") and None
    if "--try" in sys.argv:  # 앱에 넣지 않고 한 건만 만들어 본다: --try 자료.json 결과.json
        logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
        a = sys.argv[sys.argv.index("--try") + 1:]
        m = json.loads(Path(a[0]).read_text("utf-8"))
        m.pop("ask", None)  # 시험은 늘 노트부터 새로 쓴다
        d = DATA / m["id"]
        d.mkdir(exist_ok=True)
        if m["k"] == "book":
            return Path(a[1]).write_text(json.dumps(cut_book(m), ensure_ascii=False, indent=1), "utf-8") and None
        if m["k"] == "pic" and not m.get("read"):
            got = {"pages": read_pages(m, d), "ask": []} if m.get("scan") else clean_pages(m, d)
            m["read"] = book.fixed(got["pages"], got["ask"], m.get("fix") or [x["q"] for x in got["ask"]])
        if m.get("scan"):
            return Path(a[1]).write_text(json.dumps({"raw": m["read"], **tidy_pages(m["read"], d)}, ensure_ascii=False, indent=1), "utf-8") and None
        return Path(a[1]).write_text(json.dumps(write_note(m, source(m, d)), ensure_ascii=False, indent=1), "utf-8") and None
    h = logging.handlers.RotatingFileHandler(HERE / "worker.log", maxBytes=500_000, backupCount=1, encoding="utf-8")
    logging.basicConfig(level=logging.INFO, handlers=[h], format="%(asctime)s %(message)s")
    lock = socket.socket()
    try:
        lock.bind(("127.0.0.1", 47653))  # 두 번 켜져도 하나만 돈다
    except OSError:
        return
    log.info("start")
    tries, off = {}, 0
    while True:
        try:
            rows, off = rpc("pc_list"), 0
        except Exception as e:
            off += 1
            if off in (1, 10):
                log.info("pull %s", e)
            rows = []
        did = False
        if not off:  # 문제 하나는 금방 끝나고 보면서 기다리는 일이라 노트보다 먼저 한다
            try:
                if fixes(tries):
                    continue
            except Exception as e:
                log.info("fixes %s", str(e)[:200])
        for x in rows:
            key = (x["id"], x["ask"])
            n, at = tries.get(key, (0, 0))
            if time.time() < at:
                continue
            try:
                got = rpc("pc_get", id=x["id"])  # 할 차례가 왔을 때 최신 내용을 받는다. 그사이 지웠으면 없다
            except Exception as e:
                log.info("get %s", e)
                break
            if not got or got["mat"].get("ask") != x["ask"]:
                continue
            m, j = got["mat"], got["job"] or {}
            try:
                handle(m, j)
                tries.pop(key, None)
            except Exception as e:  # 한 자료가 막혀도 나머지는 계속한다
                n += 1
                tries[key] = (n, time.time() + min(3600, 120 * 2 ** n))
                log.info("%s try %d: %s %s", m["id"], n, type(e).__name__, str(e)[:400])
                limit = limited(e)
                v = {**{k: j[k] for k in ("t", "w", "pages") if j.get(k)}, "n": m["ask"]}
                v.update({"s": "wait", "why": "Claude 사용량이 찼어요. 풀리면 이어서 만들어요." if limit else "잠시 막혀서 조금 뒤에 다시 해 봅니다."} if limit or n < 6
                         else {"s": "fail", "why": "여러 번 해 봤지만 만들지 못했어요. 나중에 다시 시도해 주세요."})
                try:
                    rpc("pc_put", id="job:" + m["id"], v=v)
                except Exception:
                    pass
            did = True  # 한 건마다 목록을 새로 받는다. 책을 읽는 사이에 담은 메모가 오래 기다리지 않게 한다
            break
        if did:
            continue
        if "--once" in sys.argv:
            return
        time.sleep(min(600, 10 * 2 ** min(off, 6)))


if __name__ == "__main__":
    main()
