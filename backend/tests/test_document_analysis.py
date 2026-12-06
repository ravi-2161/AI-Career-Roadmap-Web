from io import BytesIO

import fitz
import pytest
from docx import Document

from backend.app.models.document_analysis import ResumePersonalDetails
from backend.app.services.document_analysis import (
    _contains_phrase,
    _source_grounded_items,
)
from backend.app.services.document_processing import (
    DocumentProcessingError,
    extract_personal_details,
    extract_resume_text,
    redact_personal_information,
    validate_resume_file,
)


def create_pdf(text: str) -> bytes:
    document = fitz.open()
    page = document.new_page()
    page.insert_text((72, 72), text)
    content = document.tobytes()
    document.close()
    return content


def create_password_protected_pdf() -> bytes:
    document = fitz.open()
    document.new_page()
    content = document.tobytes(
        encryption=fitz.PDF_ENCRYPT_AES_256,
        user_pw="secret",
    )
    document.close()
    return content


def create_docx(text: str) -> bytes:
    document = Document()
    document.add_paragraph(text)
    content = BytesIO()
    document.save(content)
    return content.getvalue()


def test_extracts_text_from_valid_pdf() -> None:
    pdf_result = extract_resume_text(
        file_name="resume.pdf",
        content_type="application/pdf",
        content=create_pdf("Python developer with FastAPI experience"),
    )

    assert pdf_result.text == "Python developer with FastAPI experience"
    assert pdf_result.page_count == 1


def test_extracts_text_from_valid_docx() -> None:
    docx = create_docx("Data analyst experienced with SQL")

    docx_result = extract_resume_text(
        file_name="resume.docx",
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        content=docx,
    )

    assert docx_result.text == "Data analyst experienced with SQL"
    assert docx_result.word_count == 5


def test_rejects_mismatched_and_unreadable_files() -> None:
    with pytest.raises(DocumentProcessingError, match="matching content type"):
        validate_resume_file("resume.pdf", "text/plain", b"%PDF-1.7")

    with pytest.raises(DocumentProcessingError, match="invalid signature"):
        validate_resume_file("resume.pdf", "application/pdf", b"not a pdf")

    with pytest.raises(DocumentProcessingError, match="No readable text"):
        extract_resume_text(
            file_name="scan.pdf",
            content_type="application/pdf",
            content=create_pdf(""),
        )

    with pytest.raises(DocumentProcessingError, match="Password-protected"):
        validate_resume_file(
            "protected.pdf",
            "application/pdf",
            create_password_protected_pdf(),
        )


def test_redacts_detected_contact_details_before_prompt_use() -> None:
    resume_text = (
        "Ravi Kumar\n"
        "Email: ravi@example.com\n"
        "Phone: +1 415 555 0134\n"
        "https://example.com/portfolio\n"
        "Built Python services."
    )
    details = extract_personal_details(resume_text)
    redacted = redact_personal_information(resume_text, details)

    assert details.full_name == "Ravi Kumar"
    assert details.email == "ravi@example.com"
    assert "[NAME REDACTED]" in redacted
    assert "[EMAIL REDACTED]" not in redacted
    assert "ravi@example.com" not in redacted
    assert "555 0134" not in redacted
    assert "https://example.com" not in redacted
    assert "Built Python services." in redacted


def test_source_grounding_requires_nonempty_phrase_in_source() -> None:
    source = "Experience with Python, FastAPI, and SQL."

    assert _contains_phrase(source, "fastapi")
    assert _contains_phrase(source, "SQL.")
    assert not _contains_phrase(source, "")
    assert _source_grounded_items(
        source,
        ["Python", "Cloud security", "FastAPI"],
    ) == ["Python", "FastAPI"]


def test_personal_details_schema_can_be_used_for_redaction() -> None:
    details = ResumePersonalDetails(email="candidate@example.com")

    redacted = redact_personal_information(
        "Contact candidate@example.com for details.",
        details,
    )

    assert "candidate@example.com" not in redacted
