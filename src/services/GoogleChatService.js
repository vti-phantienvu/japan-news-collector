/**
 * Google Chat Service
 * 
 * Sends financial data reports and alerts to Google Chat via webhooks
 */

const axios = require('axios');
const logger = require('../utils/logger');
const config = require('../config/config');

class GoogleChatService {
    constructor() {
        this.webhookUrl = config.googleChat.webhookUrl;
        this.enabled = config.googleChat.enabled;
        this.rateLimiter = {
            requests: [],
            limit: 50 // Google Chat webhook limit
        };
    }

    async checkRateLimit() {
        const now = Date.now();
        const oneMinuteAgo = now - 60000;
        
        // Remove old requests
        this.rateLimiter.requests = this.rateLimiter.requests.filter(time => time > oneMinuteAgo);
        
        if (this.rateLimiter.requests.length >= this.rateLimiter.limit) {
            const waitTime = this.rateLimiter.requests[0] - oneMinuteAgo;
            logger.warn(`Google Chat rate limit reached, waiting ${waitTime}ms`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
            return this.checkRateLimit();
        }
        
        this.rateLimiter.requests.push(now);
        return true;
    }

    async sendTechTrendReport(reportData) {
        if (!this.enabled || !this.webhookUrl) {
            logger.warn('Google Chat service not configured, skipping notification');
            return;
        }

        try {
            await this.checkRateLimit();
            
            const timer = logger.time('GoogleChat-TrendReport');
            
            // Create cards for trending topics
            const cards = [];
            
            // Extract trend data
            const trends = reportData.trends || [];
            const sources = Object.keys(reportData.sources || {});
            
            // Summary card
            cards.push(await this.createTrendSummaryCard(reportData, trends, sources));
            
            // Top trends cards
            if (trends.length > 0) {
                trends.slice(0, 5).forEach((trend, index) => {
                    cards.push(this.createTrendCard(trend, index + 1));
                });
            }
            
            // Sources overview card
            if (sources.length > 0) {
                cards.push(this.createSourcesCard(reportData.sources));
            }

            const message = {
                cardsV2: cards.map((card, index) => ({
                    cardId: `tech_trend_report_${index}`,
                    card: card
                }))
            };

            const response = await axios.post(this.webhookUrl, message, {
                headers: {
                    'Content-Type': 'application/json'
                },
                timeout: 30000
            });

            timer.end();
            logger.info('Tech trend report sent to Google Chat successfully', {
                cardCount: cards.length,
                trendCount: trends.length,
                sourceCount: sources.length,
                duration: timer.duration
            });

            return response.data;
        } catch (error) {
            logger.error('Failed to send tech trend report to Google Chat', {
                error: error.message,
                status: error.response?.status,
                statusText: error.response?.statusText
            });
            throw error;
        }
    }

    async createTrendSummaryCard(reportData, trends, sources) {
        const TranslationService = require('./TranslationService');
        const translator = new TranslationService();
        
        const friendlyGreeting = await translator.getFriendlyGreeting();

        return {
            header: {
                title: "💻 Báo Cáo Xu Hướng Công Nghệ",
                subtitle: friendlyGreeting,
                imageUrl: "https://em-content.zobj.net/thumbs/120/twitter/348/laptop_1f4bb.png"
            },
            sections: [{
                widgets: [{
                    decoratedText: {
                        topLabel: "Tổng quan",
                        text: `${trends.length} xu hướng công nghệ hot nhất trong 24h`,
                        startIcon: {
                            iconUrl: "https://em-content.zobj.net/thumbs/120/twitter/348/chart-increasing_1f4c8.png"
                        }
                    }
                }, {
                    decoratedText: {
                        topLabel: "Nguồn dữ liệu",
                        text: `${sources.length} nguồn: ${sources.join(', ')}`,
                        startIcon: {
                            iconUrl: "https://em-content.zobj.net/thumbs/120/twitter/348/bar-chart_1f4ca.png"
                        }
                    }
                }]
            }]
        };
    }

    createTrendCard(trend, position) {
        const rankEmojis = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
        const emoji = rankEmojis[position - 1] || '🔹';

        const widgets = [{
            decoratedText: {
                topLabel: `Top ${position}`,
                text: `${trend.keyword}`,
                bottomLabel: `Điểm số: ${trend.relevanceScore} | Xuất hiện: ${trend.count} lần`,
                startIcon: {
                    iconUrl: "https://em-content.zobj.net/thumbs/120/twitter/348/brain_1f9e0.png"
                }
            }
        }];

        // Add comprehensive trend description
        if (trend.description) {
            // Split long descriptions into multiple widgets for better readability
            const description = trend.description;
            const maxLength = 1000; // Google Chat widget text limit
            
            if (description.length <= maxLength) {
                widgets.push({
                    decoratedText: {
                        topLabel: "📝 Phân tích chi tiết",
                        text: description,
                        wrapText: true
                    }
                });
            } else {
                // Split into multiple parts
                const parts = this.splitDescription(description, maxLength);
                parts.forEach((part, index) => {
                    widgets.push({
                        decoratedText: {
                            topLabel: index === 0 ? "📝 Phân tích chi tiết" : `📝 Phần ${index + 1}`,
                            text: part,
                            wrapText: true
                        }
                    });
                });
            }
        }

        // Add top articles with links
        if (trend.topArticles && trend.topArticles.length > 0) {
            widgets.push({
                decoratedText: {
                    topLabel: "🔗 Bài viết nổi bật",
                    text: "Xem các bài viết chi tiết:",
                    wrapText: true
                }
            });
            
            trend.topArticles.slice(0, 3).forEach((article, index) => {
                widgets.push({
                    decoratedText: {
                        text: `${index + 1}. ${article.title}`,
                        bottomLabel: `Nguồn: ${this.getSourceEmoji(article.source)} ${article.source}`,
                        wrapText: true,
                        button: article.url && article.url !== '#' ? {
                            text: "Đọc thêm",
                            onClick: {
                                openLink: {
                                    url: article.url
                                }
                            }
                        } : undefined
                    }
                });
            });
        }

        // Add sources info
        if (trend.sources && trend.sources.length > 0) {
            widgets.push({
                decoratedText: {
                    topLabel: "Nguồn thông tin",
                    text: trend.sources.map(source => this.getSourceEmoji(source) + ' ' + source).join(' | '),
                    wrapText: true
                }
            });
        }

        return {
            header: {
                title: `${emoji} ${trend.keyword}`,
                subtitle: `Xu hướng #${position}`
            },
            sections: [{
                widgets: widgets
            }]
        };
    }

    createSourcesCard(sources) {
        const widgets = [];

        Object.entries(sources).forEach(([sourceName, items]) => {
            if (Array.isArray(items) && items.length > 0) {
                const sourceEmoji = this.getSourceEmoji(sourceName);
                widgets.push({
                    decoratedText: {
                        topLabel: sourceName.charAt(0).toUpperCase() + sourceName.slice(1),
                        text: `${sourceEmoji} ${items.length} bài viết/bài đăng`,
                        bottomLabel: `Cập nhật: ${new Date().toLocaleTimeString('vi-VN')}`,
                        startIcon: {
                            iconUrl: this.getSourceIcon(sourceName)
                        }
                    }
                });
            }
        });

        return {
            header: {
                title: "📊 Thống Kê Nguồn Dữ Liệu",
                subtitle: "Dữ liệu thu thập trong 24h qua"
            },
            sections: [{
                widgets: widgets
            }]
        };
    }

    getSourceEmoji(source) {
        const emojis = {
            'reddit': '🔴',
            'hackernews': '🟠', 
            'github': '⚫',
            'newsapi': '📰',
            'techcrunch': '💚'
        };
        return emojis[source] || '🔹';
    }

    getSourceIcon(source) {
        const icons = {
            'reddit': 'https://em-content.zobj.net/thumbs/120/twitter/348/speech-balloon_1f4ac.png', // 💬 Speech bubble
            'hackernews': 'https://em-content.zobj.net/thumbs/120/twitter/348/newspaper_1f4f0.png', // 📰 Newspaper  
            'github': 'https://em-content.zobj.net/thumbs/120/twitter/348/laptop_1f4bb.png', // 💻 Laptop
            'newsapi': 'https://em-content.zobj.net/thumbs/120/twitter/348/newspaper_1f4f0.png', // 📰 Newspaper
            'techcrunch': 'https://em-content.zobj.net/thumbs/120/twitter/348/satellite-antenna_1f4e1.png' // 📡 Satellite
        };
        return icons[source] || 'https://em-content.zobj.net/thumbs/120/twitter/348/globe-with-meridians_1f310.png'; // 🌐 Globe
    }

    createSummaryCard(reportData, stockData, cryptoData, allAlerts) {
        const timestamp = new Date().toLocaleString('vi-VN', {
            timeZone: 'Asia/Ho_Chi_Minh',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });

        const totalAssets = stockData.length + cryptoData.length;
        const totalAlerts = allAlerts.length;

        return {
            header: {
                title: "📊 Báo Cáo Thị Trường Tài Chính",
                subtitle: `Cập nhật lúc ${timestamp}`,
                imageUrl: "https://img.icons8.com/fluency/96/000000/financial-analytics.png"
            },
            sections: [{
                widgets: [{
                    decoratedText: {
                        topLabel: "Tổng quan",
                        text: `${totalAssets} tài sản được theo dõi`,
                        startIcon: {
                            iconUrl: "https://img.icons8.com/fluency/48/000000/portfolio.png"
                        }
                    }
                }, {
                    decoratedText: {
                        topLabel: "Cảnh báo",
                        text: `${totalAlerts} cảnh báo mới`,
                        startIcon: {
                            iconUrl: totalAlerts > 0 ? 
                                "https://img.icons8.com/fluency/48/000000/warning-shield.png" :
                                "https://img.icons8.com/fluency/48/000000/shield.png"
                        }
                    }
                }]
            }]
        };
    }

    createStockCard(stockData) {
        // Sort by change percentage
        const sortedStocks = stockData
            .filter(stock => stock.consensus)
            .sort((a, b) => Math.abs(b.consensus.changePercent) - Math.abs(a.consensus.changePercent))
            .slice(0, 10); // Top 10

        const widgets = sortedStocks.map(stock => {
            const consensus = stock.consensus;
            const isPositive = consensus.changePercent >= 0;
            const emoji = isPositive ? "📈" : "📉";
            const color = isPositive ? "#00C851" : "#FF4444";
            
            return {
                decoratedText: {
                    topLabel: consensus.symbol,
                    text: `$${consensus.price?.toFixed(2)} (${consensus.changePercent?.toFixed(2)}%)`,
                    bottomLabel: `Vol: ${this.formatVolume(consensus.volume)}`,
                    startIcon: {
                        iconUrl: `https://img.icons8.com/fluency/48/000000/${isPositive ? 'stocks-growth' : 'stocks-decline'}.png`
                    }
                }
            };
        });

        return {
            header: {
                title: "📈 Cổ Phiếu",
                subtitle: `${stockData.length} mã cổ phiếu`
            },
            sections: [{
                widgets: widgets
            }]
        };
    }

    createCryptoCard(cryptoData) {
        // Sort by 24h change percentage
        const sortedCrypto = cryptoData
            .filter(crypto => crypto.consensus)
            .sort((a, b) => Math.abs(b.consensus.changePercent24h || 0) - Math.abs(a.consensus.changePercent24h || 0))
            .slice(0, 10); // Top 10

        const widgets = sortedCrypto.map(crypto => {
            const consensus = crypto.consensus;
            const change24h = consensus.changePercent24h || 0;
            const isPositive = change24h >= 0;
            const emoji = isPositive ? "🚀" : "📉";
            
            return {
                decoratedText: {
                    topLabel: `${consensus.symbol} ${emoji}`,
                    text: `$${consensus.price?.toFixed(6)} (${change24h.toFixed(2)}%)`,
                    bottomLabel: `Vol: ${this.formatVolume(consensus.volume24h)} | Rank: #${consensus.marketCapRank || 'N/A'}`,
                    startIcon: {
                        iconUrl: this.getCryptoIcon(consensus.symbol)
                    }
                }
            };
        });

        return {
            header: {
                title: "₿ Tiền Điện Tử",
                subtitle: `${cryptoData.length} đồng tiền`
            },
            sections: [{
                widgets: widgets
            }]
        };
    }

    createAlertsCard(alerts) {
        const groupedAlerts = this.groupAlertsByType(alerts);
        const widgets = [];

        Object.entries(groupedAlerts).forEach(([type, alertList]) => {
            const typeInfo = this.getAlertTypeInfo(type);
            
            widgets.push({
                decoratedText: {
                    topLabel: typeInfo.title,
                    text: `${alertList.length} cảnh báo`,
                    startIcon: {
                        iconUrl: typeInfo.icon
                    }
                }
            });

            // Add top 3 alerts of this type
            alertList.slice(0, 3).forEach(alert => {
                widgets.push({
                    decoratedText: {
                        text: alert.message,
                        bottomLabel: `Mức độ: ${alert.severity}`,
                        wrapText: true
                    }
                });
            });
        });

        return {
            header: {
                title: "⚠️ Cảnh Báo",
                subtitle: `${alerts.length} cảnh báo tổng cộng`
            },
            sections: [{
                widgets: widgets
            }]
        };
    }

    groupAlertsByType(alerts) {
        return alerts.reduce((groups, alert) => {
            const type = alert.type || 'OTHER';
            if (!groups[type]) groups[type] = [];
            groups[type].push(alert);
            return groups;
        }, {});
    }

    getAlertTypeInfo(type) {
        const types = {
            'PRICE_MOVEMENT': {
                title: 'Biến Động Giá',
                icon: 'https://img.icons8.com/fluency/48/000000/price-arrow.png'
            },
            'PRICE_MOVEMENT_24H': {
                title: 'Biến Động 24h',
                icon: 'https://img.icons8.com/fluency/48/000000/timer.png'
            },
            'PRICE_MOVEMENT_1H': {
                title: 'Biến Động 1h',
                icon: 'https://img.icons8.com/fluency/48/000000/clock.png'
            },
            'VOLUME_SPIKE': {
                title: 'Tăng Đột Biến Khối Lượng',
                icon: 'https://img.icons8.com/fluency/48/000000/bar-chart.png'
            },
            'TOP_CRYPTO_MOVEMENT': {
                title: 'Top Crypto Biến Động',
                icon: 'https://img.icons8.com/fluency/48/000000/bitcoin.png'
            }
        };
        
        return types[type] || {
            title: 'Khác',
            icon: 'https://img.icons8.com/fluency/48/000000/bell.png'
        };
    }

    getCryptoIcon(symbol) {
        const icons = {
            'BTC': 'https://img.icons8.com/fluency/48/000000/bitcoin.png',
            'ETH': 'https://img.icons8.com/fluency/48/000000/ethereum.png',
            'ADA': 'https://img.icons8.com/fluency/48/000000/cardano.png',
            'SOL': 'https://img.icons8.com/fluency/48/000000/solana.png',
            'LINK': 'https://img.icons8.com/fluency/48/000000/chainlink.png',
            'MATIC': 'https://img.icons8.com/fluency/48/000000/polygon.png',
            'AVAX': 'https://img.icons8.com/fluency/48/000000/avalanche.png',
            'DOT': 'https://img.icons8.com/fluency/48/000000/polkadot-new.png',
            'LTC': 'https://img.icons8.com/fluency/48/000000/litecoin.png',
            'DOGE': 'https://img.icons8.com/fluency/48/000000/dogecoin.png'
        };
        
        return icons[symbol] || 'https://img.icons8.com/fluency/48/000000/cryptocurrency.png';
    }

    formatVolume(volume) {
        if (!volume) return 'N/A';
        
        if (volume >= 1e9) return `${(volume / 1e9).toFixed(1)}B`;
        if (volume >= 1e6) return `${(volume / 1e6).toFixed(1)}M`;
        if (volume >= 1e3) return `${(volume / 1e3).toFixed(1)}K`;
        return volume.toFixed(0);
    }

    async sendAlert(alert) {
        if (!this.enabled || !this.webhookUrl) {
            logger.warn('Google Chat service not configured, skipping alert');
            return;
        }

        try {
            await this.checkRateLimit();
            
            const timer = logger.time('GoogleChat-Alert');
            const typeInfo = this.getAlertTypeInfo(alert.type);
            const isHighSeverity = alert.severity === 'HIGH';
            
            const message = {
                cardsV2: [{
                    cardId: `alert_${Date.now()}`,
                    card: {
                        header: {
                            title: `${isHighSeverity ? '🚨' : '⚠️'} ${typeInfo.title}`,
                            subtitle: `Mức độ: ${alert.severity}`,
                            imageUrl: typeInfo.icon
                        },
                        sections: [{
                            widgets: [{
                                decoratedText: {
                                    text: alert.message,
                                    wrapText: true
                                }
                            }]
                        }]
                    }
                }]
            };

            const response = await axios.post(this.webhookUrl, message, {
                headers: {
                    'Content-Type': 'application/json'
                },
                timeout: 10000
            });

            timer.end();
            logger.info('Alert sent to Google Chat successfully', {
                type: alert.type,
                severity: alert.severity,
                duration: timer.duration
            });

            return response.data;
        } catch (error) {
            logger.error('Failed to send alert to Google Chat', {
                error: error.message,
                alert: alert.type,
                status: error.response?.status
            });
            throw error;
        }
    }

    async sendHealthStatus(status) {
        if (!this.enabled || !this.webhookUrl) return;

        try {
            const isHealthy = status.status === 'healthy';
            const emoji = isHealthy ? '✅' : '❌';
            
            const message = {
                text: `${emoji} Hệ thống thu thập dữ liệu: ${isHealthy ? 'Hoạt động bình thường' : 'Có lỗi'}\n` +
                      `Thời gian: ${new Date().toLocaleString('vi-VN')}\n` +
                      `Chi tiết: ${status.message || 'Không có thông tin'}`
            };

            await axios.post(this.webhookUrl, message, {
                headers: { 'Content-Type': 'application/json' },
                timeout: 10000
            });

            logger.info('Health status sent to Google Chat', { status: status.status });
        } catch (error) {
            logger.error('Failed to send health status to Google Chat', error);
        }
    }

    async testConnection() {
        if (!this.webhookUrl) {
            throw new Error('Google Chat webhook URL not configured');
        }

        try {
            const testMessage = {
                text: `🧪 Test message từ Financial Data Collector\nThời gian: ${new Date().toLocaleString('vi-VN')}`
            };

            const response = await axios.post(this.webhookUrl, testMessage, {
                headers: { 'Content-Type': 'application/json' },
                timeout: 10000
            });

            logger.info('Google Chat test message sent successfully');
            return { success: true, response: response.data };
        } catch (error) {
            logger.error('Google Chat test failed', error);
            throw error;
        }
    }

    splitDescription(description, maxLength) {
        if (description.length <= maxLength) {
            return [description];
        }

        const parts = [];
        const lines = description.split('\n');
        let currentPart = '';

        lines.forEach(line => {
            if ((currentPart + '\n' + line).length <= maxLength) {
                currentPart += (currentPart ? '\n' : '') + line;
            } else {
                if (currentPart) {
                    parts.push(currentPart);
                    currentPart = line;
                } else {
                    // Line is too long, split by words
                    const words = line.split(' ');
                    let currentLine = '';
                    
                    words.forEach(word => {
                        if ((currentLine + ' ' + word).length <= maxLength) {
                            currentLine += (currentLine ? ' ' : '') + word;
                        } else {
                            if (currentLine) {
                                parts.push(currentLine);
                                currentLine = word;
                            } else {
                                // Single word is too long, truncate
                                parts.push(word.substring(0, maxLength - 3) + '...');
                            }
                        }
                    });
                    
                    if (currentLine) {
                        currentPart = currentLine;
                    }
                }
            }
        });

        if (currentPart) {
            parts.push(currentPart);
        }

        return parts;
    }
}

module.exports = GoogleChatService;