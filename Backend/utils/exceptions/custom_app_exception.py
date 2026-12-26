from typing import Any


class CustomAppException(Exception):
    def __init__(
        self,
        status_code: int,
        error_code: str,
        message: str,
        data: Any = None,
    ) -> None:
        self.status_code = status_code
        self.error_code = error_code
        self.message = message
        self.data = data
        super().__init__(self.message)
