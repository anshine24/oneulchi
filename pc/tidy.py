"""메모에 넣을 찍은 글 다듬기의 검사. 책에 없는 말로 바뀌거나 숫자가 멋대로 바뀌는 것을 막는다."""
import difflib, re

SCHEMA = {"type": "object", "additionalProperties": False, "required": ["pages", "changed"], "properties": {
    "pages": {"type": "array", "minItems": 1, "maxItems": 40, "items": {"type": "object", "additionalProperties": False, "required": ["text", "join"], "properties": {
        "text": {"type": "string"}, "join": {"type": "string", "enum": ["word", "space", "new"]}}}},
    "changed": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["before", "after", "clear"], "properties": {
        "before": {"type": "string"}, "after": {"type": "string"}, "clear": {"type": "boolean"}}}}}}
NUM = re.compile(r"\d+(?:[.,:]\d+)*")
bare = lambda s: re.sub(r"[\W_]+", "", s)


def kept(raw, new):
    """기계가 읽은 글자 가운데 다듬은 글에도 남은 비율. 띄어쓰기와 문장부호는 세지 않는다."""
    a, b = bare(raw), bare(new)
    return sum(m.size for m in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks()) / len(a) if a else 1


def numbers(raw, new, changed):
    """사진에서 확인했다고 적지 않은 채 바뀐 숫자는 기계가 읽은 대로 되돌린다."""
    ok = {n for c in changed if c["clear"] for n in NUM.findall(c["after"])}
    a, b = NUM.findall(raw), list(NUM.finditer(new))
    back = []
    for op, i, j, k, l in difflib.SequenceMatcher(None, a, [m[0] for m in b], autojunk=False).get_opcodes():
        if op == "replace" and j - i == l - k:
            back += [(m, x) for x, m in zip(a[i:j], b[k:l]) if m[0] not in ok]
    for m, x in reversed(back):
        new = new[:m.start()] + x + new[m.end():]
    return new, len(back)


def build(out, raw):
    """다듬은 쪽들을 이어 붙일 글 목록으로 만든다. 믿을 수 없는 쪽은 읽은 글을 그대로 쓴다. (글 목록, 그대로 둔 쪽 수, 되돌린 숫자 수)"""
    if len(out["pages"]) != len(raw):
        raise ValueError("pages")
    res, rough, back = [], 0, 0
    for i, (p, r) in enumerate(zip(out["pages"], raw)):
        t = p["text"].strip()
        good = kept(r, t) >= .8 and len(bare(t)) <= len(bare(r)) * 1.6 + 80
        if good:
            t, n = numbers(r, t, out["changed"])
            back += n
        else:
            t, rough = r.strip(), rough + 1
        if i and good and res and p["join"] != "new":
            res[-1] += (" " if p["join"] == "space" else "") + t
        elif t:
            res.append(t)
    return res, rough, back
