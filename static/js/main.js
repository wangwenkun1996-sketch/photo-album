/* ─── 手机相册管理 APP - 前端逻辑 ─── */

// ─── 状态管理 ───
const state = {
    currentFolder: null,       // 当前查看的文件夹名
    folders: [],               // 所有文件夹列表
    photos: [],                // 当前文件夹图片列表
    cameraStream: null,        // 摄像头流
    usingFrontCamera: false,   // 是否使用前置摄像头
};

// ─── 工具函数 ───
function $(id) { return document.getElementById(id); }

function showToast(message, duration = 2000) {
    const toast = $("toast");
    toast.textContent = message;
    toast.style.display = "block";
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => {
        toast.style.display = "none";
    }, duration);
}

function formatDate(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

// ─── 页面导航 ───
function showView(viewId) {
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    $(viewId).classList.add("active");
}

function navigateHome() {
    state.currentFolder = null;
    $("btnBack").style.display = "none";
    $("pageTitle").textContent = "我的相册";
    $("headerActions").innerHTML = `
        <button class="btn-icon" onclick="showCreateFolderModal()" title="新建文件夹">
            <svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M20 6h-8l-2-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/></svg>
        </button>
    `;
    $("btnTakePhoto").style.display = "none";
    $("btnUpload").style.display = "none";
    $("btnExport").style.display = "none";
    showView("folderView");
    loadFolders();
}

function navigateToFolder(folderName) {
    state.currentFolder = folderName;
    $("btnBack").style.display = "flex";
    $("pageTitle").textContent = folderName;
    $("headerActions").innerHTML = `
        <button class="btn-icon" onclick="showDeleteFolderConfirm('${escapeHtml(folderName)}')" title="删除相册">
            <svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
        </button>
    `;
    $("btnTakePhoto").style.display = "flex";
    $("btnUpload").style.display = "flex";
    $("btnExport").style.display = "flex";
    $("photoFolderName").textContent = folderName;
    showView("photoView");
    loadPhotos(folderName);
}

// ─── 加载文件夹列表 ───
async function loadFolders() {
    const grid = $("folderGrid");
    const emptyState = $("emptyFolderState");
    const countEl = $("folderCount");

    try {
        const res = await fetch("/api/folders");
        const data = await res.json();
        state.folders = data.folders;
        countEl.textContent = `${data.folders.length} 个相册`;

        if (data.folders.length === 0) {
            grid.innerHTML = "";
            emptyState.style.display = "block";
            return;
        }

        emptyState.style.display = "none";

        grid.innerHTML = data.folders.map(folder => `
            <div class="folder-card" onclick="navigateToFolder('${escapeHtml(folder.name)}')">
                <div class="folder-cover">
                    ${folder.cover
                        ? `<img src="/${folder.cover}" alt="${escapeHtml(folder.name)}" loading="lazy">`
                        : `<span class="cover-placeholder">📁</span>`
                    }
                </div>
                <div class="folder-info">
                    <div class="folder-name">${escapeHtml(folder.name)}</div>
                    <div class="folder-meta">${folder.photo_count} 张照片</div>
                </div>
                <button class="folder-delete-btn" onclick="event.stopPropagation(); showDeleteFolderConfirm('${escapeHtml(folder.name)}')">✕</button>
            </div>
        `).join("");
    } catch (err) {
        console.error("加载相册失败:", err);
        showToast("加载失败，请检查服务器");
    }
}

// ─── 加载图片列表 ───
async function loadPhotos(folderName) {
    const grid = $("photoGrid");
    const emptyState = $("emptyPhotoState");
    const countEl = $("photoCount");

    try {
        const res = await fetch(`/api/folders/${encodeURIComponent(folderName)}/photos`);
        if (!res.ok) {
            showToast("相册不存在");
            navigateHome();
            return;
        }
        const data = await res.json();
        state.photos = data.photos;
        countEl.textContent = `${data.photos.length} 张照片`;

        if (data.photos.length === 0) {
            grid.innerHTML = "";
            emptyState.style.display = "block";
            return;
        }

        emptyState.style.display = "none";

        grid.innerHTML = data.photos.map((photo, idx) => `
            <div class="photo-item" onclick="previewPhoto('${escapeHtml(photo)}')">
                <img src="/${photo}" alt="照片 ${idx + 1}" loading="lazy">
                <button class="photo-delete-btn" onclick="event.stopPropagation(); showDeletePhotoConfirm('${escapeHtml(photo)}')">✕</button>
            </div>
        `).join("");
    } catch (err) {
        console.error("加载照片失败:", err);
        showToast("加载失败");
    }
}

// ─── 新建文件夹 ───
function showCreateFolderModal() {
    $("folderNameInput").value = "";
    $("createFolderModal").style.display = "flex";
    setTimeout(() => $("folderNameInput").focus(), 100);
}

function closeCreateFolderModal() {
    $("createFolderModal").style.display = "none";
}

async function createFolder() {
    const name = $("folderNameInput").value.trim();
    if (!name) {
        showToast("请输入相册名称");
        return;
    }

    try {
        const res = await fetch("/api/folders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name }),
        });
        const data = await res.json();

        if (!res.ok) {
            showToast(data.error || "创建失败");
            return;
        }

        closeCreateFolderModal();
        showToast(`相册「${data.folder}」创建成功`);
        loadFolders();
    } catch (err) {
        console.error("创建失败:", err);
        showToast("网络错误");
    }
}

// ─── 删除文件夹 ───
function showDeleteFolderConfirm(folderName) {
    $("confirmTitle").textContent = "删除相册";
    $("confirmMessage").textContent = `确定要删除相册「${folderName}」吗？其内的所有照片将被永久删除。`;
    $("confirmBtn").onclick = async () => {
        try {
            const res = await fetch(`/api/folders/${encodeURIComponent(folderName)}`, { method: "DELETE" });
            if (res.ok) {
                showToast("相册已删除");
                closeConfirmModal();
                if (state.currentFolder === folderName) {
                    navigateHome();
                } else {
                    loadFolders();
                }
            } else {
                const data = await res.json();
                showToast(data.error || "删除失败");
            }
        } catch (err) {
            showToast("网络错误");
        }
    };
    $("confirmModal").style.display = "flex";
}

function closeConfirmModal() {
    $("confirmModal").style.display = "none";
}

// ─── 删除图片 ───
function showDeletePhotoConfirm(photoPath) {
    const parts = photoPath.split("/");
    const filename = parts[parts.length - 1];
    $("confirmTitle").textContent = "删除照片";
    $("confirmMessage").textContent = "确定要删除这张照片吗？";
    $("confirmBtn").onclick = async () => {
        try {
            const res = await fetch(`/api/photos/${encodeURIComponent(state.currentFolder)}/${encodeURIComponent(filename)}`, {
                method: "DELETE",
            });
            if (res.ok) {
                showToast("照片已删除");
                closeConfirmModal();
                loadPhotos(state.currentFolder);
            } else {
                const data = await res.json();
                showToast(data.error || "删除失败");
            }
        } catch (err) {
            showToast("网络错误");
        }
    };
    $("confirmModal").style.display = "flex";
}

// ─── 导出文件夹 ───
async function exportFolder() {
    if (!state.currentFolder) return;

    try {
        showToast("正在打包导出...");
        const res = await fetch(`/api/folders/${encodeURIComponent(state.currentFolder)}/export`);
        if (!res.ok) {
            const data = await res.json();
            showToast(data.error || "导出失败");
            return;
        }

        // 创建下载链接
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${state.currentFolder}.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast("导出成功");
    } catch (err) {
        console.error("导出失败:", err);
        showToast("导出失败");
    }
}

// ─── 预览图片 ───
function previewPhoto(photoPath) {
    // 简单实现：在新标签打开或使用简单的 lightbox
    window.open(`/${photoPath}`, "_blank");
}

// ─── 拍照功能 ───
async function openCamera() {
    if (!state.currentFolder) return;

    const overlay = $("cameraOverlay");
    const video = $("cameraPreview");
    overlay.style.display = "flex";

    try {
        const constraints = {
            video: {
                facingMode: state.usingFrontCamera ? "user" : "environment",
                width: { ideal: 1920 },
                height: { ideal: 1080 },
            },
            audio: false,
        };

        state.cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
        video.srcObject = state.cameraStream;
        await video.play();
    } catch (err) {
        console.error("摄像头启动失败:", err);
        showToast("无法访问摄像头，请检查权限");
        overlay.style.display = "none";
    }
}

function closeCamera() {
    if (state.cameraStream) {
        state.cameraStream.getTracks().forEach(track => track.stop());
        state.cameraStream = null;
    }
    $("cameraPreview").srcObject = null;
    $("cameraOverlay").style.display = "none";
}

async function switchCamera() {
    state.usingFrontCamera = !state.usingFrontCamera;
    // 重新启动摄像头
    if (state.cameraStream) {
        state.cameraStream.getTracks().forEach(track => track.stop());
        state.cameraStream = null;
    }
    await openCamera();
}

async function capturePhoto() {
    if (!state.cameraStream || !state.currentFolder) return;

    const video = $("cameraPreview");
    const canvas = $("cameraCanvas");

    // 设置 canvas 尺寸匹配视频
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");
    // 后置摄像头不翻转，前置摄像头水平翻转（自拍镜像）
    if (state.usingFrontCamera) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // 转换为 Blob
    canvas.toBlob(async (blob) => {
        if (!blob) {
            showToast("拍照失败");
            return;
        }

        await uploadBlob(blob);
    }, "image/jpeg", 0.92);
}

// ─── 从相册选择上传 ───
function openFilePicker() {
    if (!state.currentFolder) return;
    $("fileInput").click();
}

// ─── 文件上传 ───
async function uploadBlob(blob) {
    const formData = new FormData();
    formData.append("photo", blob, `photo_${Date.now()}.jpg`);

    try {
        const res = await fetch(`/api/folders/${encodeURIComponent(state.currentFolder)}/upload`, {
            method: "POST",
            body: formData,
        });

        if (res.ok) {
            showToast("照片已保存");
            closeCamera();
            loadPhotos(state.currentFolder);
        } else {
            const data = await res.json();
            showToast(data.error || "上传失败");
        }
    } catch (err) {
        console.error("上传失败:", err);
        showToast("上传失败");
    }
}

// ─── 事件绑定 ───
document.addEventListener("DOMContentLoaded", () => {
    // 文件选择器事件
    $("fileInput").addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // 验证文件类型
        if (!file.type.startsWith("image/")) {
            showToast("请选择图片文件");
            return;
        }

        // 限制文件大小 (20MB)
        if (file.size > 20 * 1024 * 1024) {
            showToast("图片大小不能超过 20MB");
            return;
        }

        await uploadBlob(file);
        $("fileInput").value = ""; // 重置以便重复选择同一文件
    });

    // 弹窗点击外部关闭
    document.querySelectorAll(".modal-overlay").forEach(el => {
        el.addEventListener("click", (e) => {
            if (e.target === el) {
                el.style.display = "none";
            }
        });
    });

    // 键盘事件：回车创建文件夹
    $("folderNameInput").addEventListener("keydown", (e) => {
        if (e.key === "Enter") createFolder();
        if (e.key === "Escape") closeCreateFolderModal();
    });

    // 加载初始数据
    loadFolders();
});
