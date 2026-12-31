from pathlib import Path
import pymupdf
from langchain_core.documents import Document
from langchain_text_splitters import (
    MarkdownHeaderTextSplitter,
    RecursiveCharacterTextSplitter,
)


def _load_markdown_files(data_dir: Path) -> list[Document]:
    docs: list[Document] = []
    md_files = sorted(data_dir.rglob("*.md"))
    print(f"Found {len(md_files)} Markdown files")

    for md_file in md_files:
        rel_path = str(md_file.relative_to(data_dir))
        print(f"Processing MD: {rel_path}")
        try:
            content = md_file.read_text(encoding="utf-8").strip()
            if not content:
                print(f"Warning: {rel_path} is empty, skipping.")
                continue
            docs.append(
                Document(
                    page_content=content,
                    metadata={
                        "source_file": rel_path,
                        "file_type": "md",
                    },
                )
            )
            print(f"Loaded {rel_path} ({len(content)} chars)")
        except Exception as e:
            print(f"Error loading {rel_path}: {e}")

    return docs


def _load_pdf_files(data_dir: Path) -> list[Document]:
    docs: list[Document] = []
    pdf_files = sorted(data_dir.rglob("*.pdf"))
    print(f"Found {len(pdf_files)} PDF files")

    for pdf_file in pdf_files:
        rel_path = str(pdf_file.relative_to(data_dir))
        print(f"Processing PDF: {rel_path}")
        try:
            page_docs: list[Document] = []
            with pymupdf.open(pdf_file) as pdf:
                for page_idx, page in enumerate(pdf):
                    text = page.get_text("text").strip()
                    links = [
                        link["uri"]
                        for link in page.get_links()
                        if link.get("uri")
                    ]
                    if links:
                        unique_links = list(dict.fromkeys(links))
                        text = f"{text}\n\nLinks:\n" + "\n".join(unique_links)
                        text = text.strip()

                    if text:
                        page_docs.append(
                            Document(
                                page_content=text,
                                metadata={
                                    "source_file": rel_path,
                                    "file_type": "pdf",
                                    "page": page_idx + 1,
                                },
                            )
                        )

            if not page_docs:
                print(
                    f"Warning: {rel_path} has no selectable text (likely scanned/image PDF). "
                    "Make sure its details are summarized in certificates.md."
                )
            else:
                docs.extend(page_docs)
                total_chars = sum(len(d.page_content) for d in page_docs)
                print(
                    f"Loaded {rel_path} ({len(page_docs)} page(s), {total_chars} chars)"
                )
        except Exception as e:
            print(f"Error loading {rel_path}: {e}")

    return docs


def process_all_files(data_directory: str | Path) -> list[Document]:
    data_dir = Path(data_directory).resolve()
    all_documents: list[Document] = []
    all_documents.extend(_load_markdown_files(data_dir))
    all_documents.extend(_load_pdf_files(data_dir))

    print(f"\nTotal documents loaded: {len(all_documents)}")
    return all_documents


def split_documents(
    documents: list[Document],
    chunk_size: int = 1000,
    chunk_overlap: int = 150,
) -> list[Document]:
    headers_to_split_on = [
        ("#", "title"),
        ("##", "section"),
        ("###", "subsection"),
    ]
    md_splitter = MarkdownHeaderTextSplitter(
        headers_to_split_on=headers_to_split_on,
        strip_headers=False,
    )

    pre_split_docs: list[Document] = []
    for doc in documents:
        if doc.metadata.get("file_type") == "md":
            splits = md_splitter.split_text(doc.page_content)
            for s in splits:
                s.metadata.update(doc.metadata)
            pre_split_docs.extend(splits)
        else:
            pre_split_docs.append(doc)

    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        separators=["\n\n", "\n", " ", ""],
    )
    chunks = text_splitter.split_documents(pre_split_docs)
    print(f"Split {len(documents)} documents into {len(chunks)} chunks")
    return chunks
