from io import BytesIO

import numpy as np
from PIL import Image, UnidentifiedImageError

from backend.app.core.exceptions import DomainError


def decode_image(content: bytes) -> tuple[np.ndarray, int, int]:
    if not content:
        raise DomainError("Image is empty")
    try:
        with Image.open(BytesIO(content)) as image:
            rgb = image.convert("RGB")
            array = np.asarray(rgb)
            return array, rgb.width, rgb.height
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise DomainError("Invalid or unsupported image") from exc

