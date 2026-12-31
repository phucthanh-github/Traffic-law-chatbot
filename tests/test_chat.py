import json
import os
import unittest
from contextlib import nullcontext
from types import SimpleNamespace
from unittest.mock import patch

import groq
from fastapi.testclient import TestClient

from api import app
from ai_service.chat.retriever import retrieve


def chat_events(history=None):
    response = TestClient(app).post(
        "/chat", json={"question": "Biển này là gì?", "chat_history": history or []}
    )
    return [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith("data: ")]


@patch.dict(os.environ, {"GROQ_API_KEY": "test-only"})
class ChatTests(unittest.TestCase):
    @patch("ai_service.chat.routes.groq.Groq")
    @patch("ai_service.chat.retriever.retrieve", return_value=["[Nguồn: Luật mẫu]"])
    def test_rewrite_and_stream(self, search, groq_client):
        create = groq_client.return_value.__enter__.return_value.chat.completions.create
        rewrite = SimpleNamespace(message=SimpleNamespace(content="Cấm đi ngược chiều"), finish_reason="stop")
        delta = SimpleNamespace(content="Kết quả", reasoning="hidden")
        chunk = SimpleNamespace(choices=[SimpleNamespace(delta=delta, finish_reason=None)])
        create.side_effect = [
            SimpleNamespace(choices=[rewrite]),
            nullcontext([SimpleNamespace(choices=[]), chunk]),
        ]
        history = [{"role": "assistant", "content": "P-102"}]
        self.assertEqual(chat_events(history), [{"type": "token", "content": "Kết quả"}, {"type": "done"}])
        search.assert_called_once_with("Cấm đi ngược chiều")
        rewrite_call, stream_call = create.call_args_list
        for call in (rewrite_call, stream_call):
            self.assertEqual(call.kwargs["model"], "openai/gpt-oss-120b")
            self.assertFalse(call.kwargs["include_reasoning"])
        self.assertIn("P-102", rewrite_call.kwargs["messages"][1]["content"])
        self.assertTrue(stream_call.kwargs["stream"])
        self.assertIn("Luật mẫu", stream_call.kwargs["messages"][0]["content"])
        self.assertEqual(stream_call.kwargs["messages"][1], history[0])

    @patch.dict(os.environ, {"GROQ_API_KEY": "", "HF_TOKEN": "unused"})
    @patch("ai_service.chat.routes.groq.Groq")
    def test_missing_key(self, groq_client):
        error, = chat_events()
        self.assertEqual(error["type"], "error")
        self.assertIn("GROQ_API_KEY", error["content"])
        groq_client.assert_not_called()

    @patch("ai_service.chat.routes.groq.Groq", side_effect=groq.GroqError("private diagnostic"))
    def test_error_does_not_expose_provider_details(self, _client):
        error, = chat_events()
        self.assertEqual(error["type"], "error")
        self.assertNotIn("private diagnostic", error["content"])

    def test_local_retrieval(self):
        self.assertEqual(retrieve(""), [])
        documents = retrieve("không chấp hành hiệu lệnh của đèn tín hiệu giao thông")
        self.assertTrue(any("đèn tín hiệu giao thông" in text for text in documents))
        self.assertTrue(all("[Nguồn:" in text for text in documents))
