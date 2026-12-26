import base64
import io
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from PIL import Image
from studio import compile_payload, generate, job_options, normalize_png, decode_request

def png(image):
    out = io.BytesIO()
    image.save(out, format="PNG")
    return out.getvalue()

class StudioTest(unittest.TestCase):
    def test_whitens_full_perimeter_but_keeps_contact_shadow(self):
        image = Image.new("RGB", (100, 100), (250, 252, 251))
        image.putpixel((50, 74), (180, 180, 180))
        out = normalize_png(png(image))
        self.assertTrue(out["whiteEdgeVerified"])
        result = Image.open(io.BytesIO(base64.b64decode(out["b64"])))
        self.assertEqual(result.getpixel((0, 25)), (247, 247, 247))
        self.assertEqual(result.getpixel((50, 74)), (180, 180, 180))

    def test_does_not_paint_over_object_touching_edge(self):
        image = Image.new("RGB", (100, 100), "white")
        image.putpixel((99, 50), (80, 20, 0))
        out = normalize_png(png(image))
        self.assertFalse(out["whiteEdgeVerified"])
        self.assertEqual(Image.open(io.BytesIO(base64.b64decode(out["b64"]))).getpixel((99, 50)), (80, 20, 0))

    def test_composites_transparency_on_white(self):
        image = Image.new("RGBA", (100, 100))
        self.assertTrue(normalize_png(png(image))["whiteEdgeVerified"])

    def test_recipe_vs_hack_guardrails(self):
        recipe = compile_payload("Soup", "1:1", "1K", "recipe", "overhead", [], [], False, 0)
        self.assertIn("matte white ceramic", recipe["input"][0]["text"])
        self.assertIn("90°", recipe["input"][0]["text"])
        hack = compile_payload("Chicken sandwich", "4:5", "2K", "fast-hack", "side", [], [], False, 0)
        self.assertIn("unbranded takeout packaging", hack["input"][0]["text"])
        self.assertIn("Low three-quarter", hack["input"][0]["text"])
        self.assertEqual(hack["response_format"]["aspect_ratio"], "4:5")
        self.assertFalse(hack["store"])

    def test_source_is_sent_on_edit(self):
        ref = {"type": "image", "mime_type": "image/png", "data": "prefix"}
        out = compile_payload("Less shine", "1:1", "1K", "recipe", "side", [ref], [], True, 0)
        self.assertIn("chosen photo", out["input"][0]["text"])
        self.assertEqual(out["input"][1], ref)
        with self.assertRaises(ValueError):
            generate({"prompt": "Less shine", "edit": True}, [], "test")

    def test_four_options_and_partial_failure(self):
        seen = []
        def render(payload, _):
            text = payload["input"][0]["text"]
            seen.append(text)
            if "texture emphasis" in text:
                raise HTTPError("fixture", 429, "limited", {}, None)
            return {"b64": "fixture"}
        result = generate({"prompt": "Soup", "count": 4}, [], "test", render)
        self.assertEqual(len(result["images"]), 3)
        self.assertEqual(len(set(seen)), 4)

    def test_rate_limit_is_plain_language(self):
        def render(*_):
            raise HTTPError("fixture", 429, "limited", {}, None)
        with self.assertRaisesRegex(RuntimeError, "rate limited"):
            generate({"prompt": "Soup"}, [], "test", render)

    def test_malformed_requests(self):
        for body in ({"prompt": "x", "count": 5}, {"prompt": ""}, {"prompt": "x", "ratio": "bad"}):
            with self.assertRaises(ValueError):
                job_options(body)
        with self.assertRaises(ValueError):
            decode_request("application/json", b"[]")

    def test_final_image_only_and_no_key_in_url(self):
        image = base64.b64encode(png(Image.new("RGB", (100,100), "white"))).decode()
        from studio import render
        from json import dumps
        data = {"steps": [{"type":"thought","content":[{"type":"image","data":"junk"}]},
            {"type":"model_output","content":[{"type":"image","data":image}]}]}
        with patch("studio.urlopen", return_value=io.BytesIO(dumps(data).encode())) as fetch:
            self.assertTrue(render({}, "test-key")["whiteEdgeVerified"])
        request = fetch.call_args.args[0]
        self.assertNotIn("test-key", request.full_url)
        self.assertEqual(request.get_header("X-goog-api-key"), "test-key")

if __name__ == "__main__":
    unittest.main()
