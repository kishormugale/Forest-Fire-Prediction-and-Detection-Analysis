"""File upload validators used by detection and analysis routes."""

_ALLOWED_IMAGE_TYPES    = {"image/jpeg", "image/png"}
_ALLOWED_DOCUMENT_TYPES = {"application/pdf", "text/plain"}
_MAX_FILE_SIZE          = 10 * 1024 * 1024  # 10 MB


def validate_image_file(content_type: str, size: int) -> None:
    """Raise ValueError if the uploaded image is not jpeg/png or exceeds 10 MB."""
    if content_type not in _ALLOWED_IMAGE_TYPES:
        raise ValueError(
            f"Invalid image type '{content_type}'. "
            f"Allowed: {sorted(_ALLOWED_IMAGE_TYPES)}"
        )
    if size > _MAX_FILE_SIZE:
        raise ValueError(f"Image size {size} bytes exceeds the 10 MB limit.")


def validate_document_file(content_type: str, size: int) -> None:
    """Raise ValueError if the uploaded document is not pdf/plain or exceeds 10 MB."""
    if content_type not in _ALLOWED_DOCUMENT_TYPES:
        raise ValueError(
            f"Invalid document type '{content_type}'. "
            f"Allowed: {sorted(_ALLOWED_DOCUMENT_TYPES)}"
        )
    if size > _MAX_FILE_SIZE:
        raise ValueError(f"Document size {size} bytes exceeds the 10 MB limit.")
