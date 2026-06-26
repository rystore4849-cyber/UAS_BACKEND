import os

from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask import render_template

from config import Config
from models import db


def create_app() -> Flask:
    app = Flask(__name__)
    app.config.from_object(Config)

    # ── Ekstensi ──────────────────────────────────────────────
    db.init_app(app)
    JWTManager(app)
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    # ── Folder upload ─────────────────────────────────────────
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    # ── Buat tabel sebelum request pertama ────────────────────
    with app.app_context():
        # Import model agar SQLAlchemy mengenali semua tabel
        from models.user import User          # noqa: F401
        from models.file_item import FileItem # noqa: F401
        db.create_all()

    # ── Register Blueprint ────────────────────────────────────
    from routes.auth_routes import auth_bp
    from routes.file_routes import file_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(file_bp, url_prefix="/api/files")

    @app.route('/')
    def index():
        return render_template('index.html')

    # ── Global Error Handlers ─────────────────────────────────
    @app.errorhandler(404)
    def not_found(error):
        return jsonify({
            "error":   "Endpoint atau resource tidak ditemukan.",
            "status":  404,
        }), 404

    @app.errorhandler(413)
    def request_entity_too_large(error):
        max_mb = app.config["MAX_CONTENT_LENGTH"] // (1024 * 1024)
        return jsonify({
            "error":   f"Ukuran file melebihi batas maksimum ({max_mb} MB).",
            "status":  413,
        }), 413

    @app.errorhandler(500)
    def internal_server_error(error):
        return jsonify({
            "error":   "Terjadi kesalahan internal pada server.",
            "status":  500,
        }), 500

    return app


# ── Entry point ───────────────────────────────────────────────
app = create_app()

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)