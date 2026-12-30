import task
NOTE = {"b": [{"type": "steps", "id": "a", "t": "점검", "lead": "사기 전에 본다", "l": [{"n": "꼬리", "p": "긴 꼬리면\n피한다", "s": "힘이 약하다", "sec": 3}, {"n": "거래량", "p": "본다", "s": ""}]},
              {"type": "table", "id": "b", "t": "표", "head": ["이름", "때", "할 일"], "g": [{"t": "묶음", "l": [{"n": "가", "a": "나", "b": "다"}]}]},
              {"type": "pairs", "id": "c", "t": "표현", "l": [["이점을 주다", "{offer tangible benefits}"], ["이유로", "{for three reasons}"]]},
              {"type": "pairs", "id": "d", "t": "더", "more": True, "l": [["참여하다", "[take part in]"]]}, {"type": "fold", "t": "참고", "l": ["x"]}], "d": {"c0": "두루 쓴다"}}
assert task.rows(NOTE, NOTE["b"][0]) == {"a0": "꼬리 / 긴 꼬리면 피한다 / 힘이 약하다", "a1": "거래량 / 본다"}
assert task.rows(NOTE, NOTE["b"][1]) == {"b0_0": "묶음 / 이름: 가 / 때: 나 / 할 일: 다"}
text = task.ask(NOTE, "글"); assert "c0 | 이점을 주다 / offer tangible benefits / 두루 쓴다" in text and "take part" not in text and "{" not in text, text
A = {"id": "a", "light": False, "rows": ["a0"], "q": "꼬리가 긴 캔들이 나왔습니다.\n어떻게 할까요?", "a": "{피한다}. 힘이 {약하다}"}
B = {"id": "b", "light": True, "rows": [], "q": "", "a": ""}
C = {"id": "c", "light": False, "rows": ["c0", "c1"], "q": "새 제도를 추천합니다.\n배운 표현으로 영어로 말해 보세요.", "a": "It {offers tangible benefits} {for three reasons} ..."}
out, bad = task.build({"cards": [A, B, C]}, NOTE)
assert not bad and out == {"k.a": {"q": A["q"], "a": A["a"]}, "k.c": {"q": C["q"], "a": C["a"]}}, (out, bad)
for x, say in [({"rows": ["c0"]}, "줄 번호만"), ({"rows": []}, "줄 번호만"), ({"a": "피한다"}, "감싸세요"), ({"a": "{피한다"}, "짝을"), ({"q": "피한다면 왜인가요?", "a": "{피한다면} 된다"}, "문제에 보입니다"), ({"a": "가\n나\n다\n라\n{마}"}, "네 줄"),
               ({"q": "① 가\n② 나", "a": "① {피한다}"}, "①②③"), ({"q": "이 카드에서\n무엇인가요?"}, "상황만"), ({"q": "가" * 80}, "줄바꿈으로"), ({"a": "{피한다}" + "가" * 340}, "너무 깁니다"), ({"a": ""}, "모두 적으세요")]:
    out, bad = task.build({"cards": [{**A, **x}, B, C]}, NOTE); assert list(out) == ["k.c"] and say in bad[0], (x, bad)
_, bad = task.build({"cards": [A, B, {**C, "a": "It {provides huge advantages}."}]}, NOTE); assert "노트에 없습니다" in bad[0], bad
_, bad = task.build({"cards": [A, B, {**C, "q": "영어로 말해 보세요."}]}, NOTE); assert "배운 표현" in bad[0], bad
# 요청으로 형식이 달라진 문제는 알리기만 하고, 화면에 낼 수 없는 것만 뺀다
X = {**A, "q": "맞는 것은?\n① 산다\n② 피한다", "a": "② {피한다}"}
out, bad = task.build({"cards": [X, B, {**C, "a": "{짝"}]}, NOTE, True); assert list(out) == ["k.a"] and len(bad) == 1 and "카드 c" in bad[0], (out, bad)
out, _ = task.build({"cards": [X, B, C]}, NOTE); assert "k.a" not in out
_, bad = task.build({"cards": [A, B]}, NOTE); assert "빠졌습니다" in bad[0], bad
_, bad = task.build({"cards": [{**B, "id": "a"}, B, C]}, NOTE); assert "너무 많습니다" in bad[0], bad
print("ok")
# 문제 하나만 새로 만들기
N = {**NOTE, "task": {"k.a": {"q": A["q"], "a": A["a"]}, "k.c": {"q": C["q"], "a": C["a"]}}}
p = task.ask_fix(N, "k.a", {"why": "너무 길다", "old": [{"q": "옛 문제", "why": ""}]}, "글"); assert all(x in p for x in ["너무 길다", "옛 문제", "a0 | 꼬리", "새 제도를", "<자료>"]), p
W = {"faults": ["길다"], "plan": "줄인다", "rows": ["a1"], "q": "거래량이 적습니다.\n살까요?", "a": "{본다}", "say": "길었어요."}
assert task.fixed(W, N, "k.a", False) == ({"q": W["q"], "a": "{본다}", "re": "길었어요."}, [])
out, bad = task.fixed({**W, "q": A["q"]}, N, "k.a", True); assert out is None and "같습니다" in bad[-1]
M = {**N, "cards": [{"id": "s1", "t": "골라 만든 카드", "r": ["a1", "b0_0"]}]}; del M["d"]
assert list(task.card(M, "s1")[2]) == ["a1", "b0_0"] and task.card(M, "k.a") is None and task.card(N, "k.zz") is None
print("fix ok")
out, bad = task.fixed({**W, "q": "가" * 100 + "\n" + "나" * 60}, N, "k.a", False); assert out and "깁니다" in bad[0]
assert task.SHAPE.search("사지선다로 내 줘") and not task.SHAPE.search("문제가 직관적이지 않아")
assert task.SHAPE.search("보기 4개로 내 줘") and task.SHAPE.search("보기를 줘") and not task.SHAPE.search("한눈에 보기 어려워") and not task.SHAPE.search("보기 불편해")
