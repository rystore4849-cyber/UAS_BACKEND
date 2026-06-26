import os
import uuid as uuid_lib

from flask import (Blueprint, current_app, jsonify, request,
                   send_from_directory)
from flask_jwt_extended import (current_user, get_jwt_identity,
                                jwt_required)
from werkzeug.utils import secure_filename

from models import db
from models.file_item import FileItem
from models.user import User

file_bp = Blueprint("file", __name__)


# ── Helper ────────────────────────────────────────────────────────────────────
def _allowed_extension(filename: str) -> bool:
    allowed = current_app.config["ALLOWED_EXTENSIONS"]
    return "." in filename and filename.rsplit(".", 1)[1].lower() in allowed

# ── POST /api/files/upload ────────────────────────────────────────────────────
@file_bp.route("/upload", methods=["POST"])
@jwt_required()
def upload_file():
    user_id = int(get_jwt_identity())

    # ── Ambil field form-data ─────────────────────────────────
    title       = (request.form.get("title")       or "").strip()
    description = (request.form.get("description") or "").strip()
    is_public   = request.form.get("is_public", "true").strip().lower() in ("true", "1", "yes")

    if not title:
        return jsonify({"error": "Field 'title' wajib diisi."}), 400

    # ── Validasi file ─────────────────────────────────────────
    if "file" not in request.files:
        return jsonify({"error": "Tidak ada file yang dikirim (key: 'file')."}), 400

    uploaded_file = request.files["file"]

    if uploaded_file.filename == "":
        return jsonify({"error": "Nama file tidak boleh kosong."}), 400

    if not _allowed_extension(uploaded_file.filename):
        allowed = ", ".join(current_app.config["ALLOWED_EXTENSIONS"])
        return jsonify({"error": f"Ekstensi file tidak diizinkan. Diizinkan: {allowed}."}), 415

    # ── Buat nama file unik & simpan ke disk ──────────────────
    file_uuid       = str(uuid_lib.uuid4())
    safe_name       = secure_filename(uploaded_file.filename)
    filename_saved  = f"{file_uuid}_{safe_name}"
    upload_folder   = current_app.config["UPLOAD_FOLDER"]
    save_path       = os.path.join(upload_folder, filename_saved)

    uploaded_file.save(save_path)

    # ── Simpan metadata ke database ───────────────────────────
    file_item = FileItem(
        uuid              = file_uuid,
        user_id           = user_id,
        title             = title,
        description       = description or None,
        filename_original = uploaded_file.filename,
        filename_saved    = filename_saved,
        is_public         = is_public,
    )
    db.session.add(file_item)
    db.session.commit()

    return jsonify({
        "message": "File berhasil diupload.",
        "file":    file_item.to_dict(),
    }), 201


# ── GET /api/files/public ─────────────────────────────────────────────────────
@file_bp.route("/public", methods=["GET"])
def list_public_files():
    page     = request.args.get("page",     1,   type=int)
    per_page = request.args.get("per_page", 20,  type=int)
    per_page = min(per_page, 100)   # batasi maksimum 100 item per halaman

    pagination = (
        FileItem.query
        .filter_by(is_public=True)
        .order_by(FileItem.created_at.desc())
        .paginate(page=page, per_page=per_page, error_out=False)
    )

    return jsonify({
        "total":   pagination.total,
        "page":    pagination.page,
        "pages":   pagination.pages,
        "files":   [f.to_dict() for f in pagination.items],
    }), 200


# ── GET /api/files/me ─────────────────────────────────────────────────────────
@file_bp.route("/me", methods=["GET"])
@jwt_required()
def list_my_files():
    user_id  = int(get_jwt_identity())
    page     = request.args.get("page",     1,  type=int)
    per_page = request.args.get("per_page", 20, type=int)
    per_page = min(per_page, 100)

    pagination = (
        FileItem.query
        .filter_by(user_id=user_id)
        .order_by(FileItem.created_at.desc())
        .paginate(page=page, per_page=per_page, error_out=False)
    )

    return jsonify({
        "total":   pagination.total,
        "page":    pagination.page,
        "pages":   pagination.pages,
        "files":   [f.to_dict() for f in pagination.items],
    }), 200


# ── GET /api/download/<file_uuid> ─────────────────────────────────────────────
@file_bp.route("/download/<string:file_uuid>", methods=["GET"])
@jwt_required(optional=True)
def download_file(file_uuid: str):
    file_item = FileItem.query.filter_by(uuid=file_uuid).first()

    if not file_item:
        return jsonify({"error": "File tidak ditemukan."}), 404

    # ── Otorisasi untuk file privat ───────────────────────────
    if not file_item.is_public:
        current_user_id = get_jwt_identity()

        if current_user_id is None:
            return jsonify({"error": "Token JWT diperlukan untuk mengakses file privat."}), 401

        if int(current_user_id) != file_item.user_id:
            return jsonify({"error": "Anda tidak memiliki izin untuk mengakses file ini."}), 403

    upload_folder = current_app.config["UPLOAD_FOLDER"]

    return send_from_directory(
        directory=upload_folder,
        path=file_item.filename_saved,
        as_attachment=True,
        download_name=file_item.filename_original,
    )