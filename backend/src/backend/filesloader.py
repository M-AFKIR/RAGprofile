import os
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pathlib import Path
from langchain_core.documents import Document
from langchain_text_splitters import (
    MarkdownHeaderTextSplitter,
    RecursiveCharacterTextSplitter,
)


## loading the files
def process_all_files(md_directory):

    all_documents =[]
    md_dir =Path(md_directory).resolve()

    md_files = list(md_dir.rglob('**/*.md'))

    print(f"Found {len(md_files)} md files")
    
    for md_file in md_files :
        print(f"Processing {md_file.name}")

         
        try:
            content = md_file.read_text(encoding="utf-8")
            doc = Document(
                page_content=content,
                metadata={
                    "source_file": md_file.name,
                    "file_type": "md",
                },
            )
            all_documents.append(doc)
            print(f"Loaded {md_file.name} ({len(content)} chars)")

        except Exception as e:
            print(f"Error : {e}")
        
    print(f"\nTotal documents loaded is : {len(all_documents)}")
    return all_documents


## chunking
def split_documents(documents, chunk_size=1000, chunk_overlap=200):
    headers_to_split_on = [
        ("#", "title"),
        ("##", "section"),
        ("###", "subsection"),
    ]
    md_splitter = MarkdownHeaderTextSplitter(
        headers_to_split_on=headers_to_split_on,
        strip_headers=False,  # keeps the heading text inside page_content too
    )

    header_docs = []
    for doc in documents:
        splits = md_splitter.split_text(doc.page_content)
        for s in splits:
            # preserve source_file / file_type metadata from the parent doc
            s.metadata.update(doc.metadata)
        header_docs.extend(splits)

    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        separators=["\n\n", "\n", " ", ""],
    )
    return text_splitter.split_documents(header_docs)



