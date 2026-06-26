import uuid
from datetime import datetime
from models import db


class FileItem(db.Model):
    __tablename__ = "files"

    id                = db.Column(db.Integer,     primary_key=True)
    uuid              = db.Column(db.String(36),  unique=True, nullable=False,
                                  default=lambda: str(uuid.uuid4()))
    user_id           = db.Column(db.Integer,     db.ForeignKey("users.id"), nullable=False)
    title             = db.Column(db.String(200), nullable=False)
    description       = db.Column(db.Text,        nullable=True)
    filename_original = db.Column(db.String(255), nullable=False)
    filename_saved    = db.Column(db.String(300), nullable=False)
    is_public         = db.Column(db.Boolean,     default=True,  nullable=False)
    created_at        = db.Column(db.DateTime,    default=datetime.utcnow, nullable=False)

    def to_dict(self) -> dict:
        return {
            "id":                self.id,
            "uuid":              self.uuid,
            "user_id":           self.user_id,
            "title":             self.title,
            "description":       self.description,
            "filename_original": self.filename_original,
            "is_public":         self.is_public,
            "created_at":        self.created_at.isoformat(),
        }

    def __repr__(self) -> str:
        return f"<FileItem {self.uuid} – {self.title}>"