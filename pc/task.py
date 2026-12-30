"""카드마다 하나씩 두는 응용문제. 새 상황에 카드의 원칙을 써 보게 한다."""
import re

from notes import RE, S, cards, clean, foreign, norm, unmark

SCHEMA = {"type": "object", "additionalProperties": False, "required": ["cards", "reply"], "properties": {
    "reply": {"type": "string", "description": "문제에 관한 요청을 어떻게 반영했는지. 없으면 빈 글"},
    "cards": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["id", "light", "rows", "a", "q"], "properties": {
        "id": {"type": "string", "description": "카드 번호"},
        "light": {"type": "boolean", "description": "true면 응용문제가 나오지 않는 카드. rows는 빈 목록, a와 q는 빈 글"},
        "rows": {"type": "array", "description": "답의 근거가 되는 그 카드의 줄 번호", "items": S},
        "a": {"type": "string", "description": "답. 줄은 줄바꿈으로 나누고 외울 핵심을 {}로 감쌈"},
        "q": {"type": "string", "description": "문제. 상황과 물음을 줄바꿈으로 나눔"}}}}}}
MARK = re.compile(r"\{(.+?)\}", re.S)
CIRCLE = re.compile("[①-⑳]")


def rows(note, b):
    """카드의 줄 {줄 번호: 글}."""
    if b["type"] == "table":
        return {f"{b['id']}{j}_{i}": " / ".join(filter(None, [g["t"], *(f"{h}: {x[k]}" for h, k in zip(b["head"], "nab") if x.get(k)), x.get("c")])) for j, g in enumerate(b["g"]) for i, x in enumerate(g["l"])}
    out = {}
    for i, x in enumerate(b["l"]):
        r = f"{b['id']}{i}"
        l = [x.get(k) for k in "nps"] if isinstance(x, dict) else x if isinstance(x, list) else [x]
        out[r] = " / ".join(filter(None, [*l, (note.get("d") or {}).get(r)]))
    return {r: unmark(t).replace("\n", " ") for r, t in out.items()}


def ask(note, text):
    l = [f'<카드 id="{b["id"]}" 제목="{b["t"]}">\n{b.get("lead", "")}\n' + "\n".join(f"{r} | {t}" for r, t in rows(note, b).items()) + "\n</카드>" for b in cards(note)]
    return f"<자료>\n{text}\n</자료>\n\n" + "\n".join(l) + "\n\n카드마다 응용문제를 하나씩 만드세요."


def known(s, line_words):
    """답에 쓴 외국어 표현이 노트의 줄에 있는가. 시제나 단수·복수는 달라도 된다."""
    w = re.findall(r"[a-z']+", s.lower().replace("’", "'"))
    return not w or any(sum(any(x == y or min(len(x), len(y)) > 3 and x[:4] == y[:4] for y in l) for x in w) >= 0.7 * len(w) for l in line_words)


def words(note):
    """조각마다 나온 외국어 낱말."""
    return [re.findall(r"[a-z']+", " ".join(rows(note, b).values()).lower().replace("’", "'")) for b in note["b"] if b["type"] not in ("fold", "pick", "exam")]


def check(x, lines, line_words, free):
    """(문제, 답, 고칠 점 목록, 화면에 낼 수 없는지)."""
    why, broken = [], False
    q, a = clean(x["q"], True), clean(x["a"], True)
    marks = MARK.findall(a)
    if not q or not a:
        why.append("q와 a를 모두 적으세요.")
        broken = True
    if not x["rows"] or any(r.strip() not in lines for r in x["rows"]):
        why.append("rows에는 이 카드의 줄 번호만 적으세요. 답은 이 카드에 있는 원칙이어야 합니다.")
    if re.search(r"[{}]", MARK.sub("", a)) or re.search(r"[{}]", q):
        why.append("{ }는 답에서 외울 핵심을 감쌀 때만 쓰고 짝을 맞춥니다.")
        broken = True
    elif not 1 <= len(marks) <= 6:
        why.append("답의 외울 핵심을 { }로 하나에서 여섯 곳까지 감싸세요.")
    for m in marks:
        if not free and len(norm(m)) >= 3 and norm(m) in norm(q):  # 사지선다를 요청하면 보기에 답이 있다
            why.append(f"답의 핵심 '{m}'이 문제에 보입니다.")
        if foreign(m) and not all(known(p, line_words) for p in re.split(r"\.\.\.|…", m)):
            why.append(f"외국어 표현 '{m}'이 노트에 없습니다. 카드에 있는 표현을 쓰세요.")
    if a.count("\n") > 3:
        why.append("답은 네 줄까지입니다.")
    if len(MARK.sub(r"\1", a)) > 330 or len(q) > 330:
        why.append("너무 깁니다. 문제와 답을 각각 300자 안쪽으로 줄이세요.")
    if "\n" not in q and len(q) > 60:
        why.append("문제의 상황과 물음을 줄바꿈으로 나누세요.")
    if not free and set(CIRCLE.findall(q)) - set(CIRCLE.findall(a)):
        why.append("문제의 ①②③마다 같은 번호로 답하세요.")
    if any(map(foreign, marks)) and "배운 표현" not in q:
        why.append("외국어 표현을 묻는 문제에는 '배운 표현으로'라고 적으세요. 없으면 다른 표현도 맞는 답이 됩니다.")
    if re.search(r"카드|노트에", q):
        why.append("문제에 카드나 노트 이야기를 쓰지 않습니다. 상황만 읽고 풀 수 있어야 합니다.")
    return q, a, why, broken


def build(raw, note, free=False):
    """({"k.카드": {q, a}}, 고칠 점 목록). 걸린 문제는 빠지고, 그 카드는 가볍게 보기가 된다.

    free면 요청에 따라 형식이 달라질 수 있으므로, 화면에 낼 수 없는 것만 빼고 나머지는 알리기만 한다."""
    have, out, bad, light = {b["id"]: b for b in cards(note)}, {}, [], []
    line_words = words(note)
    got = {}
    for x in raw["cards"]:
        got.setdefault(x["id"].strip(), x)
    for i, b in have.items():
        x = got.get(i)
        if not x:
            bad.append(f"카드 {i} '{b['t']}': 빠졌습니다. 문제를 만들거나 light를 true로 하세요.")
            continue
        if x["light"]:
            light.append(i)
            continue
        q, a, why, broken = check(x, rows(note, b), line_words, free)
        if why:
            bad.append(f"카드 {i} '{b['t']}': " + " ".join(why))
        if not why or free and not broken:
            out["k." + i] = {"q": q, "a": a}
    if not free and len(light) * 3 > len(have) and len(light) > 1:
        bad.append(f"light가 {len(light)}장으로 너무 많습니다. 판단이나 행동에 쓸 원칙이 있는 카드에는 문제를 만드세요.")
    return out, bad


# ── 문제 하나만 새로 만들기 ──
FIX = {"type": "object", "additionalProperties": False, "required": ["faults", "plan", "rows", "a", "q", "say"], "properties": {
    "faults": {"type": "array", "description": "지금 문제의 구체적인 결함 하나에서 세 가지", "items": S},
    "plan": {"type": "string", "description": "결함마다 무엇을 어떻게 바꿀지"},
    **{k: SCHEMA["properties"]["cards"]["items"]["properties"][k] for k in ("rows", "a", "q")},
    "say": {"type": "string", "description": "쓰는 사람에게 보일 말. 지난 문제의 아쉬운 점과 바꾼 점"}}}


def card(note, cid):
    """앱의 카드 번호로 찾은 (제목, 배경, {줄 번호: 글}). 직접 고른 카드(cards)가 있는 노트는 줄이 여러 조각에서 온다. 없으면 None."""
    if note.get("cards"):
        c = next((c for c in note["cards"] if c["id"] == cid), None)
        all_ = {r: t for b in note["b"] if b.get("id") and b["type"] not in ("fold", "pick", "exam") for r, t in rows(note, b).items()}
        return c and (c["t"], c.get("lead") or "", {r: all_[r] for r in c["r"] if r in all_})
    b = next((b for b in cards(note) if "k." + b["id"] == cid), None)
    return b and (b["t"], b.get("lead") or "", rows(note, b))


SHAPE = re.compile(r"사지선다|객관식|선택형|고르는 문제|보기를|보기 ?[네세다두\d]|빈칸|단답|OX|O/X|오엑스|길게|자세히|여러 개", re.I)


def ask_fix(note, cid, want, text):
    t, lead, lines = card(note, cid)
    show = lambda x: f"{x['q']}\n답:\n{x['a']}"
    out = [f"<자료>\n{text}\n</자료>\n" if text else "", f'<카드 제목="{t}">\n{lead}\n' + "\n".join(f"{r} | {x}" for r, x in lines.items()) + "\n</카드>",
           f"\n<지금 문제>\n{show(note['task'][cid])}\n</지금 문제>", "\n까닭(쓰는 사람이 적음): " + (want.get("why") or "적지 않음. 스스로 찾으세요.")]
    old = [x for x in want.get("old") or [] if x.get("q") != note["task"][cid]["q"]]
    if old:
        out.append("\n이미 바꾼 지난 문제들. 이 상황으로 돌아가지 마세요.\n" + "\n".join(f"<지난 문제>\n{x['q']}\n까닭: {x.get('why') or '적지 않음'}\n</지난 문제>" for x in old))
    rest = [x["q"] for c, x in note["task"].items() if c != cid]
    if rest:
        out.append("\n다른 카드의 문제. 상황이 겹치지 않게 하세요.\n" + "\n".join("- " + q.replace("\n", " ") for q in rest))
    return "\n".join(out) + "\n\n이 카드의 문제 하나를 새로 만드세요."


def fixed(raw, note, cid, free):
    """({q, a, re}, 고칠 점 목록). 화면에 낼 수 없으면 앞의 것은 None."""
    q, a, bad, broken = check(raw, card(note, cid)[2], words(note), free)
    most = max(120, len(note["task"][cid]["q"]))
    if not free and len(q) > most:
        bad.append(f"지금 문제보다 깁니다({len(q)}자). 상황과 물음을 하나씩만 남겨 {most}자 안쪽으로 줄이세요.")
    if norm(q) == norm(note["task"][cid]["q"]):
        bad.append("지금 문제와 같습니다. 상황이나 묻는 방식을 바꾸세요.")
        broken = True
    return None if broken else {"q": q, "a": a, "re": clean(raw["say"])}, bad
