"""Claude가 쓴 초안을 검사하고 앱의 노트 형식(docs/note.js)으로 바꾼다."""
import json, re, unicodedata

S = {"type": "string"}
ITEM = {"type": "object", "additionalProperties": False, "required": ["q"], "properties": {
    "n": S, "p": S, "s": S, "a": S, "b": S, "c": S, "k": S, "x": {"type": "string", "description": "이해를 돕는 까닭, 맥락, 예시. 한두 문장"}, "q": {"type": "string", "description": "근거가 되는 자료 원문. 글자 그대로"},
    "blanks": {"type": "array", "description": "이 항목의 빈칸마다 하나", "items": {"type": "object", "additionalProperties": False, "required": ["a", "wrong"], "properties": {
        "a": {"type": "string", "description": "빈칸 말 그대로, 괄호 없이"}, "wrong": {"type": "array", "minItems": 3, "maxItems": 3, "items": S}}}}}}
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["goal", "kind", "flow", "title", "sub", "blocks"], "properties": {
    "goal": {"type": "string", "description": "이 자료로 무엇을 할 수 있게 되려는지 한 줄"},
    "kind": {"type": "string", "description": "자료 종류의 이름. 맞는 것이 없으면 common"},
    "flow": {"type": "array", "minItems": 1, "maxItems": 15, "description": "자료의 줄기를 처음부터 끝까지, 자료 순서대로 한 줄씩", "items": S},
    "title": {"type": "string", "description": "자료의 제목. 30자 안쪽"},
    "sub": S,
    "blocks": {"type": "array", "minItems": 1, "maxItems": 15, "items": {"type": "object", "additionalProperties": False, "required": ["type", "t"], "properties": {
        "type": {"enum": ["steps", "pairs", "table", "text", "fold", "pick", "talk"]}, "t": S,
        "items": {"type": "array", "items": ITEM},
        "head": {"type": "array", "items": S, "minItems": 3, "maxItems": 3},
        "groups": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["t", "items"], "properties": {"t": S, "items": {"type": "array", "items": ITEM}}}},
        "flow": {"type": "array", "description": "이 조각이 담은 줄기 번호, 1부터", "items": {"type": "integer"}},
        "lead": {"type": "string", "description": "카드 첫머리의 배경 설명 한두 문장"},
        "claim": {"type": "string", "description": "talk에만. 첫 주장이 외국어 문장으로 자료에 없을 때 그 한국어 주장, 있으면 빈 글"},
        "more": {"type": "boolean", "description": "true면 카드가 아니라 더 보기에만 나온다"},
        "tone": {"enum": ["fix", "here"]},
        "choices": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["t", "step"], "properties": {"t": S, "step": {"type": "integer", "description": "steps 항목 번호, 1부터"}}}}}}}}}
FIELDS = {"talk": "nkp", "steps": "nps", "pairs": "npx", "table": "nabc", "text": "px", "fold": "p"}
WHY = {"steps": "s", "table": "c", "pairs": "x"}  # 빈칸이 있는 항목의 설명 칸. talk는 lead만 쓴다
NEED = {"talk": "nkp", "steps": "np", "pairs": "np", "table": "nab", "text": "p", "fold": "p"}
# 빈칸을 둘 수 있는 곳
BLANK = {"talk": "p", "steps": "ps", "pairs": "p", "table": "nabc", "text": "p", "fold": ""}
MOST, FIT = 9, 6  # 카드 수, 카드 한 장의 항목 수. docs/note.js와 같은 값
RE = re.compile(r"\{(.+?)\}|\[(.+?)\]")
IDS = "abcdefghjklmnop"  # i는 앱이 맨 위 한 줄에 쓴다


def norm(s):
    """띄어쓰기와 문장부호는 무시하고 견준다. 글자 인식과 자막이 자주 빠뜨리기 때문이다."""
    return "".join(c for c in unicodedata.normalize("NFKC", str(s)).lower() if c.isalnum())


def label(src, at):
    return f"[{at // 60}:{at % 60:02d}] " if src["unit"] == "sec" else ""


def listing(src):
    """Claude에게 보여 줄 자료. 영상은 20초쯤씩 묶고, 책은 쪽마다 나눈다."""
    out, last = [], None
    for at, t in src["lines"]:
        t = " ".join(t.split())
        if src["unit"] == "sec" and last is not None and at - last < 20:
            out[-1] += " " + t
            continue
        if src["unit"] == "page" and at != last:
            out.append(f"--- {at}번째 사진 ---")
        out.append(label(src, at) + t)
        last = at
    return "\n".join(out)


class Finder:
    def __init__(self, src):
        self.text, self.at = "", []
        for at, t in src["lines"]:
            self.at.append((len(self.text), at))
            self.text += norm(t)

    def __call__(self, q):
        q = norm(re.sub(r"\[\d+:\d\d\]", " ", str(q)))
        i = self.text.find(q) if len(q) >= 6 else -1
        return None if i < 0 else max((a for a in self.at if a[0] <= i))[1]


def skipped(talks, src):
    """답안으로 쓴 문단에서 답안에 들어가지 않은 외국어 문장. 문단이 살아 있는 붙여 넣은 글에서만 본다."""
    if src["unit"]:
        return []
    words = lambda s: set(re.findall(r"[a-z']{2,}", s.lower().replace("’", "'")))
    have, out = [words(x) for t in talks for x in re.split(r"(?<=[.?!])\s+", t)], []
    for _, line in src["lines"]:
        l = [s for s in re.split(r"(?<=[.?!])\s+", re.sub(r"[*_>△]", "", line).strip()) if len(words(s)) >= 4 and not re.search("[가-힣]", s)]
        miss = [s for s in l if not any(len(words(s) & h) >= 0.7 * len(words(s)) for h in have)]
        if len(miss) < len(l):
            out += miss
    return out


def title(s, most=40):
    """자료에 붙일 제목. 너무 길면 낱말 사이에서 자른다."""
    s = " ".join(re.sub(r"[{}\[\]<>]", " ", str(s or "")).split()).strip("\"'“”‘’.")
    return s if len(s) <= most else (s[:most + 1].rsplit(" ", 1)[0][:most]).rstrip(" ,·:-")


def build(raw, src):
    """(노트, 고칠 점 목록). 근거를 찾지 못한 항목은 노트에서 빠진다. 쓸 수 없으면 노트는 None."""
    find, bad, out, evid, lost, total = Finder(src), [], [], {}, 0, 0
    clean = lambda s: " ".join(str(s or "").replace("<", "〈").replace(">", "〉").split())
    if RE.search(raw["sub"]):
        bad.append("sub에는 빈칸을 두지 않습니다.")
    opts, why = {}, {}
    steps = None  # pick이 가리킬 첫 steps의 (예전 번호 → 새 번호)

    def items(b, where, l):
        nonlocal lost, total
        kept = []
        for n, x in enumerate(l or []):
            here = f"{where} {n + 1}번째 항목"
            total += 1
            v = {k: clean(x.get(k)) for k in FIELDS[b["type"]]}
            if any(not v[k] for k in NEED[b["type"]]):
                bad.append(f"{here}: {', '.join(NEED[b['type']])} 칸을 모두 채우세요.")
                lost += 1
                continue
            for k, t in v.items():
                left = RE.sub("", t)
                if re.search(r"[{}\[\]]", left):
                    bad.append(f"{here}: 빈칸 괄호의 짝이 맞지 않습니다: {t}")
                    t = re.sub(r"[{}\[\]]", "", t)
                elif k not in BLANK[b["type"]] and RE.search(t):
                    bad.append(f"{here}: {k} 칸에는 빈칸을 두지 않습니다.")
                    t = re.sub(r"[{}\[\]]", "", t)
                v[k] = t
            if b["type"] == "pairs" and raw.get("kind") == "language" and not re.search("[가-힣]", v["p"]) and re.search(r"[A-Za-z]{2}", RE.sub("", v["p"])):
                bad.append(f"{here}: 외울 표현은 일부가 아니라 통째로 한 빈칸에 넣으세요: {v['p']}")
            at = find(x["q"])
            if at is None:
                bad.append(f"{here}: q를 자료에서 찾지 못했습니다. 이어진 한 부분을 글자 그대로 옮기세요: {x['q'][:80]}")
                lost += 1
                continue
            given = {norm(o["a"]): [clean(w) for w in o["wrong"]] for o in x.get("blanks") or []}
            wrong = {}
            for k, t in v.items():
                for j, w in enumerate(a or c for a, c in RE.findall(t)):
                    if raw.get("kind") == "language" and not re.search("[가-힣]", w):
                        continue  # 앱이 같은 노트의 다른 표현으로 선지를 채운다
                    o = given.get(norm(w)) or []
                    if len({norm(w), *map(norm, o)} - {""}) != 4 or any(re.search(r"[{}\[\]]", y) for y in o):
                        bad.append(f"{here}: 빈칸 '{w}'의 틀린 선지 세 개를 blanks에 서로 다르게 적으세요.")
                        continue
                    if len(w) > max(map(len, o)):
                        bad.append(f"{here}: 빈칸 '{w}'의 정답이 가장 깁니다. 틀린 선지 하나 이상을 정답만큼 길게 쓰세요.")
                    wrong[(k, j)] = o
            kept.append((n, v, at, x["q"], wrong))
        return kept

    # 카드의 수와 양. fold와 pick은 늘 더 보기에만 나온다
    decks = [b for b in raw["blocks"] if b["type"] not in ("fold", "pick") and not b.get("more")]
    if not decks:
        bad.append("카드가 한 장도 없습니다. 꼭 기억할 조각은 more 없이 쓰세요.")
    if len(decks) > MOST:
        bad.append(f"카드가 {len(decks)}장입니다. 덜 중요한 카드를 통째로 more로 보내 7장으로 줄이세요. 남기는 카드의 내용은 줄이지 않습니다.")
    for s in skipped([RE.sub(lambda m: m[1] or m[2], str(x.get("p") or "")) for b in decks if b["type"] == "talk" for x in b.get("items") or []], src):
        bad.append(f"답안에서 자료의 이 문장이 빠졌습니다. 줄이지 말고 그대로 넣으세요: {s}")
    # 카드가 넉넉히 찼으면 덜 중요한 이야기는 통째로 더 보기에 있어도 된다
    held = {n for b in (raw["blocks"] if len(decks) >= 7 else decks) for n in b.get("flow") or []}
    for n, f in enumerate(raw.get("flow") or []):
        if n + 1 not in held:
            bad.append(f"줄기 {n + 1}번 '{f}'이 카드에 없습니다. 맞는 카드에 넣고 그 카드의 flow에 번호를 적으세요.")
    for b in decks:
        l = [x for g in b.get("groups") or [] for x in g["items"]] if b["type"] == "table" else b.get("items") or []
        if len(l) > FIT:
            bad.append(f"'{b['t']}': 카드 한 장에 {len(l)}항목입니다. {FIT}항목까지 됩니다. 겹치는 항목을 합치거나, 이야기가 바뀌는 곳에서 카드를 나누세요. 흐름에 필요한 항목은 빼지 않습니다.")
        marks = [m for x in l for k in BLANK[b["type"]] for m in RE.findall(str(x.get(k) or ""))]
        if b["type"] == "talk" and "claim" not in b:
            bad.append(f"'{b['t']}': claim을 적으세요. 첫 주장이 외국어 문장으로 있으면 빈 글, 한국어로만 있으면 그 주장입니다.")
        if not b.get("lead"):
            bad.append(f"'{b['t']}': 카드 첫머리의 배경 설명(lead)을 한두 문장으로 적으세요.")
        for n, x in enumerate(l):
            k = WHY.get(b["type"])
            if k and not x.get(k) and any(RE.search(str(x.get(f) or "")) for f in BLANK[b["type"]]):  # 이어 주는 항목은 설명이 없어도 된다
                bad.append(f"'{b['t']}' {n + 1}번째 항목: {k}에 까닭, 맥락, 예시 가운데 하나를 적으세요.")
            # 문제를 풀면 그 항목의 설명이 보이므로, 같은 카드의 다른 답이 들어 있으면 안 된다
            for y in l:
                if y is not x:
                    for a, c in (m for f in BLANK[b["type"]] for m in RE.findall(str(y.get(f) or ""))):
                        if len(norm(a or c)) >= 2 and norm(a or c) in norm(RE.sub(" ", str(x.get(k or "x") or ""))):
                            bad.append(f"'{b['t']}' {n + 1}번째 항목: 설명에 같은 카드의 다른 답 '{a or c}'이 보입니다. 빈칸을 다른 말로 옮기거나 설명에 다른 내용을 쓰세요. 본문은 고치지 않습니다.")
        if not marks:
            bad.append(f"'{b['t']}': 카드에 빈칸이 없습니다. 가장 중요한 말에 빈칸을 두세요.")
        if sum(bool(a) for a, _ in marks) > 3:
            bad.append(f"'{b['t']}': {{말}}은 카드마다 2~3개만 씁니다. 덜 중요한 것은 [말]로 바꾸거나 빈칸을 없애세요.")

    for b in raw["blocks"]:
        more = {"more": True} if b.get("more") else {"lead": re.sub(r"[{}\[\]]", "", clean((f"주장: {b['claim'].strip().rstrip('.')}. 이 주장을 쓴 외국어 문장은 자료에 없습니다. " if b["type"] == "talk" and (b.get("claim") or "").strip() else "") + b["lead"]))} if b.get("lead") else {}
        ty, bid = b["type"], IDS[len(out)]
        where = f"'{b['t']}'"
        sec = lambda at: {"sec": at} if src["unit"] == "sec" else {}
        if ty == "pick":
            out.append(b)
            continue
        if ty == "table":
            if len(b.get("head") or []) != 3 or not b.get("groups"):
                bad.append(f"{where}: table에는 head 세 칸과 groups가 필요합니다.")
                continue
            g = []
            for j, x in enumerate(b["groups"]):
                k = items(b, f"{where} {x['t']}", x["items"])
                if k:
                    for i, (_, _, at, q, wrong) in enumerate(k):
                        evid[f"{bid}{len(g)}_{i}"] = [at, q]
                        opts.update({f"{bid}{len(g)}_{i}{f}-{n}": o for (f, n), o in wrong.items()})
                    g.append({"t": clean(x["t"]), "l": [{**{a: c for a, c in v.items() if c}, **sec(at)} for _, v, at, *_ in k]})
            if g:
                out.append({"type": ty, "id": bid, "t": clean(b["t"]), "head": [clean(h) for h in b["head"]], "g": g, **more})
            continue
        k = items(b, where, b.get("items"))
        if not k:
            continue
        for i, (_, _, at, q, wrong) in enumerate(k):
            evid[f"{bid}{i}"] = [at, q]
            if k[i][1].get("x"):
                why[f"{bid}{i}"] = k[i][1]["x"]
            opts.update({f"{bid}{i}{f if ty == 'steps' else ''}-{n}": o for (f, n), o in wrong.items()})
        o = {"type": ty, "id": bid, "t": clean(b["t"]), **more}
        if ty == "steps":
            o["l"] = [{**v, **sec(at)} for _, v, at, *_ in k]
            steps = steps or {n + 1: i for i, (n, *_) in enumerate(k)}
        elif ty == "talk":
            o["l"] = [[v["n"], v["k"], v["p"]] for _, v, *_ in k]
        elif ty == "pairs":
            o["l"] = [[v["n"], v["p"]] for _, v, *_ in k]
        else:
            o["l"] = [v["p"] for _, v, *_ in k]
            if ty == "text":
                o.update(sec(k[0][2]))
            else:
                del o["id"]
        out.append(o)
    final = []
    for o in out:
        if o["type"] == "pick":
            l = [[clean(c["t"]), steps[c["step"]]] for c in o.get("choices") or [] if steps and c["step"] in steps]
            if len(l) < 2 or any(x["type"] == "pick" for x in final):
                bad.append("pick은 steps가 있을 때 하나만 쓰고, choices의 step은 steps 항목 번호여야 합니다.")
                continue
            o = {"type": "pick", "t": clean(o["t"]), "tone": o.get("tone") or "fix", "l": l}
        final.append(o)

    # 빈칸 검사
    texts = [t for o in final for t in strings(o)]
    words = [a or c for t in texts for a, c in RE.findall(t)]
    # talk의 답에는 다른 빈칸의 답이 들어 있어도 되고, 더 보기는 문제를 풀 때 보이지 않는다
    seen = norm(" ".join([raw["sub"], *(RE.sub(" ", t) for o in final if not o.get("more") for t in (strings({**o, "l": [x[:2] for x in o["l"]]}) if o["type"] == "talk" else strings(o)))]))
    for w in dict.fromkeys(a or c for o in final if not o.get("more") for t in strings(o) for a, c in RE.findall(t)):
        if len(norm(w)) >= 3 and norm(w) in seen:
            bad.append(f"빈칸 '{w}'의 답이 노트의 다른 곳에 그대로 보입니다. 본문은 고치지 말고 빈칸을 다른 말로 옮기세요.")
    if not words:
        bad.append("빈칸이 하나도 없습니다.")
    note = {"sub": re.sub(r"[{}\[\]]", "", clean(raw["sub"])), "from": src["from"], "b": final, "d": why, "o": opts, "ev": evid}
    if not words or lost * 3 > total or len(json.dumps(note, ensure_ascii=False).encode()) > 200_000:
        note = None
    return note, bad


def strings(o):
    yield o["t"]
    for x in o.get("l", []):
        yield from (v for v in (x if isinstance(x, list) else x.values() if isinstance(x, dict) else [x]) if isinstance(v, str))
    for g in o.get("g", []):
        for x in g["l"]:
            yield from (v for v in x.values() if isinstance(v, str))
