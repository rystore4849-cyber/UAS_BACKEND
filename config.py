import os
from datetime import timedelta

class Config:
    # ── Database ──────────────────────────────────────────────
    BASE_DIR = os.path.abspath(os.path.dirname(__file__))
    SQLALCHEMY_DATABASE_URI = f"sqlite:///{os.path.join(BASE_DIR, 'quickdrop.db')}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # ── JWT ───────────────────────────────────────────────────
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "quickdrop-super-secret-jwt-key-2024")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=12)

    # ── Upload ────────────────────────────────────────────────
    MAX_CONTENT_LENGTH = 15 * 1024 * 1024          # 15 MB
    UPLOAD_FOLDER = os.path.join(BASE_DIR, "static", "uploads")
    ALLOWED_EXTENSIONS = {"pdf", "docx", "xlsx", "pptx", "zip", "rar", "png", "jpg"}