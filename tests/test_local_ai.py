"""The loopback assistant tests run entirely offline, with no model download."""

import copy
import http.client
import importlib.util
import json
from pathlib import Path
import threading
import unittest

source = Path(__file__).resolve().parents[1] / "ai" / "local.py"
spec = importlib.util.spec_from_file_location("rd_local", source)
ai = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ai)


def demo(count=5):
    content = {
        "excerpts": [{"id": i, "text": f"Only passage {i}."} for i in range(1, 7)],
        "focus": {name: [i + 1] for i, name in enumerate(ai.TOPICS[:count])},
    }
    return {
        "messages": [
            {"role": "system", "content": "Draft a quiz."},
            {"role": "user", "content": json.dumps(content)},
        ],
        "count": count,
        "model": "qwen3-4b-local",
    }


class LocalAssistant(unittest.TestCase):
    def test_rebuild_request_and_constrain_sources(self):
        for count in (1, 5):
            data = dict(demo(count), api_key="ignored", tools=["ignore"], max_tokens=1000000)
            body = ai.payload(data)
            self.assertNotIn("api_key", body)
            self.assertNotIn("tools", body)
            self.assertLessEqual(body["max_tokens"], 3200)
            schema = body["response_format"]["json_schema"]["schema"]
            self.assertEqual(schema["required"], ai.TOPICS[:count])
            for i, item in enumerate(schema["properties"].values()):
                self.assertEqual(item["properties"]["quote"]["enum"], [f"Only passage {i+1}."])

    def test_reject_wrong_role_size_and_sources(self):
        data = demo()
        for key, value in (("count", 2), ("count", True), ("messages", []), ("model", "file")):
            with self.assertRaises(ValueError):
                ai.payload({**data, key: value})
        for bad in ("no JSON", '{"x":1}', '[]', "x" * 7100):
            item = copy.deepcopy(data)
            item["messages"][1]["content"] = bad
            with self.assertRaises(ValueError):
                ai.payload(item)
        item = demo()
        item["messages"][0]["role"] = "tool"
        with self.assertRaises(ValueError):
            ai.payload(item)
        for invalid in (None, [0], [-1], [7], [True], [1, 2, 3, 4, 5, 6], []):
            item = demo()
            user = json.loads(item["messages"][1]["content"])
            user["focus"]["aim"] = invalid
            item["messages"][1]["content"] = json.dumps(user)
            with self.assertRaises(ValueError):
                ai.payload(item)


class Loopback(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        def stub(body, disconnected):
            return {"ok": True}

        cls.server = ai.Server(0, stub)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.thread.join()
        cls.server.server_close()

    def call(self, method="POST", origin=ai.SITE, route="/api/quiz", body=None, **extra):
        c = http.client.HTTPConnection(ai.HOST, self.server.server_port, timeout=3)
        headers = {"Content-Type": "application/json", **extra}
        if origin:
            headers["Origin"] = origin
        try:
            c.request(method, route, json.dumps(demo()) if body is None else body, headers)
            response = c.getresponse()
            return response.status, response.headers, response.read()
        finally:
            c.close()

    def test_allowed_origins_and_preflight(self):
        self.assertEqual(self.server.server_address[0], "127.0.0.1")
        for origin in (ai.SITE, ai.LAN):
            status, headers, _ = self.call("OPTIONS", origin)
            self.assertEqual(status, 204)
            self.assertEqual(headers["Access-Control-Allow-Origin"], origin)
            self.assertEqual(headers["Access-Control-Allow-Private-Network"], "true")
            code, headers, data = self.call(origin=origin)
            self.assertEqual(code, 200)
            self.assertEqual(headers["Cache-Control"], "no-store")
            self.assertEqual(json.loads(data), {"ok": True})

    def test_private_origin_and_host_only(self):
        for origin in ("https://example.invalid", "null", ai.SITE + ".example.invalid", None):
            code, headers, _ = self.call(origin=origin)
            self.assertEqual(code, 403)
            self.assertNotIn("Access-Control-Allow-Origin", headers)
        self.assertEqual(self.call(Host="example.invalid")[0], 403)
        self.assertEqual(self.call(Authorization="must-not-receive")[0], 403)
        self.assertEqual(self.call(route="/other")[0], 403)
        self.assertEqual(self.call(body="x" * 36001)[0], 400)
        self.assertEqual(self.call(body="{}")[0], 400)

    def test_no_second_generation_in_parallel(self):
        with self.server.busy:
            self.assertEqual(self.call()[0], 429)


if __name__ == "__main__":
    unittest.main()
