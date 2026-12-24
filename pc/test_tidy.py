import tidy

raw = ["다음 쪽은 100포인트와 랫수를 정하\n는 법입니다.손신이 10%를 넘", "으면 멈춥니다"]
page = lambda t, j="new": {"text": t, "join": j}
out = {"pages": [page("다음 쪽은 100포인트와 랏수를 정하는 법입니다. 손실이 10%를 넘"), page("으면 멈춥니다.", "word")], "changed": []}
assert tidy.build(out, raw) == (["다음 쪽은 100포인트와 랏수를 정하는 법입니다. 손실이 10%를 넘으면 멈춥니다."], 0, 0)
# 말없이 바뀐 숫자는 되돌리고, 사진에서 확인한 숫자는 받는다
out["pages"][0]["text"] = out["pages"][0]["text"].replace("10%", "70%")
r = tidy.build(out, raw)
assert "10%" in r[0][0] and "100포인트" in r[0][0] and r[2] == 1
assert "70%" in tidy.build({**out, "changed": [{"before": "10%", "after": "70%", "clear": True}]}, raw)[0][0]
assert "10%" in tidy.build({**out, "changed": [{"before": "10%", "after": "70%", "clear": False}]}, raw)[0][0]
# 새로 쓴 글과 부풀린 글은 받지 않는다
assert tidy.build({"pages": [page("요약하면 손실을 줄이라는 뜻이다."), page("으면 멈춥니다.", "word")], "changed": []}, raw)[1] == 1
assert tidy.build({"pages": [page(raw[0] + "덧붙인 말" * 60), page("으면 멈춥니다.")], "changed": []}, raw)[1] == 1
try:
    tidy.build({"pages": [page("a")], "changed": []}, raw)
    raise SystemExit("쪽 수가 다른데 통과")
except ValueError:
    pass
print("ok")
