import logging
import sys

def setup_logger():
    logger = logging.getLogger("office_betting_app")
    logger.setLevel(logging.INFO)

    # Console Handler with a nice format
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(logging.INFO)
    formatter = logging.Formatter(
        "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
    )
    console_handler.setFormatter(formatter)

    if not logger.handlers:
        logger.addHandler(console_handler)

    return logger

log = setup_logger()
