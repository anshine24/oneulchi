import notes
SRC = {"unit": "sec", "from": "근거", "lines": [[0, "안녕하세요 오늘은 라면을"], [4, "끓여 볼게요 물은 550ml"], [30, "넣고 센 불로 끓입니다"], [50, "스프를 먼저 넣으면 끓는점이 올라요"]]}
def raw(**k):
    it = {"n": "물", "p": "물 {550ml}를 [센 불]로", "q": "물은 550ml 넣고 센 불로", "blanks": [{"a": "550ml", "wrong": ["500ml", "450ml", "650ml"]}, {"a": "센 불", "wrong": ["약한 불", "중간 불", "꺼진 불"]}]}
    return {"goal": "", "sub": "소개", "blocks": [{"type": "steps", "t": "순서", "items": [{**it, **k}, {"n": "스프", "p": "먼저", "q": "스프를 먼저 넣으면"}]}]}
n, bad = notes.build(raw(), SRC)
assert not bad and n["b"][0]["l"][0]["sec"] == 4 and n["b"][0]["l"][1]["sec"] == 50 and n["b"][0]["id"] == "a" and n["once"], (n, bad)
assert "[0:00]" in notes.listing(SRC) and "[0:30]" in notes.listing(SRC)
n, bad = notes.build(raw(q="없는 문장입니다 정말로"), SRC); assert n is None and "찾지 못했" in bad[0]
n, bad = notes.build(raw(p="물 {550ml"), SRC); assert any("짝" in b for b in bad) and n is None
n, bad = notes.build(raw(s="사실 550ml다"), SRC); assert any("다른 곳에" in b for b in bad) and n
n, bad = notes.build(raw(n="<b>물"), SRC); assert "<" not in n["b"][0]["l"][0]["n"]
r = raw(); r["blocks"].append({"type": "pick", "t": "고르기", "choices": [{"t": "가", "step": 1}, {"t": "나", "step": 2}]})
r["blocks"].append({"type": "table", "t": "표", "head": ["가", "나", "다"], "groups": [{"t": "묶음", "items": [{"n": "{항목}", "a": "1", "b": "2", "q": "안녕하세요 오늘은", "blanks": [{"a": "항목", "wrong": ["가지", "나무", "다리"]}]}]}]})
n, bad = notes.build(r, SRC); assert not bad and n["b"][1]["l"] == [["가", 0], ["나", 1]] and n["b"][2]["g"][0]["l"][0]["n"] == "{항목}" and n["ev"]["c0_0"][0] == 0, (n, bad)
assert set(n["o"]) == {"a0p-0", "a0p-1", "c0_0n-0"}, n["o"]
n2, bad = notes.build(raw(blanks=[{"a": "550ml", "wrong": ["5", "6", "7"]}]), SRC); assert any("가장 깁니다" in b for b in bad) and any("세 개" in b for b in bad) and n2
EN = {"unit": None, "from": "근거", "lines": [[0, "offer tangible benefits(실질적 이점 제공)"], [0, "Not really. I'd rather spend my budget on more meaningful purposes."]]}
w3 = lambda a: [{"a": a, "wrong": ["make physical benefits", "propose touching benefits here", "take useful benefits of it"]}]
def en(p="{offer tangible benefits}", a="Not really. {I'd rather spend my budget} on more meaningful purposes."):
    return {"goal": "", "kind": "language", "sub": "소개", "blocks": [{"type": "pairs", "t": "표현", "items": [{"n": "실질적 이점을 제공하다", "p": p, "q": "offer tangible benefits", "blanks": w3(p.strip("{}"))}]},
        {"type": "talk", "t": "파트 1", "items": [{"n": "Do you like shopping?", "k": "아니다 · 의미 있는 데 쓰고 싶다", "p": a, "q": "I'd rather spend my budget", "blanks": w3("I'd rather spend my budget")}]}]}
n3, bad = notes.build(en(), EN); assert not bad and n3["b"][1]["l"][0][1].startswith("아니다") and set(n3["o"]) == {"a0-0", "b0-0"}, (n3, bad)
_, bad = notes.build(en(p="offer {tangible} benefits"), EN); assert any("통째로" in b for b in bad)
_, bad = notes.build(en(a="Not really. I'd rather spend"), EN); assert any("핵심 표현" in b for b in bad)
_, bad = notes.build(en(a="{I'd rather spend my budget} and offer tangible benefits"), EN); assert not any("다른 곳에" in b for b in bad)
import json, sys
if len(sys.argv) > 1: json.dump(n, open(sys.argv[1], "w"))
print("ok")
