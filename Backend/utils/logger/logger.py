import logging
import os
import sys
from logging.handlers import RotatingFileHandler


class AppLogger:
    LOG_FORMAT = (
        "%(asctime)s | %(levelname)-8s | %(pathname)s:%(lineno)d | "
        "%(funcName)s() | %(message)s"
    )
    DATE_FORMAT = "%Y-%m-%d %H:%M:%S"

    def __init__(
        self,
        name: str = "ticketing_system",
        log_dir: str = "logs",
        log_file: str = "app.log",
        level: int = logging.INFO,
    ) -> None:
        self.logger = logging.getLogger(name)
        self.logger.setLevel(level)
        self.logger.propagate = False

        if not self.logger.handlers:
            formatter = logging.Formatter(
                fmt=self.LOG_FORMAT,
                datefmt=self.DATE_FORMAT,
            )

            # 1. Console Handler
            console_handler = logging.StreamHandler(sys.stdout)
            console_handler.setLevel(level)
            console_handler.setFormatter(formatter)
            self.logger.addHandler(console_handler)

            # 2. Rotating File Handler (5 MB per file, keeps 3 backups)
            os.makedirs(log_dir, exist_ok=True)
            file_path = os.path.join(log_dir, log_file)
            file_handler = RotatingFileHandler(
                filename=file_path,
                maxBytes=5 * 1024 * 1024,
                backupCount=3,
                encoding="utf-8",
            )
            file_handler.setLevel(level)
            file_handler.setFormatter(formatter)
            self.logger.addHandler(file_handler)

    def get_logger(self) -> logging.Logger:
        return self.logger


app_logger = AppLogger().get_logger()
