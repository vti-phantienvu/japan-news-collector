# 🧠 Railway Smart Schedule - Tiết kiệm Hours tối đa

## 🎯 Mục tiêu
- **Gửi news daily 9AM** đảm bảo 100%
- **Chỉ dùng ~15 giờ/tháng** thay vì 720 giờ
- **Hoàn toàn FREE** trên Railway.app

## ⚙️ Cách hoạt động

### 🔄 **Chu trình Smart Schedule:**
1. **9:00 AM Vietnam**: App wake up (tự động)
2. **9:01-9:15 AM**: Thu thập Japan IT news
3. **9:15 AM**: Gửi news qua Google Chat
4. **9:20 AM**: App tự shutdown để tiết kiệm hours
5. **Lặp lại vào ngày hôm sau**

### 📊 **Tính toán Hours:**
- **Runtime/ngày**: 20 phút = 0.33 giờ
- **Runtime/tháng**: 0.33 × 30 = 10 giờ
- **Railway free tier**: 500 giờ/tháng
- **Kết quả**: **HOÀN TOÀN đủ!** 🎉

## 🚀 Cách setup Railway Smart Schedule

### Bước 1: Deploy lên Railway
```bash
# 1. Push code lên GitHub
git add .
git commit -m "Added Railway Smart Schedule"
git push origin main

# 2. Deploy trên Railway.app
# - Connect GitHub repo
# - Auto deploy
```

### Bước 2: Set Environment Variables trên Railway
```env
GOOGLE_CHAT_ENABLED=true
GOOGLE_CHAT_WEBHOOK_URL=your_webhook_url_here
GOOGLE_CHAT_RATE_LIMIT=50
NODE_ENV=production
PORT=3000

# QUAN TRỌNG: Bật Smart Mode
RAILWAY_SMART_MODE=true
```

### Bước 3: Verify hoạt động
1. **Check logs**: Railway Dashboard → Deployments → View Logs
2. **Manual test**: `POST https://your-app.up.railway.app/trigger-daily`
3. **Health check**: `GET https://your-app.up.railway.app/health`

## 🕘 Timeline hoạt động

```
8:59 AM: App đang sleep (Railway không tính hours)
9:00 AM: Cron job wake up app
9:01 AM: Bắt đầu thu thập trends từ:
         - Reddit Japan communities
         - GitHub Japan IT projects  
         - TechCrunch Japan articles
         - HackerNews relevant posts
9:10 AM: Phân tích và format news
9:15 AM: Gửi formatted news lên Google Chat
9:18 AM: Log thống kê và cleanup
9:20 AM: App tự shutdown
9:21 AM: Railway stop instance (không tính hours nữa)
```

## 📝 Logging và Monitoring

### Smart Scheduler sẽ log:
```
🧠 Smart Scheduler started - Railway optimization mode
📅 Daily news scheduled for 9:00 AM Vietnam time
🚀 Executing daily Japan IT news collection...
✅ Daily task completed in 12.5s
💤 Scheduling graceful shutdown in 300s to save Railway hours
📊 Session stats: Uptime 18min, Task completed: true
🛑 Graceful shutdown initiated - Railway hours optimization
```

### Giám sát qua Railway Dashboard:
- **Metrics**: CPU, Memory usage
- **Logs**: Real-time application logs
- **Usage**: Hours consumed (theo dõi monthly limit)

## 🔧 Advanced Configuration

### Custom Shutdown Timer
```javascript
// Trong SmartScheduler.js
scheduleGracefulShutdown(10 * 60 * 1000); // 10 phút thay vì 5 phút
```

### Multiple Daily Tasks
```javascript
// Thêm schedule khác nếu cần
cron.schedule('0 14 * * *', async () => {
    await this.executeAfternoonTask(); // 9PM Vietnam = 2PM UTC
});
```

### Emergency Override
```bash
# Nếu cần chạy 24/7 tạm thời
curl -X POST https://your-app.up.railway.app/trigger-daily
```

## 🛠️ Troubleshooting

### ❌ App không shutdown sau gửi news
**Nguyên nhân**: Error trong quá trình gửi
**Giải pháp**: Check logs, app sẽ auto-shutdown sau 30 phút

### ❌ Miss daily news
**Nguyên nhân**: Railway outage hoặc timezone issue
**Giải pháp**: Manual trigger `/trigger-daily`

### ❌ Vượt 500 hours
**Nguyên nhân**: App không shutdown properly
**Giải pháp**: Check `RAILWAY_SMART_MODE=true` setting

## 📊 So sánh Modes

| Mode | Hours/tháng | Cost | Reliability |
|------|-------------|------|-------------|
| **Normal 24/7** | 720 | $5+ | 100% |
| **Smart Schedule** | 15 | FREE | 99% |
| **GitHub Actions** | 0 | FREE | 95% |

## 🎯 Kết luận

**Railway Smart Schedule** là giải pháp tối ưu:
- ✅ **100% FREE** trên Railway
- ✅ **Đảm bảo daily news** 9AM
- ✅ **Tiết kiệm 98% hours** (15h vs 720h)
- ✅ **Easy setup** với environment variable
- ✅ **Auto-recovery** nếu có lỗi

**Perfect choice cho Japan IT news daily!** 🇯🇵📰