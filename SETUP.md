# Financial Data Collection System - Setup Guide

## Table of Contents
1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [API Keys Setup](#api-keys-setup)
4. [Quick Start](#quick-start)
5. [Configuration](#configuration)
6. [Deployment Options](#deployment-options)
7. [Monitoring & Maintenance](#monitoring--maintenance)
8. [Troubleshooting](#troubleshooting)

## Overview

The Financial Data Collection System is a production-ready, real-time financial market intelligence platform that:

- Collects data from **FREE** financial APIs (CoinGecko, Yahoo Finance, Binance, Finhub, Marketstack)
- **No API keys required** - uses public endpoints and free tiers
- Processes and validates financial data with intelligent error handling
- Generates professional HTML email reports with charts and analytics
- Provides automated scheduling with queue management
- Includes comprehensive monitoring, alerting, and health checks
- Supports horizontal scaling and production deployment

## Prerequisites

### System Requirements
- **Node.js**: Version 18.x or higher
- **Redis**: Version 6.x or higher (for queue management)
- **Memory**: Minimum 2GB RAM (4GB recommended for production)
- **Storage**: 10GB free space (for logs and data caching)
- **Network**: Reliable internet connection for API access

### Development Tools
```bash
# Install Node.js (using nvm recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
nvm install 18
nvm use 18

# Install PM2 globally (for production)
npm install -g pm2

# Install Docker & Docker Compose (optional)
# Follow official Docker installation guide for your OS
```

## Data Sources

### Free APIs Used (No Keys Required)

1. **CoinGecko** (Cryptocurrency Data)
   - Public API: https://api.coingecko.com/api/v3
   - Free tier: 10-30 requests/minute
   - Real-time crypto prices, market cap, volume data

2. **Yahoo Finance** (Stock Data)
   - Public API: https://query1.finance.yahoo.com
   - No rate limits for basic usage
   - Real-time stock prices, market data

3. **Binance** (Cryptocurrency Data)
   - Public API: https://api.binance.com/api/v3
   - No API key required for public endpoints
   - Real-time crypto prices and 24h statistics

4. **Finhub** (Stock Data - Demo)
   - Demo endpoint with demo token
   - Limited demo data but no registration required

5. **Marketstack** (Stock Data - Demo)
   - Demo endpoint for testing
   - Historical stock data samples

### Important Notes
- All APIs used are **completely free** with no registration required
- Some demo endpoints provide sample data for testing purposes
- Rate limits may apply but are generous for personal/development use
- For production use with high volume, consider upgrading to paid tiers

## Google Chat Configuration

The system now sends notifications to Google Chat instead of email. Here's how to set it up:

### 1. Create Google Chat Webhook

1. **Open Google Chat** in your browser
2. **Go to the space** where you want to receive notifications
3. **Click the space name** at the top
4. **Select "Apps & integrations"**
5. **Click "Add webhooks"**
6. **Enter a name** (e.g., "Financial Data Collector")
7. **Copy the webhook URL** that looks like:
   ```
   https://chat.googleapis.com/v1/spaces/AAAA.../messages?key=...&token=...
   ```

### 2. Configure Environment

Add the webhook URL to your `.env` file:

```bash
# Copy .env.example to .env
cp .env.example .env

# Edit .env and set your webhook URL
GOOGLE_CHAT_WEBHOOK_URL=https://chat.googleapis.com/v1/spaces/YOUR_SPACE/messages?key=YOUR_KEY&token=YOUR_TOKEN
```

### 3. Test Connection

After starting the system, test the connection:

```bash
# Test Google Chat integration
curl -X POST http://localhost:3000/test-chat
```

### Email Configuration (Optional - Legacy)

Email configuration is now optional and disabled by default.
- SendGrid: API key authentication
- AWS SES: IAM credentials

## Quick Start

### 1. Clone and Install
```bash
# Clone the repository
git clone <your-repo-url>
cd financial-data-collector

# Install dependencies
npm install

# Create environment file
cp .env.example .env
```

### 2. Configure Environment
Edit `.env` file with your API keys and settings:

```bash
# Required API Keys
ALPHA_VANTAGE_API_KEY=your_alpha_vantage_key
IEX_CLOUD_API_KEY=your_iex_cloud_key
FINNHUB_API_KEY=your_finnhub_key
COINGECKO_API_KEY=your_coingecko_key  # Optional

# Email Configuration
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
EMAIL_FROM=Financial Reports <your_email@gmail.com>
EMAIL_TO=recipient@example.com

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
```

### 3. Start Redis
```bash
# Using Docker (recommended)
docker run -d --name redis -p 6379:6379 redis:7-alpine

# Or install locally
# Ubuntu/Debian: sudo apt install redis-server
# macOS: brew install redis && brew services start redis
# Windows: Use Docker or WSL
```

### 4. Run the Application
```bash
# Development mode
npm run dev

# Production mode
npm start

# Using PM2 (recommended for production)
npm run pm2:start
```

The application will start on `http://localhost:3000`

### 5. Verify Installation
```bash
# Check health endpoint
curl http://localhost:3000/health

# Trigger manual collection
curl -X POST http://localhost:3000/collect

# Check application status
curl http://localhost:3000/status
```

## Configuration

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ALPHA_VANTAGE_API_KEY` | Yes* | - | Alpha Vantage API key |
| `IEX_CLOUD_API_KEY` | Yes* | - | IEX Cloud API key |
| `FINNHUB_API_KEY` | Yes* | - | Finnhub API key |
| `COINGECKO_API_KEY` | No | - | CoinGecko Pro API key |
| `EMAIL_HOST` | Yes | - | SMTP server hostname |
| `EMAIL_PORT` | Yes | 587 | SMTP server port |
| `EMAIL_USER` | Yes | - | SMTP username |
| `EMAIL_PASS` | Yes | - | SMTP password/app password |
| `EMAIL_TO` | Yes | - | Report recipients (comma-separated) |
| `REDIS_HOST` | No | localhost | Redis server hostname |
| `REDIS_PORT` | No | 6379 | Redis server port |
| `COLLECTION_INTERVAL_MINUTES` | No | 10 | Data collection frequency |
| `STOCK_WATCHLIST` | No | AAPL,GOOGL,... | Stocks to monitor |
| `CRYPTO_WATCHLIST` | No | bitcoin,ethereum,... | Cryptocurrencies to monitor |

*At least one stock API key required if stocks are enabled

### Watchlist Configuration

Customize your watchlists by modifying these environment variables:

```bash
# Stock symbols (use exchange notation if needed)
STOCK_WATCHLIST=AAPL,GOOGL,MSFT,AMZN,TSLA,NVDA,META,NFLX,SPY,QQQ

# Cryptocurrency IDs (use CoinGecko IDs)
CRYPTO_WATCHLIST=bitcoin,ethereum,cardano,solana,chainlink,polygon

# Forex pairs (major pairs supported)
FOREX_WATCHLIST=EURUSD,GBPUSD,USDJPY,USDCAD,AUDUSD

# Commodities (limited support)
COMMODITY_WATCHLIST=gold,silver,crude-oil,natural-gas
```

### Alert Thresholds

```bash
# Stock alert threshold (percentage)
STOCK_ALERT_THRESHOLD_PERCENT=5.0

# Crypto alert threshold (percentage)
CRYPTO_ALERT_THRESHOLD_PERCENT=10.0

# Volume spike threshold (multiplier)
VOLUME_SPIKE_THRESHOLD=2.0
```

## Deployment Options

### Option 1: Docker Compose (Recommended)

```bash
# Create production environment file
cp .env.example .env
# Edit .env with your configuration

# Start all services
docker-compose up -d

# View logs
docker-compose logs -f financial-collector

# Stop services
docker-compose down
```

### Option 2: PM2 Cluster Mode

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env file

# Start with PM2
npm run pm2:start

# Monitor processes
pm2 monit

# View logs
pm2 logs financial-data-collector

# Restart
npm run pm2:restart

# Stop
npm run pm2:stop
```

### Option 3: Kubernetes Deployment

Create Kubernetes manifests:

```yaml
# k8s/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: financial-collector-config
data:
  NODE_ENV: "production"
  COLLECTION_INTERVAL_MINUTES: "10"
  REDIS_HOST: "redis-service"
---
# k8s/secret.yaml
apiVersion: v1
kind: Secret
metadata:
  name: financial-collector-secrets
type: Opaque
stringData:
  ALPHA_VANTAGE_API_KEY: "your_key_here"
  EMAIL_USER: "your_email@gmail.com"
  EMAIL_PASS: "your_app_password"
```

Deploy:
```bash
kubectl apply -f k8s/
```

### Option 4: Cloud Deployment

#### AWS ECS
1. Build and push Docker image to ECR
2. Create ECS task definition
3. Deploy to ECS cluster with ALB

#### Google Cloud Run
```bash
# Build and deploy
gcloud run deploy financial-collector \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

#### Azure Container Instances
```bash
# Deploy to Azure
az container create \
  --resource-group myResourceGroup \
  --name financial-collector \
  --image your-registry/financial-collector:latest
```

## Monitoring & Maintenance

### Health Monitoring

The system provides multiple monitoring endpoints:

```bash
# Basic health check
curl http://localhost:3000/health

# Detailed system status
curl http://localhost:3000/status

# Queue statistics
curl http://localhost:3000/queue

# Custom health check script
./healthcheck.sh
```

### Log Management

Logs are written to the `logs/` directory:

- `app.log` - Application logs
- `error.log` - Error logs only
- `system.log` - System events
- `pm2-*.log` - PM2 process logs

Log rotation is automatic (50MB max, 5 files retained).

### Performance Monitoring

#### Using PM2 Monitoring
```bash
# Enable PM2 monitoring
pm2 monitor

# Or use local monitoring
pm2 monit
```

#### Custom Metrics
The application exposes metrics at `/status` endpoint:
- Memory usage
- CPU usage
- Collection statistics
- API response times
- Error rates

### Backup and Recovery

#### Configuration Backup
```bash
# Backup configuration
cp .env .env.backup.$(date +%Y%m%d)

# Backup PM2 ecosystem
cp ecosystem.config.js ecosystem.config.backup.js
```

#### Data Recovery
```bash
# Restore from backup
docker-compose down
docker volume rm financial-data-collector_redis-data
docker-compose up -d

# Or restart PM2
pm2 restart ecosystem.config.js
```

### Scaling Considerations

#### Horizontal Scaling
- Multiple instances can run simultaneously
- Redis queue manages job distribution
- Email sending is deduplicated
- Each instance monitors different asset groups

#### Vertical Scaling
- Increase memory allocation for larger watchlists
- Tune Redis memory settings
- Adjust collection intervals based on API limits

## Troubleshooting

### Common Issues

#### 1. API Rate Limiting
**Symptoms**: 429 errors, missing data
**Solutions**:
- Reduce collection frequency
- Upgrade to premium API tiers
- Distribute requests across multiple keys
- Check API usage in logs

#### 2. Email Delivery Issues
**Symptoms**: Email reports not received
**Solutions**:
```bash
# Test email configuration
curl -X POST http://localhost:3000/collect

# Check email logs
grep "email" logs/app.log

# Verify SMTP settings
telnet smtp.gmail.com 587
```

#### 3. Redis Connection Issues
**Symptoms**: Queue jobs failing, connection errors
**Solutions**:
```bash
# Check Redis status
redis-cli ping

# Restart Redis
docker restart redis

# Check Redis logs
docker logs redis
```

#### 4. Memory Issues
**Symptoms**: Application crashes, slow performance
**Solutions**:
```bash
# Monitor memory usage
./healthcheck.sh memory

# Increase Node.js memory
export NODE_OPTIONS="--max-old-space-size=4096"

# Restart application
pm2 restart financial-data-collector
```

#### 5. High CPU Usage
**Symptoms**: Slow response, high load average
**Solutions**:
- Reduce collection frequency
- Optimize watchlist size
- Enable PM2 cluster mode
- Check for infinite loops in logs

### Debug Mode

Enable debug logging:
```bash
# Set debug level
export LOG_LEVEL=debug

# Restart application
pm2 restart financial-data-collector

# View debug logs
pm2 logs financial-data-collector --lines 100
```

### Support and Maintenance

#### Regular Maintenance Tasks
1. **Weekly**: Review error logs and performance metrics
2. **Monthly**: Update dependencies and security patches
3. **Quarterly**: Review API usage and costs
4. **Annually**: Update API keys and rotate secrets

#### Performance Optimization
```bash
# Analyze log patterns
grep "ERROR" logs/app.log | tail -50

# Monitor API response times
grep "API Response" logs/app.log | grep -v "2[0-9][0-9]ms"

# Check queue health
curl http://localhost:3000/queue | jq '.'
```

#### Updates and Patches
```bash
# Update dependencies
npm audit
npm update

# Restart with zero downtime
pm2 reload ecosystem.config.js

# Or rolling update with Docker
docker-compose up -d --no-deps financial-collector
```

For additional support or feature requests, please check the project documentation or contact the development team.