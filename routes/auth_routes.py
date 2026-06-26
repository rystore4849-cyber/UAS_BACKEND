from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token
from models import db
from models.user import User

auth_bp = Blueprint("auth", __name__)


# ── POST /api/auth/register ───────────────────────────────────────────────────
@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True)

    if not data:
        return jsonify({"error": "Request body harus berupa JSON."}), 400

    username = (data.get("username") or "").strip()
    email    = (data.get("email")    or "").strip().lower()
    password = (data.get("password") or "").strip()

    # ── Validasi field wajib ──────────────────────────────────
    missing = [f for f, v in {"username": username, "email": email, "password": password}.items() if not v]
    if missing:
        return jsonify({"error": f"Field berikut wajib diisi: {', '.join(missing)}."}), 400

    if len(password) < 6:
        return jsonify({"error": "Password minimal 6 karakter."}), 400

    # ── Cek duplikat ──────────────────────────────────────────
    if User.query.filter_by(username=username).first():
        return jsonify({"error": "Username sudah digunakan."}), 409

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email sudah terdaftar."}), 409

    # ── Simpan user baru ──────────────────────────────────────
    user = User(username=username, email=email)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    return jsonify({
        "message": "Registrasi berhasil.",
        "user":    user.to_dict(),
    }), 201


# ── POST /api/auth/login ──────────────────────────────────────────────────────
@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True)

    if not data:
        return jsonify({"error": "Request body harus berupa JSON."}), 400

    identifier = (data.get("username") or data.get("email") or "").strip()
    password   = (data.get("password") or "").strip()

    if not identifier or not password:
        return jsonify({"error": "Username/email dan password wajib diisi."}), 400

    # ── Cari user berdasarkan username atau email ─────────────
    user = (
        User.query.filter_by(username=identifier).first()
        or User.query.filter_by(email=identifier.lower()).first()
    )

    if not user or not user.check_password(password):
        return jsonify({"error": "Kredensial tidak valid."}), 401

    access_token = create_access_token(identity=str(user.id))

    return jsonify({
        "message":      "Login berhasil.",
        "access_token": access_token,
        "user":         user.to_dict(),
    }), 200