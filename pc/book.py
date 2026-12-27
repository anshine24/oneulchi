"""책 담기의 검사. 나눌 곳을 정리하고, Claude가 바로잡은 쪽에서 사람이 봐야 할 곳만 골라낸다."""
import difflib, re

import tidy

MOST = 40  # 노트 하나에 담는 가장 많은 쪽 수. 앱(docs/book.js)도 같은 값을 쓴다
CUTS = {"type": "object", "additionalProperties": False, "required": ["title", "parts"], "properties": {"title": {"type": "string", "description": "책의 제목"}, "parts": {"type": "array", "minItems": 1, "maxItems": 200, "items": {
    "type": "object", "additionalProperties": False, "required": ["start", "title", "skip"], "properties": {
        "start": {"type": "integer"}, "title": {"type": "string"}, "skip": {"type": "boolean"}}}}}}
PAGES = {**tidy.SCHEMA, "required": ["pages", "changed", "doubts"], "properties": {**tidy.SCHEMA["properties"], "doubts": {"type": "array", "items": {
    "type": "object", "additionalProperties": False, "required": ["page", "quote", "why"], "properties": {
        "page": {"type": "integer"}, "quote": {"type": "string"}, "why": {"type": "string"}}}}}}
MORE = """
이 글은 메모가 아니라 요약노트의 근거로 쓰입니다. 두 가지를 더 지키세요.
- changed에는 고친 숫자뿐 아니라, 기계가 건너뛴 곳을 채우면서 새로 넣은 숫자도 적습니다(before는 빈 글).
- doubts: 사진을 보고도 확신할 수 없어 사람이 봐야 하는 곳. page는 이번에 준 사진에서 몇 번째인지, quote는 고친 글(text)에 있는 그대로의 짧은 구절(… 포함), why는 까닭 한마디("손가락에 가려짐", "1인지 7인지 흐림"). 뜻이 달라질 수 있는 숫자, 이름, 용어, 가려지거나 잘린 곳만 적습니다. 띄어쓰기나 문장부호는 적지 않습니다. 확실하면 빈 목록으로 둡니다."""


def gist(text):
    """나눌 곳을 찾는 데 필요한 줄만 남긴다. 책 전체를 보내면 Claude 사용량이 크다."""
    l = [x.strip() for x in text.split("\n") if x.strip()]
    short = [i for i, x in enumerate(l) if len(x) <= 24]
    if len(short) > len(l) * .6:  # 차례나 표처럼 짧은 줄로 된 쪽
        return "\n".join(l[:40])
    keep = sorted({0, 1, len(l) - 1, *short[:6]}) if l else []
    return "\n".join(l[i][:80] for i in keep if 0 <= i < len(l))


def cuts(parts, n):
    """[{a 첫 사진, t 제목, x 빼도 되는 쪽인지}]. 빈틈없이 이어지고 하나가 MOST쪽을 넘지 않게 한다."""
    seen = {}
    for p in sorted(parts, key=lambda p: p["start"]):
        if 1 <= p["start"] <= n:
            seen.setdefault(p["start"], p)
    l = [{"a": a, "t": " ".join(p["title"].split())[:80], "x": p["skip"]} for a, p in seen.items()]
    if not l:
        l = [{"a": 1, "t": "", "x": False}]
    l[0]["a"] = 1
    out = []
    for i, p in enumerate(l):
        size = (l[i + 1]["a"] if i + 1 < len(l) else n + 1) - p["a"]
        k = -(-size // MOST)
        out += [{**p, "a": p["a"] + size * j // k, "t": p["t"] + (f" ({j + 1})" if k > 1 else "")} for j in range(k)]
    return out


def even(n, size=15):
    k = max(1, round(n / size))
    return [{"a": 1 + n * i // k, "t": "", "x": False} for i in range(k)]


def check(out, raw):
    """(쪽마다 글, 볼 곳). 볼 곳은 {i 쪽, a 글 안의 자리, q 구절, why} 또는 쪽 전체 {i, q, all}."""
    if len(out["pages"]) != len(raw):
        raise ValueError("pages")
    pages, ask = [], []
    ok = {n for c in out["changed"] if c["clear"] for n in tidy.NUM.findall(c["after"])}
    for i, (p, r) in enumerate(zip(out["pages"], raw)):
        t = p["text"].strip()
        if tidy.kept(r, t) < .8 or len(tidy.bare(t)) > len(tidy.bare(r)) * 1.6 + 200:
            pages.append(r.strip())
            ask.append({"i": i, "q": r.strip(), "all": True, "why": "사진과 맞는지 확인하지 못했어요"})
            continue
        spots = []  # (시작, 끝, 까닭)
        for d in out["doubts"]:
            q = d["quote"].strip()
            if d["page"] == i + 1 and q and t.find(q) >= 0:
                a = t.find(q)
                spots.append((a, a + len(q), d["why"].strip()[:60]))
        spots += [(m.start(), m.end(), "읽을 수 없는 곳이에요") for m in re.finditer("…", t) if t[m.start() - 1:m.start()] != "…" and "…" not in r]
        a, b = tidy.NUM.findall(r), list(tidy.NUM.finditer(t))
        for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, [m[0] for m in b], autojunk=False).get_opcodes():
            if op in ("replace", "insert"):
                old = ", ".join(a[i1:i2])
                spots += [(m.start(), m.end(), f"기계는 {old}(으)로 읽었어요" if old else "기계가 읽지 못한 숫자예요") for m in b[j1:j2] if m[0] not in ok]
        last = 0
        for s, e, why in sorted(spots):
            if s >= last:
                ask.append({"i": i, "a": s, "q": t[s:e], "why": why, "pre": t[max(0, s - 60):s], "post": t[e:e + 60]})
                last = e
        pages.append(t)
    return pages, ask


def fixed(pages, ask, fix):
    """사람이 고친 말을 제자리에 넣는다. 뒤에서부터 바꿔야 앞의 자리가 어긋나지 않는다."""
    pages = list(pages)
    for d, v in sorted(zip(ask, fix), key=lambda x: (x[0]["i"], x[0].get("a", 0)), reverse=True):
        t = pages[d["i"]]
        pages[d["i"]] = v if d.get("all") else t[:d["a"]] + v + t[d["a"] + len(d["q"]):]
    return pages
