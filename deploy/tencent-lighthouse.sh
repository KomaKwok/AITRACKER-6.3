#!/usr/bin/env bash
# 在服务器上部署 AITracker 到 tracker.komakwok.xyz（Docker + Nginx + Certbot）
set -euo pipefail
DOMAIN=tracker.komakwok.xyz
cd "$(dirname "$0")/.."

echo "== 1/4 构建 Docker 镜像（第一次大约 3-8 分钟）"
sudo docker build -t aitracker .

echo "== 2/4 启动容器（只监听本机 8000 端口，数据存在 aitracker-data 卷里）"
sudo docker rm -f aitracker >/dev/null 2>&1 || true
sudo docker run -d --name aitracker --restart unless-stopped \
  -p 127.0.0.1:8000:8000 -v aitracker-data:/app/data aitracker
sleep 5
curl -fsS -o /dev/null http://127.0.0.1:8000/api/refresh && echo "容器已启动"

echo "== 3/4 配置 Nginx"
sudo tee /etc/nginx/sites-available/aitracker >/dev/null <<NGINX
server {
    listen 80;
    server_name $DOMAIN;
    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
NGINX
sudo ln -sf /etc/nginx/sites-available/aitracker /etc/nginx/sites-enabled/aitracker
sudo nginx -t && sudo systemctl reload nginx

echo "== 4/4 申请 HTTPS 证书"
sudo certbot --nginx -d $DOMAIN --non-interactive --agree-tos --redirect --register-unsafely-without-email || \
  echo "证书申请失败：请确认 DNS 已生效（ping $DOMAIN 能看到服务器 IP），然后单独运行 sudo certbot --nginx -d $DOMAIN"

echo "完成：https://$DOMAIN"
