# 📷 我的相册 - 手机照片管理 APP

**功能**：新建相册 → 拍照存储 → 按文件夹导出照片

---

## 🚀 快速开始（PC 端）

### 1. 启动服务器

**方式一（双击运行）：**
```
双击 start.bat
```

**方式二（命令行）：**
```bash
pip install flask
python app.py
```

启动后终端会显示：
```
访问地址: http://127.0.0.1:5000
手机访问: http://192.168.x.x:5000
```

### 2. 手机访问

- 确保手机和电脑在 **同一个 WiFi** 网络
- 手机浏览器打开 `http://电脑IP:5000`（如 `http://192.168.0.100:5000`）
- 点击浏览器菜单 → **「添加到主屏幕」**，即可像 APP 一样使用

---

## 📱 方案一：PWA → 在线生成 APK（无需任何开发工具）

这是最快获取 APK 安装包的方式，全程在线完成，不需要安装任何开发环境。

### 步骤

#### Step 1：部署到公网（需要 HTTPS）

由于 PWA Builder 需要外网可访问的 HTTPS 地址，推荐以下免费方案：

**方案 A：Railway（推荐，免费额度足够）**
1. 注册 https://railway.app（GitHub 登录）
2. 点击 **New Project** → **Deploy from GitHub repo**
3. 上传本项目到 GitHub，Railway 自动部署
4. 在 Railway 设置中添加环境变量或直接使用自动生成的 URL

**方案 B：PythonAnywhere（免费）**
1. 注册 https://www.pythonanywhere.com
2. 上传本项目文件
3. 配置 Web 应用指向 `app.py`
4. 获得 `https://你的用户名.pythonanywhere.com` 地址

#### Step 2：使用 PWA Builder 转 APK

1. 打开 https://pwabuilder.com
2. 在输入框中粘贴你的服务器地址（如 `https://你的域名.com`）
3. 点击 **Start**
4. 点击 **Package my PWA for stores**
5. 选择 **Android** → **Generate package**
6. 下载生成的 APK 文件
7. 将 APK 传到手机安装（或使用 `adb install`）

> 💡 **备用方案**：也可以使用 https://appmaker.xyz/pwa-to-apk/ 类似的在线工具

#### Step 3：安装 APK

1. 将 APK 传到手机（QQ/微信/网盘/数据线）
2. 点击安装
3. 首次打开输入你的服务器地址（格式：`http://192.168.x.x:5000` 或 `https://你的域名.com`）
4. 点击 **连接** 即可使用

---

## 🛠 方案二：Android Studio 编译 APK（需要 Android Studio）

适合有 Android 开发基础的用户，可以完全离线使用。

### 前置要求

- [Android Studio](https://developer.android.com/studio) 最新版
- JDK 11+

### 编译步骤

1. **打开项目**
   ```bash
   启动 Android Studio
   File → Open → 选择 android/ 文件夹
   ```

2. **等待 Gradle 同步完成**
   - Android Studio 会自动下载依赖
   - 首次同步可能需要几分钟（取决于网络）

3. **连接手机编译运行**
   - 开启手机 **开发者模式** 和 **USB 调试**
   - 用数据线连接电脑
   - 点击 Android Studio 顶部的 ▶ **Run** 按钮

4. **生成 APK 安装包**
   ```bash
   Build → Build Bundle(s) / APK(s) → Build APK(s)
   ```
   编译完成后 APK 在 `app/build/outputs/apk/debug/` 目录

5. **首次使用**
   - 打开 APP，输入服务器地址（如 `http://192.168.1.100:5000`）
   - 点击连接，即可使用

---

## 📂 项目文件结构

```
photo-album-app/
├── app.py                     # Flask 后端（核心 API）
├── start.bat                  # 一键启动脚本
├── requirements.txt           # Python 依赖
├── templates/
│   └── index.html             # 移动端主页面
├── static/
│   ├── css/style.css          # 样式
│   ├── js/main.js             # 前端逻辑
│   ├── manifest.json          # PWA 清单
│   ├── sw.js                  # Service Worker（离线支持）
│   └── icons/                 # PWA 图标
├── photos/                    # 图片存储目录
└── android/                   # Android Studio 项目
    ├── build.gradle.kts
    ├── settings.gradle.kts
    └── app/src/main/
        ├── AndroidManifest.xml
        ├── java/.../MainActivity.java  # WebView 主界面
        └── res/                        # 资源文件
```

---

## 🔧 功能说明

| 操作 | 说明 |
|------|------|
| **新建相册** | 首页右上角 ➕ → 输入名称 → 创建 |
| **拍照** | 进入相册 → 点击「拍照」→ 拍摄 → 自动保存 |
| **上传** | 点击「上传」→ 从相册选择图片 |
| **浏览** | 网格视图展示，点击图片可放大预览 |
| **删除照片** | 图片右上角 ✕ → 确认删除 |
| **删除相册** | 相册右上角 🗑 → 确认删除（含所有照片） |
| **导出** | 进入相册 → 点击「导出」→ 下载 ZIP 压缩包 |
| **切换摄像头** | 拍照界面右下角按钮切换前后摄像头 |

---

## 🌐 部署到公网（可选）

如果需要在外网访问（不限于 WiFi 局域网），可以用这些免费服务：

| 服务 | 免费额度 | 特点 |
|------|----------|------|
| [Railway](https://railway.app) | 每月 500h + 500MB | 一键部署，自动 HTTPS |
| [PythonAnywhere](https://pythonanywhere.com) | 1 个 Web 应用 | 简单，但功能有限 |
| [Render](https://render.com) | 每月 750h | Web 服务支持 |

也可以使用 **内网穿透** 工具（如 Ngrok、Frp）将本地服务暴露到公网：

```bash
# 使用 Ngrok（免费）
ngrok http 5000
# 会生成一个 https://xxxx.ngrok.io 地址
```

---

## 📝 注意事项

1. **拍照功能**：需要手机浏览器授予相机权限
2. **网络要求**：手机和电脑需在同一网络（局域网），或部署到公网
3. **存储路径**：所有照片保存在 `photos/` 目录，按相册名分文件夹
4. **数据安全**：本项目纯本地运行，照片不上传任何第三方服务器
5. **Android 版本**：Android 项目支持 Android 7.0 (API 24) 及以上

---

## 📄 技术栈

- **后端**：Python Flask
- **前端**：HTML5 + CSS3 + Vanilla JS
- **拍照**：MediaDevices API
- **离线**：Service Worker
- **Android**：WebView + Java
