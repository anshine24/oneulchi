import book

# 나눌 곳: 순서, 범위, 겹침, 너무 긴 묶음
p = lambda s, t="", x=False: {"start": s, "title": t, "skip": x}
assert book.cuts([p(9, "나"), p(3, "가"), p(9, "다"), p(99)], 20) == [{"a": 1, "t": "가", "x": False}, {"a": 9, "t": "나", "x": False}]
l = book.cuts([p(1, "긴 장"), p(101, "끝")], 110)
assert [c["a"] for c in l] == [1, 34, 67, 101] and l[1]["t"] == "긴 장 (2)"
assert book.cuts([], 5) == [{"a": 1, "t": "", "x": False}]
assert [c["a"] for c in book.even(45)] == [1, 16, 31] and len(book.even(1)) == 1
assert book.gist("") == "" and "3장 손절" in book.gist("가" * 40 + "\n" + "나" * 40 + "\n3장 손절\n" + "다" * 40)

raw = ["손신이 10%를 넘으면 멈춘다. 다음은 100달러를 기준으로 본다", "둘째 쪽은 그대로다"]
out = {"pages": [{"text": "손실이 70%를 넘으면 멈춘다. 다음은 100달러를 기준으로 본다. …의 3배", "join": "new"}, {"text": "전혀 다른 말로 새로 썼다", "join": "new"}],
       "changed": [], "doubts": [{"page": 1, "quote": "100달러", "why": "흐림"}, {"page": 1, "quote": "없는 말", "why": "x"}]}
pages, ask = book.check(out, raw)
assert [(d["i"], d["q"]) for d in ask] == [(0, "70"), (0, "100달러"), (0, "…"), (0, "3"), (1, raw[1])] and ask[-1]["all"], ask
assert pages[1] == raw[1]
assert book.fixed(pages, ask, ["10", "100달러", "손실", "2", "둘째 쪽."]) == ["손실이 10%를 넘으면 멈춘다. 다음은 100달러를 기준으로 본다. 손실의 2배", "둘째 쪽."]
# 사진에서 확인했다고 적은 숫자는 묻지 않는다
out["changed"] = [{"before": "10", "after": "70%", "clear": True}, {"before": "", "after": "3배", "clear": True}]
out["doubts"] = []
assert [d["q"] for d in book.check(out, raw)[1]] == ["…", raw[1]]
print("ok")
