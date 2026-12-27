import quiz
SRC = {"unit": None, "from": "근거", "lines": [[0, "꼬리가 길면 힘이 약한 돌파라서 되밀리기 쉽습니다."], [0, "offer tangible benefits, take part in, look forward to, get rid of"]]}
NOTE = {"b": [{"type": "steps", "id": "a", "t": "점검", "l": [{"n": "꼬리", "p": "{긴 꼬리}면 [피한다]", "s": "힘이 {약하다}", "sec": 3}, {"n": "거래량", "p": "본다", "s": ""}]},
              {"type": "table", "id": "b", "t": "표", "g": [{"t": "", "l": [{"n": "가", "a": "나", "b": "[다]"}]}]},
              {"type": "pairs", "id": "c", "t": "표현", "l": [["이점을 주다", "{offer tangible benefits}"]]},
              {"type": "pairs", "id": "d", "t": "더", "more": True, "l": [["참여하다", "[take part in]"], ["기대하다", "[look forward to]"], ["없애다", "[get rid of]"]]}], "d": {"c0": "두루 쓴다"}}
got = quiz.words(NOTE)
assert list(got) == ["a0p-0", "a0p-1", "a0s-0", "b0_0b-0", "c0-0"] and [i for i, x in got.items() if x[1]] == ["a0p-0", "a0s-0", "c0-0"], got
text = quiz.ask(NOTE, "글"); assert "take part in" in text and "{" not in text and "a0p-0 꼭 | 긴 꼬리 |" in text and "두루 쓴다" in text, text
A = {"id": "a0p-0", "k": "why", "q": "왜 피하나요?", "a": "힘이 약해서", "w": ["힘이 너무 세서", "거래가 없어서", "값이 비싸서"], "s": "꼬리가 길면 힘이 약한 돌파라서"}
B = {**A, "id": "a0s-0", "k": "use"}
C = {"id": "c0-0", "k": "use", "q": "새 제도의 좋은 점을 말하려 합니다. 무엇을 쓰나요?", "a": "offer tangible benefits", "w": ["take part in", "look forward to", "get rid of"], "s": "offer tangible benefits"}
q, bad = quiz.build({"q": [A, B, C]}, NOTE, SRC)
assert not bad and q["a0p-0"] == [{"k": "why", "q": "왜 피하나요?", "a": "힘이 약해서", "w": A["w"]}] and list(q) == ["a0p-0", "a0s-0", "c0-0"], (q, bad)
for x, say in [({"id": "d0-0"}, "목록에 없는"), ({"k": "mean"}, "mean은"), ({"q": "이 방법에서 왜 피하나요?"}, "이름을"), ({"q": "People really like to shop. 왜 그런가요?"}, "외국어 문장"), ({"q": "I really ___. 무엇인가요?"}, "외국어 문장"), ({"q": "힘이 약해서 어떤가요?"}, "질문에 보입니다"), ({"s": "자료에 전혀 없는 문장입니다"}, "찾지 못했"), ({"a": "힘이 아주 많이 약한 돌파라서"}, "눈에 띄게"), ({"w": ["힘이 약해서", "나", "다"]}, "네 개"), ({"a": "{약하다}"}, "괄호")]:
    q, bad = quiz.build({"q": [{**A, **x}, B, C]}, NOTE, SRC); assert len(q) == 2 and say in bad[0] and "a0p-0 '긴 꼬리': '꼭'" in bad[1], (x, bad)
q, bad = quiz.build({"q": [A, A, B, {**C, "w": ["take part of", "look forward to", "get rid of"]}]}, NOTE, SRC); assert len(q) == 2 and "같은 유형" in bad[0] and "노트의 표현" in bad[1], bad
q, bad = quiz.build({"q": [{**A, "q": "근거 없이 자료를 넣으면 왜 안 되나요?", "a": "힘이 많이 약해서"}, B, C]}, NOTE, SRC); assert not bad, bad
print("ok")
