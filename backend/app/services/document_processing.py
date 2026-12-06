import re
import zipfile
from dataclasses import dataclass
from io import BytesIO
from pathlib import PureWindowsPath

import fitz
from docx import Document
from docx.opc.exceptions import PackageNotFoundError

from backend.app.models.document_analysis import ResumePersonalDetails
from backend.app.services.storage import ALLOWED_DOCUMENT_TYPES, MAX_DOCUMENT_SIZE

MAX_EXTRACTED_CHARACTERS = 50_000
MAX_PDF_PAGES = 100
MAX_DOCX_UNCOMPRESSED_SIZE = 50 * 1024 * 1024
MAX_DOCX_ENTRIES = 2_000

_WORD_PATTERN = re.compile(r"\b[\w'-]+\b", re.UNICODE)
_EMAIL_PATTERN = re.compile(r"(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_PHONE_PATTERN = re.compile(
    r"(?<!\w)(?:\+\d{1,3}[\s().-]*)?(?:\(?\d{2,4}\)?[\s.-]*)?\d{3}[\s.-]?\d{4}(?!\w)"
)
_URL_PATTERN = re.compile(
    r"(?i)\b(?:https?://|www\.)[^\s<>]+|\b(?:linkedin|github)\.com/[^\s<>]+"
)
_CONTACT_LINE_PATTERN = re.compile(
    r"(?i)^\s*(?:e-?mail|phone|mobile|telephone|address|location|linkedin|github|portfolio|website)"
    r"\s*[:|]\s*.*$"
)
_LOCATION_LINE_PATTERN = re.compile(r"(?i)^\s*(?:location|address)\s*[:|]\s*(.+?)\s*$")
_NAME_EXCLUSIONS = {
    "curriculum vitae",
    "professional summary",
    "software engineer",
    "computer science student",
    "resume",
}


class DocumentProcessingError(ValueError):
    pass


@dataclass(frozen=True)
class ExtractedDocument:
    text: str
    page_count: int
    word_count: int
    truncated: bool


def _extension(file_name: str) -> str:
    return PureWindowsPath(file_name.replace("/", "\\")).suffix.lower()


def _check_docx_package(content: bytes) -> None:
    try:
        with zipfile.ZipFile(BytesIO(content)) as archive:
            entries = archive.infolist()
            names = {entry.filename for entry in entries}
            total_uncompressed_size = sum(entry.file_size for entry in entries)
            if (
                len(entries) > MAX_DOCX_ENTRIES
                or total_uncompressed_size > MAX_DOCX_UNCOMPRESSED_SIZE
                or "[Content_Types].xml" not in names
                or "word/document.xml" not in names
                or any(entry.flag_bits & 0x1 for entry in entries)
            ):
                raise DocumentProcessingError("The uploaded DOCX file is invalid or too large to process.")
    except zipfile.BadZipFile as error:
        raise DocumentProcessingError("The uploaded DOCX file is not a valid Word document.") from error


def validate_resume_file(file_name: str, content_type: str, content: bytes) -> None:
    extension = _extension(file_name)
    if not content or len(content) > MAX_DOCUMENT_SIZE:
        raise DocumentProcessingError("Resume must be between 1 byte and 10 MB.")
    if ALLOWED_DOCUMENT_TYPES.get(extension) != content_type:
        raise DocumentProcessingError("Upload a PDF or DOCX resume with a matching content type.")

    if extension == ".pdf":
        if b"%PDF-" not in content[:1024]:
            raise DocumentProcessingError("The uploaded PDF file has an invalid signature.")
        try:
            with fitz.open(stream=content, filetype="pdf") as document:
                if document.needs_pass:
                    raise DocumentProcessingError("Password-protected PDF files are not supported.")
                if not 1 <= document.page_count <= MAX_PDF_PAGES:
                    raise DocumentProcessingError("PDF resumes must contain between 1 and 100 pages.")
        except DocumentProcessingError:
            raise
        except (fitz.FileDataError, RuntimeError, ValueError) as error:
            raise DocumentProcessingError("The uploaded PDF file cannot be opened.") from error
    else:
        _check_docx_package(content)


def _append_bounded(parts: list[str], value: str, current_length: int) -> tuple[int, bool]:
    remaining = MAX_EXTRACTED_CHARACTERS - current_length
    if remaining <= 0:
        return current_length, bool(value.strip())
    normalized = value.replace("\x00", "").strip()
    if not normalized:
        return current_length, False
    clipped = normalized[:remaining]
    parts.append(clipped)
    return current_length + len(clipped), len(clipped) < len(normalized)


def extract_resume_text(
    *,
    file_name: str,
    content_type: str,
    content: bytes,
) -> ExtractedDocument:
    validate_resume_file(file_name, content_type, content)
    extension = _extension(file_name)
    parts: list[str] = []
    current_length = 0
    truncated = False
    page_count = 0

    if extension == ".pdf":
        try:
            with fitz.open(stream=content, filetype="pdf") as document:
                page_count = document.page_count
                for page in document:
                    current_length, clipped = _append_bounded(
                        parts,
                        page.get_text("text", sort=True),
                        current_length,
                    )
                    truncated = truncated or clipped
                    if current_length >= MAX_EXTRACTED_CHARACTERS:
                        truncated = truncated or page.number < page_count - 1
                        break
        except (fitz.FileDataError, RuntimeError, ValueError) as error:
            raise DocumentProcessingError("The uploaded PDF file cannot be read.") from error
    else:
        try:
            document = Document(BytesIO(content))
            blocks = [paragraph.text for paragraph in document.paragraphs]
            blocks.extend(
                " | ".join(cell.text for cell in row.cells)
                for table in document.tables
                for row in table.rows
            )
            blocks.extend(
                paragraph.text
                for section in document.sections
                for paragraph in (*section.header.paragraphs, *section.footer.paragraphs)
            )
        except (PackageNotFoundError, KeyError, OSError, ValueError, zipfile.BadZipFile) as error:
            raise DocumentProcessingError("The uploaded DOCX file cannot be read.") from error

        page_count = 1
        for block in blocks:
            current_length, clipped = _append_bounded(parts, block, current_length)
            truncated = truncated or clipped
            if current_length >= MAX_EXTRACTED_CHARACTERS:
                truncated = True
                break

    text = "\n".join(parts).strip()
    if not text:
        raise DocumentProcessingError(
            "No readable text was found. Scanned-image resumes are not supported."
        )
    return ExtractedDocument(
        text=text,
        page_count=max(1, page_count),
        word_count=len(_WORD_PATTERN.findall(text)),
        truncated=truncated,
    )


def _looks_like_name(value: str) -> bool:
    candidate = re.split(r"\s+[|•—-]\s+", value.strip(), maxsplit=1)[0].strip()
    normalized = " ".join(candidate.casefold().split())
    parts = candidate.split()
    return (
        normalized not in _NAME_EXCLUSIONS
        and 2 <= len(parts) <= 4
        and len(candidate) <= 100
        and all(re.fullmatch(r"[A-Za-z][A-Za-z'.-]*", part) for part in parts)
    )


def extract_personal_details(text: str) -> ResumePersonalDetails:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    first_line = lines[0] if lines else ""
    name = None
    if (
        first_line
        and not _EMAIL_PATTERN.search(first_line)
        and not _PHONE_PATTERN.search(first_line)
        and not _CONTACT_LINE_PATTERN.match(first_line)
        and _looks_like_name(first_line)
    ):
        name = re.split(r"\s+[|•—-]\s+", first_line, maxsplit=1)[0].strip()

    email_match = _EMAIL_PATTERN.search(text)
    phone_match = _PHONE_PATTERN.search(text)
    location_match = next(
        (match for line in lines if (match := _LOCATION_LINE_PATTERN.match(line))),
        None,
    )
    links = list(dict.fromkeys(match.group(0).rstrip(".,);]") for match in _URL_PATTERN.finditer(text)))
    return ResumePersonalDetails(
        full_name=name,
        email=email_match.group(0) if email_match else None,
        phone=phone_match.group(0).strip() if phone_match else None,
        location=location_match.group(1).strip() if location_match else None,
        links=links[:10],
    )


def redact_personal_information(
    text: str,
    personal_details: ResumePersonalDetails,
) -> str:
    redacted_lines = []
    for index, line in enumerate(text.splitlines()):
        if _CONTACT_LINE_PATTERN.match(line):
            continue
        if index == 0 and personal_details.full_name:
            redacted_lines.append("[NAME REDACTED]")
            continue
        redacted_lines.append(line)
    sanitized = "\n".join(redacted_lines)
    sanitized = _EMAIL_PATTERN.sub("[EMAIL REDACTED]", sanitized)
    sanitized = _PHONE_PATTERN.sub("[PHONE REDACTED]", sanitized)
    sanitized = _URL_PATTERN.sub("[LINK REDACTED]", sanitized)
    return sanitized[:MAX_EXTRACTED_CHARACTERS]
