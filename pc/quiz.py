"""노트의 카드에서 기억할 말마다 다르게 묻는 문제를 더한다. 빈칸 문제는 앱이 노트에서 바로 만든다."""
import re

from notes import BLANK, FIT, MOST, RE, S, Finder, norm

KINDS = ["use", "why", "mean"]
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["q"], "properties": {
    "q": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["id", "k", "q", "a", "w", "s"], "properties": {
        "id": {"type": "string", "description": "묻는 말의 번호"}, "k": {"enum": KINDS}, "q": S, "a": S,
        "w": {"type": "array", "minItems": 3, "maxItems": 3, "items": S}, "s": {"type": "string", "description": "근거가 되는 자료 원문. 글자 그대로"}}}}}}
foreign = lambda s: bool(re.search("[A-Za-z]{2}", s)) and not re.search("[가-힣]", s)
bare = lambda s: RE.sub(lambda m: m[1] or m[2], s)


def words(note):
    """카드에서 기억할 말 {말번호: (말, 꼭 물을 말인가, 카드 제목, 줄의 글)}. 말번호는 앱(docs/note.js)이 쓰는 것과 같다."""
    out = {}
    for b in [b for b in note["b"] if b["type"] not in ("fold", "pick") and not b.get("more")][:MOST]:
        ty = b["type"]
        l = [(f"{b['id']}{j}_{i}", x) for j, g in enumerate(b["g"]) for i, x in enumerate(g["l"])] if ty == "table" else [(f"{b['id']}{i}", x) for i, x in enumerate(b["l"])]
        for r, x in l[:FIT]:
            cells = x if isinstance(x, dict) else {"": x[-1] if isinstance(x, list) else x}
            line = [v for v in (x.values() if isinstance(x, dict) else x if isinstance(x, list) else [x]) if isinstance(v, str) and v]
            for f in BLANK[ty] if isinstance(x, dict) else [""]:
                for n, (a, c) in enumerate(RE.findall(cells.get(f) or "")):
                    out[f"{r}{f}-{n}"] = (a or c, bool(a), b["t"], bare(" / ".join([*line, *filter(None, [note["d"].get(r)])])))
    return out


def said(note):
    """노트에 외울 말로 표시된 외국어 표현. 외국어 선지는 여기서만 고른다."""
    found = (a or c for a, c in RE.findall("\n".join(v for b in note["b"] for v in leaves(b))))
    return {norm(w): w for w in found if foreign(w)}


def leaves(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, (list, dict)):
        for v in x if isinstance(x, list) else x.values():
            yield from leaves(v)


def ask(note, text):
    lines = [f"{i}{' 꼭' if must else ''} | {w} | {t} | {x}" for i, (w, must, t, x) in words(note).items()]
    said_ = list(said(note).values())
    return f"<자료>\n{text}\n</자료>\n\n카드에서 기억할 말 (번호 | 말 | 카드 제목 | 그 줄의 내용):\n" + "\n".join(lines) + ("\n\n노트의 표현:\n" + "\n".join(said_) if said_ else "") + "\n\n이 말들로 문제를 만드세요."


def build(raw, note, src):
    """({말번호: [{k, q, a, w}]}, 고칠 점 목록). 걸린 문제는 빠진다."""
    have, own, find, out, bad = words(note), said(note), Finder(src), {}, []
    clean = lambda s: " ".join(str(s or "").replace("<", "〈").replace(">", "〉").split())
    for x in raw["q"]:
        i, k, q, a, w = x["id"].strip(), x["k"], clean(x["q"]), clean(x["a"]), [clean(v) for v in x["w"]]
        o, why = [a, *w], None
        if i not in have:
            why = "목록에 없는 번호입니다."
        elif any(y["k"] == k for y in out.get(i, [])):
            why = "같은 말에 같은 유형이 둘입니다. 하나만 남기세요."
        elif not q or len({*map(norm, o)} - {""}) != 4:
            why = "질문과 서로 다른 선지 네 개가 필요합니다."
        elif re.search(r"(?<![가-힣])이 (글|문단|영상|자료|방법|답안|카드)(?![가-힣]*들)", q):
            why = "'이 글', '이 방법'이라고 하지 말고 무엇인지 이름을 적으세요."
        elif "__" in q or any(find(s) is None for s in re.findall(r"[A-Za-z][A-Za-z',]*(?: [A-Za-z][A-Za-z',]*){3,}", q) if norm(s) not in own):
            why = "질문에 자료에 없는 외국어 문장이나 구멍 낸 문장이 있습니다. 상황을 한국어로 쓰세요."
        elif re.search(r"[{}\[\]]", q + "".join(o)):
            why = "괄호 표시를 쓰지 않습니다."
        elif k == "mean" and (not foreign(have[i][0]) or foreign(a)):
            why = "mean은 외국어 표현의 뜻을 한국어로 고르는 문제입니다."
        elif len(norm(a)) >= 3 and norm(a) in norm(q):
            why = "정답이 질문에 보입니다."
        elif find(x["s"]) is None:
            why = f"s를 자료에서 찾지 못했습니다. 이어진 한 부분을 글자 그대로 옮기세요: {x['s'][:60]}"
        elif foreign(a) and any(norm(v) not in own for v in o):
            why = "외국어 선지는 모두 '노트의 표현'에 있는 것을 글자 그대로 쓰세요."
        elif not foreign(a) and len(a) > max(map(len, w)) + 3:
            why = "정답이 눈에 띄게 깁니다. 네 선지의 길이를 비슷하게 맞추세요."
        if why:
            bad.append(f"{i} {k} '{q[:30]}': {why}")
        else:
            out.setdefault(i, []).append({"k": k, "q": q, "a": a, "w": w})
    bad += [f"{i} '{w}': '꼭'이 붙은 말인데 쓸 수 있는 문제가 없습니다." for i, (w, must, *_) in have.items() if must and i not in out]
    return out, bad
