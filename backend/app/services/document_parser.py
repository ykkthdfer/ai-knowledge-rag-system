import re
from typing import List, Dict
from pathlib import Path


def parse_pdf(file_path: str) -> str:
    try:
        import pdfplumber
        text_parts = []
        with pdfplumber.open(file_path) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text_parts.append(page_text)
        return "\n\n".join(text_parts)
    except ImportError:
        raise RuntimeError("请安装 pdfplumber: pip install pdfplumber")


def parse_docx(file_path: str) -> str:
    try:
        from docx import Document
        doc = Document(file_path)
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        return "\n\n".join(paragraphs)
    except ImportError:
        raise RuntimeError("请安装 python-docx: pip install python-docx")


def parse_xlsx(file_path: str) -> str:
    try:
        from openpyxl import load_workbook
        wb = load_workbook(file_path, read_only=True, data_only=True)
        text_parts = []
        for sheet in wb.worksheets:
            sheet_text = [f"[Sheet: {sheet.title}]"]
            for row in sheet.iter_rows(values_only=True):
                row_text = " | ".join(str(cell) if cell is not None else "" for cell in row)
                if row_text.strip(" |"):
                    sheet_text.append(row_text)
            if len(sheet_text) > 1:
                text_parts.append("\n".join(sheet_text))
        wb.close()
        return "\n\n".join(text_parts)
    except ImportError:
        raise RuntimeError("请安装 openpyxl: pip install openpyxl")


def parse_txt(file_path: str) -> str:
    with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
        return f.read()


PARSERS = {
    "pdf": parse_pdf,
    "docx": parse_docx,
    "xlsx": parse_xlsx,
    "txt": parse_txt,
    "md": parse_txt,
}


def extract_text(file_path: str, file_type: str) -> str:
    file_type = file_type.lower().lstrip(".")
    parser = PARSERS.get(file_type)
    if not parser:
        raise ValueError(f"不支持的文件类型: {file_type}")
    return parser(file_path)


def clean_text(text: str) -> str:
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" +\n", "\n", text)
    return text.strip()


def split_text(
    text: str,
    chunk_size: int = 512,
    chunk_overlap: int = 64,
) -> List[Dict]:
    text = clean_text(text)
    if not text:
        return []

    sentences = re.split(r"(?<=[。！？.!?\n])", text)
    sentences = [s.strip() for s in sentences if s.strip()]

    chunks = []
    current_chunk: List[str] = []
    current_len = 0

    for sentence in sentences:
        sentence_len = len(sentence)

        if current_len + sentence_len > chunk_size and current_chunk:
            chunk_text = "".join(current_chunk)
            chunks.append({
                "content": chunk_text,
                "token_count": len(chunk_text),
            })

            if chunk_overlap > 0:
                overlap_text = chunk_text[-chunk_overlap:]
                current_chunk = [overlap_text]
                current_len = len(overlap_text)
            else:
                current_chunk = []
                current_len = 0

        current_chunk.append(sentence)
        current_len += sentence_len

    if current_chunk:
        chunk_text = "".join(current_chunk)
        if chunk_text.strip():
            chunks.append({
                "content": chunk_text,
                "token_count": len(chunk_text),
            })

    for i, chunk in enumerate(chunks):
        chunk["chunk_index"] = i

    return chunks