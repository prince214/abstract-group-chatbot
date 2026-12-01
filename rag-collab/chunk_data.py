import os, getpass
from datetime import date
from pathlib import Path
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter

from constants import PDF_METADATA_MAP



from dotenv import load_dotenv

load_dotenv()  # loads variables from .env into os.environ




def load_pdf():
    # Root folder in Colab
    root_folder = "pdf"

    # Find all PDF files in the root folder
    pdf_files = list[Path](Path(root_folder).glob("*.pdf"))

    if not pdf_files:
        raise FileNotFoundError("No PDF file found in the root folder /content")

    # Pick the first PDF found
    pdf_path = str(pdf_files[1])

    print("PDF file found:", pdf_path)
    return pdf_path


def load_pdf_with_metadata(pdf_path, custom_metadata):
    path = Path(pdf_path)
    loader = PyPDFLoader(str(path))
    docs = loader.load()
    for i, doc in enumerate(docs):
        doc.metadata = {
            "source": path.as_posix(),
            "source_type": "pdf",
            "file_name": path.name,
            "page": i + 1,
            "company_name": "Abstract Group",
            "last_checked_date": str(date.today()),
            **custom_metadata,
        }
    
    return docs

"""
------------------------------------
Splitting the Document into Chunks
------------------------------------
"""

def split_document_into_chunks(all_docs):
    
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=900,
        chunk_overlap=150,
        separators=[
            "\n\n",
            "\n",
            ". ",
            "? ",
            "! ",
            " ",
            ""
        ]
    )

    chunks = splitter.split_documents(all_docs)

    for i, chunk in enumerate(chunks):
        source_name = Path(chunk.metadata.get("source", "unknown")).stem
        page = chunk.metadata.get("page", "unknown")
        category = chunk.metadata.get("category", "unknown")

        chunk.metadata["chunk_id"] = f"{category}_{source_name}_page_{page}_chunk_{i+1}"
        chunk.metadata["chunk_index"] = i
        chunk.metadata["chunk_char_count"] = len(chunk.page_content)

    print("Total chunks:", len(chunks))
    print(chunks[0].metadata)
    print(chunks[0].page_content[:400])

    return chunks


def main(pdf_folder="pdf"):
    pdf_folder = Path(pdf_folder)
    all_docs = []

    for file_name, custom_metadata in PDF_METADATA_MAP.items():
        pdf_path = pdf_folder / file_name

        if not pdf_path.exists():
            print(f"File not found: {pdf_path}")
            continue

        docs = load_pdf_with_metadata(pdf_path, custom_metadata)
        all_docs.extend(docs)

    if not all_docs:
        raise ValueError("No PDF pages loaded; check pdf/ folder and PDF_METADATA_MAP.")

    return split_document_into_chunks(all_docs)


if __name__ == "__main__":
    chunks = main()
    print("Total chunks:", len(chunks))
    print(chunks[0].metadata)
    print(chunks[0].page_content[:500])