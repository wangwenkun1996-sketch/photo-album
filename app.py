"""
手机相册管理 APP - Flask 后端
功能：新建文件夹、拍照存储、按文件夹导出
"""

import os
import uuid
import zipfile
import io
import shutil
from datetime import datetime

from flask import (
    Flask,
    request,
    jsonify,
    send_file,
    render_template,
    url_for,
    send_from_directory,
)

app = Flask(__name__)

# 图片存储根目录
PHOTOS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "photos")
os.makedirs(PHOTOS_DIR, exist_ok=True)

# 允许的图片扩展名
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}

# ── 页面路由 ─────────────────────────────────────────────

@app.route("/")
def index():
    """渲染主页面"""
    return render_template("index.html")


@app.route("/folder/<folder_name>")
def folder_page(folder_name):
    """渲染某个相册的页面"""
    return render_template("index.html", folder=folder_name)


# ── API：文件夹管理 ────────────────────────────────────────

@app.route("/api/folders", methods=["GET"])
def list_folders():
    """获取所有文件夹列表（按修改时间倒序）"""
    folders = []
    for name in os.listdir(PHOTOS_DIR):
        folder_path = os.path.join(PHOTOS_DIR, name)
        if os.path.isdir(folder_path) and not name.startswith("."):
            photos = _get_photos(folder_path)
            mtime = os.path.getmtime(folder_path)
            folders.append(
                {
                    "name": name,
                    "photo_count": len(photos),
                    "cover": photos[0] if photos else None,
                    "created_at": datetime.fromtimestamp(mtime).isoformat(),
                }
            )
    folders.sort(key=lambda f: f["created_at"], reverse=True)
    return jsonify({"folders": folders})


@app.route("/api/folders", methods=["POST"])
def create_folder():
    """新建文件夹"""
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()

    if not name:
        return jsonify({"error": "文件夹名称不能为空"}), 400

    # 过滤非法字符
    safe_name = _sanitize_filename(name)
    if not safe_name:
        return jsonify({"error": "文件夹名称包含非法字符"}), 400

    folder_path = os.path.join(PHOTOS_DIR, safe_name)
    if os.path.exists(folder_path):
        return jsonify({"error": f"文件夹「{safe_name}」已存在"}), 409

    os.makedirs(folder_path)
    return jsonify({"message": "创建成功", "folder": safe_name}), 201


@app.route("/api/folders/<folder_name>", methods=["DELETE"])
def delete_folder(folder_name):
    """删除文件夹及其所有图片"""
    folder_path = os.path.join(PHOTOS_DIR, _sanitize_filename(folder_name))
    if not os.path.isdir(folder_path):
        return jsonify({"error": "文件夹不存在"}), 404

    shutil.rmtree(folder_path)
    return jsonify({"message": "删除成功"})


@app.route("/api/folders/<folder_name>/rename", methods=["PUT"])
def rename_folder(folder_name):
    """重命名文件夹"""
    data = request.get_json(silent=True) or {}
    new_name = (data.get("name") or "").strip()

    if not new_name:
        return jsonify({"error": "新名称不能为空"}), 400

    safe_new = _sanitize_filename(new_name)
    if not safe_new:
        return jsonify({"error": "名称包含非法字符"}), 400

    old_path = os.path.join(PHOTOS_DIR, _sanitize_filename(folder_name))
    new_path = os.path.join(PHOTOS_DIR, safe_new)

    if not os.path.isdir(old_path):
        return jsonify({"error": "文件夹不存在"}), 404
    if os.path.exists(new_path):
        return jsonify({"error": f"文件夹「{safe_new}」已存在"}), 409

    os.rename(old_path, new_path)
    return jsonify({"message": "重命名成功", "folder": safe_new})


# ── API：图片管理 ──────────────────────────────────────────

@app.route("/api/folders/<folder_name>/photos", methods=["GET"])
def list_photos(folder_name):
    """获取文件夹内所有图片"""
    folder_path = os.path.join(PHOTOS_DIR, _sanitize_filename(folder_name))
    if not os.path.isdir(folder_path):
        return jsonify({"error": "文件夹不存在"}), 404

    photos = _get_photos(folder_path)
    return jsonify({"photos": photos, "folder": folder_name})


@app.route("/api/folders/<folder_name>/upload", methods=["POST"])
def upload_photo(folder_name):
    """上传/拍照保存图片到指定文件夹"""
    folder_path = os.path.join(PHOTOS_DIR, _sanitize_filename(folder_name))
    if not os.path.isdir(folder_path):
        return jsonify({"error": "文件夹不存在"}), 404

    if "photo" not in request.files:
        return jsonify({"error": "未选择图片"}), 400

    file = request.files["photo"]
    if not file.filename:
        return jsonify({"error": "文件名为空"}), 400

    # 生成唯一文件名
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        ext = ".jpg"  # 默认后缀
    filename = f"{uuid.uuid4().hex}{ext}"

    filepath = os.path.join(folder_path, filename)
    file.save(filepath)

    return (
        jsonify(
            {
                "message": "上传成功",
                "photo": {
                    "name": filename,
                    "url": url_for("serve_photo", folder=folder_name, filename=filename),
                    "size": os.path.getsize(filepath),
                    "created_at": datetime.fromtimestamp(
                        os.path.getmtime(filepath)
                    ).isoformat(),
                },
            }
        ),
        201,
    )


@app.route("/api/photos/<folder_name>/<filename>", methods=["DELETE"])
def delete_photo(folder_name, filename):
    """删除单张图片"""
    folder_path = os.path.join(PHOTOS_DIR, _sanitize_filename(folder_name))
    filepath = os.path.join(folder_path, _sanitize_filename(filename))

    if not os.path.isfile(filepath):
        return jsonify({"error": "图片不存在"}), 404

    os.remove(filepath)
    return jsonify({"message": "删除成功"})


# ── API：导出 ──────────────────────────────────────────────

@app.route("/api/folders/<folder_name>/export", methods=["GET"])
def export_folder(folder_name):
    """将文件夹打包为 ZIP 并下载"""
    folder_path = os.path.join(PHOTOS_DIR, _sanitize_filename(folder_name))
    if not os.path.isdir(folder_path):
        return jsonify({"error": "文件夹不存在"}), 404

    photos = _get_photos(folder_path)
    if not photos:
        return jsonify({"error": "文件夹为空，无可导出图片"}), 400

    # 在内存中创建 ZIP
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for photo in photos:
            # photo 是 /photos/folder/filename 相对路径
            filepath = os.path.join(PHOTOS_DIR, photo)
            arcname = os.path.join(folder_name, os.path.basename(photo))
            zf.write(filepath, arcname)
    buf.seek(0)

    return send_file(
        buf,
        mimetype="application/zip",
        as_attachment=True,
        download_name=f"{folder_name}.zip",
    )


# ── 静态文件服务 ────────────────────────────────────────────

@app.route("/photos/<folder>/<filename>")
def serve_photo(folder, filename):
    """提供图片文件访问"""
    return send_from_directory(
        os.path.join(PHOTOS_DIR, _sanitize_filename(folder)),
        _sanitize_filename(filename),
    )


@app.route("/static/manifest.json")
def serve_manifest():
    """提供 PWA manifest（确保正确 MIME 类型）"""
    return send_from_directory(
        os.path.join(app.root_path, "static"),
        "manifest.json",
        mimetype="application/manifest+json",
    )


@app.route("/static/sw.js")
def serve_sw():
    """提供 Service Worker（确保正确 MIME 类型）"""
    return send_from_directory(
        os.path.join(app.root_path, "static"),
        "sw.js",
        mimetype="application/javascript",
    )


# ── 辅助函数 ──────────────────────────────────────────────

def _sanitize_filename(name):
    """过滤文件名中的非法字符"""
    # 移除路径分隔符等危险字符
    invalid_chars = '<>:"/\\|?*\x00-\x1f'
    safe = "".join(c for c in name if c not in invalid_chars).strip()
    # 防止空名、纯点、纯空格
    if not safe or safe in (".", ".."):
        return ""
    return safe


def _get_photos(folder_path):
    """获取文件夹内的图片列表（按修改时间倒序）"""
    photos = []
    for fname in os.listdir(folder_path):
        ext = os.path.splitext(fname)[1].lower()
        if ext in ALLOWED_EXTENSIONS:
            fpath = os.path.join(folder_path, fname)
            # 返回相对路径（用于前端展示）
            rel_path = os.path.relpath(fpath, PHOTOS_DIR).replace("\\", "/")
            photos.append(rel_path)
    # 按修改时间倒序（最新在前）
    photos.sort(
        key=lambda p: os.path.getmtime(os.path.join(PHOTOS_DIR, p)), reverse=True
    )
    return photos


# ── 启动 ──────────────────────────────────────────────────

if __name__ == "__main__":
    # Railway 会通过 PORT 环境变量指定端口
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    print("=" * 50)
    print("  手机相册管理 APP 已启动")
    print(f"  图片存储路径: {PHOTOS_DIR}")
    print(f"  端口: {port}")
    print("=" * 50)
    app.run(host="0.0.0.0", port=port, debug=debug)
