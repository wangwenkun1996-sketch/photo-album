@echo off
chcp 65001 >nul
title 我的相册 - 服务器
cd /d "%~dp0"

echo ==================================================
echo      我的相册 - 服务器启动
echo ==================================================
echo.
echo 正在检查环境...

where python >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [错误] 未找到 Python，请先安装 Python 3.7+
    pause
    exit /b 1
)

echo [OK] Python 已安装
echo.

:: 安装依赖
echo 正在检查依赖...
pip show flask >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo 正在安装 Flask...
    pip install flask
)

echo.
echo ==================================================
echo  服务器地址: http://本机IP:5000
echo  手机访问: 确保手机与电脑在同一网络
echo  然后在手机浏览器打开上面地址
echo.
echo  按 Ctrl+C 停止服务器
echo ==================================================
echo.

python app.py

pause
