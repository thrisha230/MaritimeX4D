from io import BytesIO

import pytest
from PIL import Image

from backend.app.core.exceptions import DomainError
from backend.app.passenger_safety.services.preprocessing import decode_image


def image_bytes() -> bytes:
    stream = BytesIO()
    Image.new("RGB", (8, 6), color=(10, 20, 30)).save(stream, format="PNG")
    return stream.getvalue()


def test_image_decoding_matches_rgb_contract():
    array, width, height = decode_image(image_bytes())
    assert array.shape == (6, 8, 3)
    assert (width, height) == (8, 6)


@pytest.mark.parametrize("content", [b"", b"not-an-image"])
def test_invalid_image_is_rejected(content):
    with pytest.raises(DomainError):
        decode_image(content)
