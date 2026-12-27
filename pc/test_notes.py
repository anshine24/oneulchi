import notes
SRC = {"unit": "sec", "from": "근거", "lines": [[0, "안녕하세요 오늘은 라면을"], [4, "끓여 볼게요 물은 550ml"], [30, "넣고 센 불로 끓입니다"], [50, "스프를 먼저 넣으면 끓는점이 올라요"]]}
def raw(**k):
    it = {"n": "물", "s": "계량컵으로 잰다", "p": "물 {550ml}를 [센 불]로", "q": "물은 550ml 넣고 센 불로", "blanks": [{"a": "550ml", "wrong": ["500ml", "450ml", "650ml"]}, {"a": "센 불", "wrong": ["약한 불", "중간 불", "꺼진 불"]}]}
    return {"goal": "", "sub": "소개", "blocks": [{"type": "steps", "t": "순서", "lead": "라면을 끓이는 차례다", "items": [{**it, **k}, {"n": "스프", "p": "먼저", "s": "끓는점이 오른다", "q": "스프를 먼저 넣으면"}]}]}
n, bad = notes.build(raw(), SRC)
assert not bad and n["b"][0]["l"][0]["sec"] == 4 and n["b"][0]["l"][1]["sec"] == 50 and n["b"][0]["id"] == "a", (n, bad)
assert "[0:00]" in notes.listing(SRC) and "[0:30]" in notes.listing(SRC)
n, bad = notes.build(raw(q="없는 문장입니다 정말로"), SRC); assert n is None and "찾지 못했" in bad[0]
n, bad = notes.build(raw(p="물 {550ml"), SRC); assert any("짝" in b for b in bad) and n is None
n, bad = notes.build(raw(s="사실 550ml다"), SRC); assert any("다른 곳에" in b for b in bad) and n
n, bad = notes.build(raw(n="<b>물"), SRC); assert "<" not in n["b"][0]["l"][0]["n"]
r = raw(); r["blocks"].append({"type": "pick", "t": "고르기", "choices": [{"t": "가", "step": 1}, {"t": "나", "step": 2}]})
r["blocks"].append({"type": "table", "t": "표", "lead": "견준다", "head": ["가", "나", "다"], "groups": [{"t": "묶음", "items": [{"n": "{항목}", "a": "1", "b": "2", "c": "덧붙임", "q": "안녕하세요 오늘은", "blanks": [{"a": "항목", "wrong": ["가지", "나무", "다리"]}]}]}]})
n, bad = notes.build(r, SRC); assert not bad and n["b"][1]["l"] == [["가", 0], ["나", 1]] and n["b"][2]["g"][0]["l"][0]["n"] == "{항목}" and n["ev"]["c0_0"][0] == 0, (n, bad)
assert set(n["o"]) == {"a0p-0", "a0p-1", "c0_0n-0"}, n["o"]
n2, bad = notes.build(raw(blanks=[{"a": "550ml", "wrong": ["5", "6", "7"]}]), SRC); assert any("가장 깁니다" in b for b in bad) and any("세 개" in b for b in bad) and n2
EN = {"unit": None, "from": "근거", "lines": [[0, "offer tangible benefits(실질적 이점 제공)"], [0, "Not really. I'd rather spend my budget on more meaningful purposes."]]}
w3 = lambda a: [{"a": a, "wrong": ["make physical benefits", "propose touching benefits here", "take useful benefits of it"]}]
def en(p="{offer tangible benefits}", a="Not really. {I'd rather spend my budget} on more meaningful purposes."):
    return {"goal": "", "kind": "language", "sub": "소개", "blocks": [{"type": "pairs", "t": "표현", "lead": "장점을 말할 때 쓴다", "items": [{"n": "실질적 이점을 제공하다", "p": p, "x": "두루 쓴다", "q": "offer tangible benefits", "blanks": w3(p.strip("{}"))}]},
        {"type": "talk", "t": "파트 1", "lead": "짧게 답한다", "claim": "", "items": [{"n": "Do you like shopping?", "k": "아니다 · 의미 있는 데 쓰고 싶다", "p": a, "x": "패션 질문에도 쓴다", "q": "I'd rather spend my budget", "blanks": w3("I'd rather spend my budget")}]}]}
n3, bad = notes.build(en(), EN); assert not bad and n3["b"][1]["l"][0][1].startswith("아니다") and not n3["o"], (n3, bad)
_, bad = notes.build(en(p="offer {tangible} benefits"), EN); assert any("통째로" in b for b in bad)
_, bad = notes.build(en(a="Not really. I'd rather spend"), EN); assert any("빈칸이 없습니다" in b for b in bad)
_, bad = notes.build(en(a="{I'd rather spend my budget} and offer tangible benefits"), EN); assert not any("다른 곳에" in b for b in bad)
# 카드의 수와 양
r = raw(); r["blocks"] = [{**r["blocks"][0], "t": f"순서 {i}"} for i in range(12)]
_, bad = notes.build(r, SRC); assert any("카드가 12장" in b for b in bad)
for b in r["blocks"][2:]: b["more"] = True
n, bad = notes.build(r, SRC); assert not any("장입니다" in b for b in bad) and n["b"][2]["more"] and "more" not in n["b"][1], bad
r = raw(p="{물} {550ml}를 {센} {불}로"); r["blocks"][0]["items"] *= 4
_, bad = notes.build(r, SRC); assert any("8항목입니다" in b for b in bad) and any("2~3개만" in b for b in bad), bad
r = raw(p="물"); _, bad = notes.build(r, SRC); assert any("빈칸이 없습니다" in b for b in bad)
# 설명
assert n3["d"] == {"a0": "두루 쓴다"} and n3["b"][0]["lead"] and "x" not in str(n3["b"][0]["l"]), n3
r = en(); del r["blocks"][0]["lead"], r["blocks"][0]["items"][0]["x"]
_, bad = notes.build(r, EN); assert any("lead" in b for b in bad) and any("x에 까닭" in b for b in bad), bad
r = raw(); r["blocks"][0]["items"][1]["s"] = "물은 550ml가 맞다"
_, bad = notes.build(r, SRC); assert any("다른 답 '550ml'" in b for b in bad), bad
# 줄기가 모두 카드에 있어야 하고, 빈칸 없는 항목은 설명이 없어도 된다
r = raw(); r["flow"] = ["물 넣기", "스프 넣기", "먹기"]; r["blocks"][0]["flow"] = [1, 2]; del r["blocks"][0]["items"][1]["s"]
_, bad = notes.build(r, SRC); assert len(bad) == 1 and "줄기 3번 '먹기'" in bad[0], bad
r["blocks"].append({**r["blocks"][0], "t": "더", "more": True, "flow": [3]})
_, bad = notes.build(r, SRC); assert any("줄기 3번" in b for b in bad), bad
r["blocks"][0]["flow"] = [1, 2, 3]; r["blocks"].pop(); _, bad = notes.build(r, SRC); assert not bad, bad
# 답안으로 쓴 문단의 문장은 빠짐없이 있어야 한다
r = en(a="{I'd rather spend my budget} on more meaningful purposes.")
long = {**EN, "lines": [EN["lines"][0], [0, "**Shopping is not my favourite hobby.** I'd rather spend my budget on more meaningful purposes."], [0, "This paragraph is about something else entirely."]]}
_, bad = notes.build(r, long); assert len(bad) == 1 and "Shopping is not my favourite hobby." in bad[0], bad
r = en(a="Shopping is not my favourite hobby. {I'd rather spend my budget} on more meaningful purposes."); _, bad = notes.build(r, long); assert not bad, bad
r = en(); r["blocks"][1]["claim"] = "쇼핑은 낭비다."; n4, bad = notes.build(r, EN); assert not bad and n4["b"][1]["lead"] == "주장: 쇼핑은 낭비다. 이 주장을 쓴 외국어 문장은 자료에 없습니다. 짧게 답한다", (n4, bad)
del r["blocks"][1]["claim"]; _, bad = notes.build(r, EN); assert any("claim" in b for b in bad)
assert notes.title(' "손절 {기준} 네 가지." ') == "손절 기준 네 가지" and notes.title(None) == ""
t = notes.title("가나다라 " * 12); assert len(t) <= 40 and t.endswith("가나다라") and len(notes.title("가" * 60)) == 40
import json, sys
if len(sys.argv) > 1: json.dump(n, open(sys.argv[1], "w"))
print("ok")
