"""Claude가 쓴 초안을 검사하고 앱의 노트 형식(docs/note.js)으로 바꾼다."""
import json, re, unicodedata

S = {"type": "string"}
ITEM = {"type": "object", "additionalProperties": False, "required": ["q"], "properties": {
    "n": S, "p": S, "s": S, "a": S, "b": S, "c": S, "k": S, "x": {"type": "string", "description": "이해를 돕는 까닭, 맥락, 예시. 한두 문장"}, "q": {"type": "string", "description": "근거가 되는 자료 원문. 글자 그대로"}}}
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["goal", "kind", "flow", "title", "sub", "blocks", "reply"], "properties": {
    "goal": {"type": "string", "description": "이 자료로 무엇을 할 수 있게 되려는지 한 줄"},
    "kind": {"type": "string", "description": "자료 종류의 이름. 맞는 것이 없으면 common"},
    "flow": {"type": "array", "minItems": 1, "maxItems": 15, "description": "자료의 줄기를 처음부터 끝까지, 자료 순서대로 한 줄씩", "items": S},
    "title": {"type": "string", "description": "자료의 제목. 30자 안쪽"},
    "sub": S,
    "reply": {"type": "string", "description": "요청을 어떻게 반영했는지. 요청이 없으면 빈 글"},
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
WHY = {"steps": "s", "table": "c", "pairs": "x"}  # 설명 칸. talk는 lead에만 쓴다
NEED = {"talk": "nkp", "steps": "np", "pairs": "np", "table": "nab", "text": "p", "fold": "p"}
MOST, FIT = 9, 6  # 카드 수, 카드 한 장의 항목 수. docs/note.js와 같은 값
RE = re.compile(r"\{(.+?)\}|\[(.+?)\]", re.S)  # 외울 외국어 표현. {}는 카드에서 색이 들어간다
COUNT = ["두", "세", "네", "다섯", "여섯"]
LINES = "psx"  # 줄바꿈이 보이는 칸
IDS = "abcdefghjklmnop"  # i는 앱이 맨 위 한 줄에 쓴다


def norm(s):
    """띄어쓰기와 문장부호는 무시하고 견준다. 글자 인식과 자막이 자주 빠뜨리기 때문이다."""
    return "".join(c for c in unicodedata.normalize("NFKC", str(s)).lower() if c.isalnum())


def clean(s, lines=False):
    """꺾쇠와 겹친 띄어쓰기를 없앤다. lines면 구분되는 내용 사이의 줄바꿈은 남긴다."""
    s = str(s or "").replace("<", "〈").replace(">", "〉").replace("\\n", "\n")
    return "\n".join(filter(None, (" ".join(l.split()) for l in s.split("\n")))) if lines else " ".join(s.split())


def spread(s):
    """우리말 문장이 이어지면 새 문장 앞에서 줄을 바꾼다."""
    return re.sub(r"(?<=[가-힣][.?!]) +(?=\S)", "\n", s)


def foreign(s):
    return bool(re.search("[A-Za-z]{2}", s)) and not re.search("[가-힣]", s)


def unmark(s, keep=False):
    """표시 괄호를 뗀다. keep이면 외국어 표현의 표시는 남긴다."""
    return RE.sub(lambda m: m[0] if keep and foreign(m[1] or m[2]) else m[1] or m[2], s)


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
    find, bad, out, evid, why, lost, total = Finder(src), [], [], {}, {}, 0, 0
    lang = raw.get("kind") == "language"
    steps = None  # pick이 가리킬 첫 steps의 (예전 번호 → 새 번호)

    def items(b, where, l):
        nonlocal lost, total
        kept = []
        for n, x in enumerate(l or []):
            here = f"{where} {n + 1}번째 항목"
            total += 1
            v = {k: clean(x.get(k), k in LINES) for k in FIELDS[b["type"]]}
            if any(not v[k] for k in NEED[b["type"]]):
                bad.append(f"{here}: {', '.join(NEED[b['type']])} 칸을 모두 채우세요.")
                lost += 1
                continue
            for k, t in v.items():
                if re.search(r"[{}\[\]]", RE.sub("", t)):
                    bad.append(f"{here}: 괄호의 짝이 맞지 않습니다: {t}")
                    t = re.sub(r"[{}\[\]]", "", t)
                t = unmark(t, keep=lang and k == "p")
                v[k] = spread(t) if k in LINES else t
            if lang and b["type"] == "pairs" and foreign(v["p"]):
                if not RE.search(v["p"]):
                    v["p"] = f"[{v['p']}]" if b.get("more") else f"{{{v['p']}}}"
                elif re.search(r"[A-Za-z]{2}", RE.sub("", v["p"])):
                    bad.append(f"{here}: 외울 표현은 일부가 아니라 통째로 한 괄호에 넣으세요: {v['p']}")
            at = find(x["q"])
            if at is None:
                bad.append(f"{here}: q를 자료에서 찾지 못했습니다. 이어진 한 부분을 글자 그대로 옮기세요: {x['q'][:80]}")
                lost += 1
                continue
            kept.append((n, v, at, x["q"]))
        return kept

    # 카드의 수와 양. fold와 pick은 늘 더 보기에만 나온다
    decks = [b for b in raw["blocks"] if b["type"] not in ("fold", "pick") and not b.get("more")]
    if not decks:
        bad.append("카드가 한 장도 없습니다. 꼭 기억할 조각은 more 없이 쓰세요.")
    if len(decks) > MOST:
        bad.append(f"카드가 {len(decks)}장입니다. 덜 중요한 카드를 통째로 more로 보내 7장으로 줄이세요. 남기는 카드의 내용은 줄이지 않습니다.")
    for s in skipped([unmark(str(x.get("p") or "")) for b in decks if b["type"] == "talk" for x in b.get("items") or []], src):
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
        marks = [a for x in l for a, _ in RE.findall(str(x.get("p") or "")) if lang and foreign(a)]
        if b["type"] == "talk" and "claim" not in b:
            bad.append(f"'{b['t']}': claim을 적으세요. 첫 주장이 외국어 문장으로 있으면 빈 글, 한국어로만 있으면 그 주장입니다.")
        if not b.get("lead"):
            bad.append(f"'{b['t']}': 카드 첫머리의 배경 설명(lead)을 한두 문장으로 적으세요.")
        said = re.search(f"({'|'.join(COUNT)}|\\d+) ?(?:가지|단계|종류)", b["t"])
        if said and b["type"] in ("steps", "pairs") and len(l) != (COUNT.index(said[1]) + 2 if said[1] in COUNT else int(said[1])):
            bad.append(f"'{b['t']}': 제목의 개수와 항목 수({len(l)})가 다릅니다. 목록에 들지 않는 것은 lead나 설명으로 옮기고, 빠진 것이 있으면 채우세요.")
        k = WHY.get(b["type"])
        if k and sum(bool(x.get(k)) for x in l) * 2 < len(l):
            bad.append(f"'{b['t']}': 설명({k})이 있는 항목이 절반이 안 됩니다. 자료에 있는 까닭, 맥락, 예시를 적으세요.")
        if b["type"] == "talk" and not marks:
            bad.append(f"'{b['t']}': 꼭 써야 할 외국어 표현 두세 개를 {{}}로 표시하세요.")
        if len(marks) > 3:
            bad.append(f"'{b['t']}': {{표현}}은 카드마다 세 개까지입니다. 덜 중요한 것은 괄호를 없애세요.")

    for b in raw["blocks"]:
        more = {"more": True} if b.get("more") else {"lead": re.sub(r"[{}\[\]]", "", clean((f"주장: {b['claim'].strip().rstrip('.')}. 이 주장을 쓴 외국어 문장은 자료에 없습니다. " if b["type"] == "talk" and (b.get("claim") or "").strip() else "") + b["lead"], True))} if b.get("lead") else {}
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
                    for i, (_, _, at, q) in enumerate(k):
                        evid[f"{bid}{len(g)}_{i}"] = [at, q]
                    g.append({"t": clean(x["t"]), "l": [{**{a: c for a, c in v.items() if c}, **sec(at)} for _, v, at, *_ in k]})
            if g:
                out.append({"type": ty, "id": bid, "t": clean(b["t"]), "head": [clean(h) for h in b["head"]], "g": g, **more})
            continue
        k = items(b, where, b.get("items"))
        if not k:
            continue
        for i, (_, _, at, q) in enumerate(k):
            evid[f"{bid}{i}"] = [at, q]
            if k[i][1].get("x"):
                why[f"{bid}{i}"] = k[i][1]["x"]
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

    note = {"sub": re.sub(r"[{}\[\]]", "", clean(raw["sub"])), "from": src["from"], "b": final, "d": why, "ev": evid}
    if not cards(note) or lost * 3 > total or len(json.dumps(note, ensure_ascii=False).encode()) > 200_000:
        note = None
    return note, bad


def cards(note):
    """앱이 카드로 보여 줄 조각. 앱(docs/note.js)과 같은 순서로 고른다."""
    return [b for b in note["b"] if b["type"] not in ("fold", "pick") and not b.get("more")][:MOST]
