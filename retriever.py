"""Local lexical search over the original law excerpts, with no embedding model."""

import re
import sqlite3
from contextlib import closing
from functools import lru_cache
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer

ROOT = Path(__file__).resolve().parent


def load_documents() -> list[str]:
    # Read only the original text from the project's Chroma snapshot. Opening it
    # via a vector client can migrate the store and initialize an embedding model.
    snapshot = ROOT / "chroma_db_pdf_v4" / "chroma.sqlite3"
    if snapshot.is_file():
        try:
            with closing(sqlite3.connect(snapshot.as_uri() + "?mode=ro", uri=True)) as db:
                rows = db.execute(
                    "SELECT string_value FROM embedding_metadata "
                    "WHERE key = 'chroma:document' ORDER BY id"
                )
                documents = [text for (text,) in rows if text]
                if documents:
                    return documents
        except sqlite3.DatabaseError:
            # Other Chroma versions may use a different schema.
            pass
    return parse_pdfs()


def parse_pdfs() -> list[str]:
    from pypdf import PdfReader
    from langchain_text_splitters import RecursiveCharacterTextSplitter

    pdf_files = [
        {"file": "Luật đường bộ.pdf", "name": "Luật Đường bộ số 35/2024/QH15"},
        {"file": "Luật trật tự, an toàn giao thông đường bộ.pdf", "name": "Luật Trật tự an toàn giao thông đường bộ số 36/2024/QH15"},
        {"file": "nghị định 168.pdf", "name": "Nghị định số 168/2024/NĐ-CP (Xử phạt vi phạm hành chính)"}
    ]

    docs = []
    for pdf_info in pdf_files:
        filepath = ROOT / pdf_info["file"]
        doc_name = pdf_info["name"]

        if not filepath.is_file():
            print(f"Canh bao: Khong tim thay file {filepath}")
            continue

        print(f"Dang doc: {filepath}...")
        reader = PdfReader(filepath)
        full_text = ""
        for idx, page in enumerate(reader.pages):
            text = page.extract_text()
            if text:
                full_text += f"\n--- TRANG {idx+1} ---\n" + text

        # Phân tích theo Điều
        pattern = r'(?=\nĐiều\s+\d+)'
        parts = re.split(pattern, full_text)

        current_chapter = "Không rõ"
        for part in parts:
            part = part.strip()
            if not part:
                continue

            # Lấy Chương hiện tại nếu có xuất hiện Chương mới trước Điều
            chapter_matches = re.findall(r'(?:Chương\s+[I|V|X|L|C|D|M\d]+.*?)(?=\n|\Z)', part, re.IGNORECASE)
            if chapter_matches:
                current_chapter = chapter_matches[-1].strip()

            if part.startswith("Điều"):
                first_line = part.split("\n")[0]
                article_match = re.match(r'Điều\s+(\d+)[\.:\s]+(.*)', first_line)

                if article_match:
                    art_num = article_match.group(1)
                    art_name = article_match.group(2).strip()

                    header = f"[Nguồn: {doc_name} | {current_chapter} | Điều {art_num}. {art_name}]"
                    docs.append((header, part))

    if not docs:
        raise FileNotFoundError("Không tìm thấy tài liệu luật để tra cứu.")

    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=150)
    return [
        f"{header}\nNội dung luật:\n{chunk}"
        for header, article in docs
        for chunk in splitter.split_text(article)
    ]


@lru_cache(maxsize=1)
def build_index():
    documents = load_documents()
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, token_pattern=r"(?u)\b\w+\b")
    matrix = vectorizer.fit_transform(documents)
    return documents, vectorizer, matrix


def retrieve(query: str) -> list[str]:
    documents, vectorizer, matrix = build_index()
    scores = (matrix @ vectorizer.transform([query]).T).toarray().ravel()
    selected = []
    for index in scores.argsort()[::-1][:4]:
        if scores[index] <= 0:
            break
        # Chunks can start midway through a list. Keep the preceding passage
        # from the same article for context, including introductory amounts.
        if index and documents[index - 1].split("\n", 1)[0] == documents[index].split("\n", 1)[0]:
            selected.append(index - 1)
        selected.append(index)
    return [documents[i] for i in dict.fromkeys(selected)]
