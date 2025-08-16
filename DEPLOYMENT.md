# 🚀 Deployment Guide - Japan IT News Collector

## 🏆 Option 1: Railway.app (Khuyến nghị - Chi phí thấp nhất)

### Bước 1: Chuẩn bị Code
```bash
# Push code lên GitHub repository của bạn
git add .
git commit -m "Ready for deployment"
git push origin main
```

### Bước 2: Deploy trên Railway
1. **Đăng ký**: https://railway.app (dùng GitHub account)
2. **New Project** → **Deploy from GitHub repo**
3. **Chọn repository** này
4. **Add Environment Variables**:
   ```
   GOOGLE_CHAT_ENABLED=true
   GOOGLE_CHAT_WEBHOOK_URL=your_webhook_url_here
   GOOGLE_CHAT_RATE_LIMIT=50
   NODE_ENV=production
   PORT=3000
   ```

### Bước 3: Verify Deployment
- App sẽ tự động deploy và có URL như: `https://your-app.up.railway.app`
- Check health: `https://your-app.up.railway.app/health`

### 💰 Chi phí:
- **Free tier**: 500 hours/tháng (đủ dùng)
- **Nếu vượt**: $5/tháng unlimited

---

## 🥈 Option 2: Render.com (Alternative)

### Steps:
1. **Đăng ký**: https://render.com
2. **New Web Service** → **Connect GitHub**
3. **Build Command**: `npm install`
4. **Start Command**: `npm start`
5. **Add Environment Variables** (giống Railway)

### 💰 Chi phí:
- **Free**: App sleep sau 15 phút không dùng
- **Starter**: $7/tháng cho 24/7

---

## 🥉 Option 3: Fly.io (Tech-savvy)

### Prerequisites:
```bash
# Install Fly CLI
curl -L https://fly.io/install.sh | sh
```

### Deploy:
```bash
# Login
fly auth login

# Initialize
fly launch --no-deploy

# Deploy
fly deploy
```

### 💰 Chi phí:
- **Free allowance**: $5 credit/tháng
- **Actual cost**: ~$2-3/tháng

---

## 🔧 Option 4: VPS (DigitalOcean - Cho advanced users)

### Bước 1: Tạo Droplet
1. **DigitalOcean**: $4/tháng (1GB RAM)
2. **Ubuntu 22.04** 
3. **1GB RAM / 25GB SSD**

### Bước 2: Setup Server
```bash
# Connect via SSH
ssh root@your_server_ip

# Update system
apt update && apt upgrade -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
apt-get install -y nodejs

# Install PM2
npm install -g pm2

# Install Git
apt install git -y
```

### Bước 3: Deploy App
```bash
# Clone repository
git clone https://github.com/yourusername/your-repo.git
cd your-repo

# Install dependencies
npm install

# Create .env file
cp .env.example .env
nano .env  # Add your environment variables

# Start with PM2
pm2 start src/index.js --name japan-it-news
pm2 startup
pm2 save
```

### Bước 4: Setup Nginx (Optional)
```bash
# Install Nginx
apt install nginx -y

# Create Nginx config
nano /etc/nginx/sites-available/japan-it-news

# Add config:
server {
    listen 80;
    server_name your_domain_or_ip;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

# Enable site
ln -s /etc/nginx/sites-available/japan-it-news /etc/nginx/sites-enabled/
systemctl restart nginx
```

---

## 📊 So sánh Chi phí

| Platform | Chi phí/tháng | Ưu điểm | Nhược điểm |
|----------|---------------|---------|------------|
| **Railway** | **$0-5** | ✅ Dễ dùng, không sleep | ❌ Limited free hours |
| **Render** | $0-7 | ✅ Dễ dùng | ❌ Free tier sleep |
| **Fly.io** | $2-3 | ✅ Global, hiệu năng cao | ❌ Cần tech skills |
| **VPS** | $4-5 | ✅ Full control | ❌ Cần quản lý server |

## 🎯 Khuyến nghị cuối cùng:
1. **Bắt đầu**: Railway.app free tier
2. **Nếu vượt 500h**: Upgrade Railway $5/tháng  
3. **Long-term**: Cân nhắc VPS khi traffic cao

## 🔐 Security Notes:
- Luôn dùng environment variables cho secrets
- Không commit .env file
- Enable HTTPS (tự động trên Railway/Render)
- Regular security updates

## 📱 Monitoring:
- Check `/health` endpoint
- Railway/Render có built-in monitoring
- VPS: Setup PM2 monitoring hoặc Uptime Robot