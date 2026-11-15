#!/bin/bash
# ==============================================================================
# Appointments SaaS - Production VPS Automated Setup Script
# Target OS: Ubuntu 22.04 / 24.04 LTS
# ==============================================================================

set -e # Exit immediately if any command fails

echo "=========================================="
echo "🚀 Starting Automated Server Setup..."
echo "=========================================="

# 1. Update system packages
echo "📦 [1/7] Updating Ubuntu packages..."
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl wget git ufw software-properties-common apt-transport-https ca-certificates gnupg

# 2. Configure Firewall (UFW)
echo "🛡️  [2/7] Configuring basic firewall (SSH, HTTP, HTTPS)..."
sudo ufw allow 22/tcp comment 'SSH'
sudo ufw allow 80/tcp comment 'HTTP'
sudo ufw allow 443/tcp comment 'HTTPS'
# Do NOT expose database or redis ports externally (keep them secure on localhost/docker)
sudo ufw --force enable

# 3. Install Docker & Docker Compose
echo "🐳 [3/7] Installing Docker & Docker Compose..."
if ! command -v docker &> /dev/null; then
    curl -fsSL https://get.docker.com -o get-docker.sh
    sudo sh get-docker.sh
    rm get-docker.sh
    sudo systemctl enable docker
    sudo systemctl start docker
    echo "Docker installed successfully."
else
    echo "Docker already installed."
fi

# 4. Install Node.js 20 LTS and PM2
echo "🟢 [4/7] Installing Node.js 20 LTS & PM2..."
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt install -y nodejs
fi
sudo npm install -g pm2
echo "Node $(node -v) and PM2 $(pm2 -v) ready."

# 5. Install Nginx and Certbot (SSL)
echo "🌐 [5/7] Installing Nginx & Certbot..."
sudo apt install -y nginx certbot python3-certbot-nginx
sudo systemctl enable nginx
sudo systemctl start nginx

# 6. Start Database (PostgreSQL 16) & Cache (Redis 7) Containers
echo "🗄️  [6/7] Starting PostgreSQL and Redis containers..."
cd /var/www/booking-system/backend
docker compose up -d

# Wait for PostgreSQL to be ready
echo "⏳ Waiting for PostgreSQL container on port 5433 to initialize..."
sleep 5

# 7. Install Backend dependencies, apply Prisma migrations, and build
echo "⚙️  [7/7] Installing backend dependencies & building..."
npm install
npx prisma migrate deploy
npm run build

# Start or reload PM2 service
echo "🚀 Starting backend with PM2..."
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup systemd -u root --hp /root || true

echo "================================================================"
echo "✅ Backend Setup Complete and Running!"
echo "📍 Express Server running on: http://127.0.0.1:5001"
echo "📍 Health Check: http://127.0.0.1:5001/api/health"
echo "================================================================"
