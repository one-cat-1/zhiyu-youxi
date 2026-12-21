@echo off
chcp 65001 >nul
cd /d "%~dp0"
start "Perfect Life Coop Server" cmd /k "chcp 65001>nul && python server.py --host 0.0.0.0 --port 8787"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8787/"
echo.
echo 联机服务器窗口已打开。第一位玩家：联机模式 -> 创建双人房间；第二位玩家：同一网址（或服务器窗口里显示的局域网地址）-> 联机模式 -> 输入房间号加入。
echo 本窗口可以关闭；服务器在另一个窗口中运行，关闭那个窗口即可停止联机服务。
timeout /t 6 /nobreak >nul
