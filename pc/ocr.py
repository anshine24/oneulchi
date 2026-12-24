"""책 사진을 읽어 쪽마다 글 하나로 만든다. PaddleOCR이 깔린 별도 Python으로 실행한다: ocr.py 결과.json 사진..."""
import json, os, sys
os.environ.setdefault("PADDLE_PDX_MODEL_SOURCE", "bos")
from PIL import Image, ImageOps
import numpy as np
from paddleocr import PaddleOCR

ocr = PaddleOCR(engine="onnxruntime", text_detection_model_name="PP-OCRv5_mobile_det", text_recognition_model_name="korean_PP-OCRv5_mobile_rec",
                text_det_limit_side_len=1600, text_det_limit_type="max",
                use_doc_orientation_classify=False, use_doc_unwarping=False, use_textline_orientation=False)


def lines(boxes, texts):
    """같은 높이의 조각을 한 줄로 잇는다."""
    items = sorted(({"y": (b[1] + b[3]) / 2, "h": b[3] - b[1], "x": b[0], "t": t} for b, t in zip(boxes, texts) if t.strip()), key=lambda i: i["y"])
    rows = []
    for i in items:
        if rows and abs(rows[-1][-1]["y"] - i["y"]) < min(rows[-1][-1]["h"], i["h"]) * .5:
            rows[-1].append(i)
        else:
            rows.append([i])
    return "\n".join("  ".join(i["t"] for i in sorted(r, key=lambda i: i["x"])) for r in rows)


out = []
for f in sys.argv[2:]:
    im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
    r = ocr.predict(np.asarray(im)[:, :, ::-1].copy())[0]
    out.append(lines(r["rec_boxes"], r["rec_texts"]))
open(sys.argv[1], "w", encoding="utf-8").write(json.dumps(out, ensure_ascii=False))
