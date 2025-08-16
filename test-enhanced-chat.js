/**
 * Direct Test for Enhanced Google Chat with Real Trend Data
 */

const axios = require('axios');
const TrendCollectionService = require('./src/services/TrendCollectionService');

const webhookUrl = 'https://chat.googleapis.com/v1/spaces/AAQAMaXZD68/messages?key=AIzaSyDdI0hCZtE6vySjMm-WEfRq3CPzqKqqsHI&token=1nnTIXfNrK-AafwY2_bg6zsccNirpAsWGOr94ew28F4';

async function createEnhancedTrendCards(trendData) {
    const cards = [];
    
    // Summary card
    const currentTime = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    const greeting = getTimeBasedGreeting();
    
    cards.push({
        cardId: 'trend_summary',
        card: {
            header: {
                title: "💻 Báo Cáo Xu Hướng Công Nghệ",
                subtitle: `${greeting} - ${currentTime}`,
                imageUrl: "https://em-content.zobj.net/thumbs/120/twitter/348/laptop_1f4bb.png"
            },
            sections: [{
                widgets: [{
                    decoratedText: {
                        topLabel: "Tổng quan",
                        text: `${trendData.summary.totalTrends} xu hướng công nghệ hot nhất trong 24h`,
                        startIcon: {
                            iconUrl: "https://em-content.zobj.net/thumbs/120/twitter/348/chart-increasing_1f4c8.png"
                        }
                    }
                }, {
                    decoratedText: {
                        topLabel: "Nguồn dữ liệu", 
                        text: `${trendData.summary.sourcesUsed} nguồn: Reddit, HackerNews, GitHub, TechCrunch`,
                        startIcon: {
                            iconUrl: "https://em-content.zobj.net/thumbs/120/twitter/348/bar-chart_1f4ca.png"
                        }
                    }
                }]
            }]
        }
    });

    // Individual trend cards with enhancements
    trendData.trends.forEach((trend, index) => {
        const rankEmojis = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
        const emoji = rankEmojis[index] || '🔹';
        
        const widgets = [{
            decoratedText: {
                topLabel: `Top ${index + 1}`,
                text: `${trend.keyword}`,
                bottomLabel: `Điểm số: ${trend.relevanceScore} | Xuất hiện: ${trend.count} lần`,
                startIcon: {
                    iconUrl: "https://em-content.zobj.net/thumbs/120/twitter/348/brain_1f9e0.png"
                }
            }
        }];

        // Add description if available
        if (trend.description) {
            widgets.push({
                decoratedText: {
                    topLabel: "📝 Tóm tắt",
                    text: trend.description,
                    wrapText: true
                }
            });
        }

        // Add top articles with clickable links
        if (trend.topArticles && trend.topArticles.length > 0) {
            widgets.push({
                decoratedText: {
                    topLabel: "🔗 Bài viết nổi bật",
                    text: "Nhấp để đọc chi tiết:",
                    wrapText: true
                }
            });
            
            trend.topArticles.slice(0, 3).forEach((article, artIndex) => {
                const widget = {
                    decoratedText: {
                        text: `${artIndex + 1}. ${article.title}`,
                        bottomLabel: `Nguồn: ${getSourceEmoji(article.source)} ${article.source}`,
                        wrapText: true
                    }
                };

                // Add clickable button if URL is available
                if (article.url && article.url !== '#') {
                    widget.decoratedText.button = {
                        text: "Đọc thêm",
                        onClick: {
                            openLink: {
                                url: article.url
                            }
                        }
                    };
                }
                
                widgets.push(widget);
            });
        }

        cards.push({
            cardId: `trend_${index}`,
            card: {
                header: {
                    title: `${emoji} ${trend.keyword}`,
                    subtitle: `Xu hướng #${index + 1}`
                },
                sections: [{
                    widgets: widgets
                }]
            }
        });
    });

    return cards;
}

function getTimeBasedGreeting() {
    const hour = new Date().getHours();
    if (hour >= 9 && hour < 12) return 'Chào buổi sáng! ☀️';
    if (hour >= 12 && hour < 18) return 'Chào buổi chiều! 🌤️';
    if (hour >= 18 && hour < 22) return 'Chào buổi tối! 🌆';
    return 'Chúc bạn ngủ ngon! 🌙';
}

function getSourceEmoji(source) {
    const emojis = {
        'reddit': '💬',      // Speech bubble - colorful
        'hackernews': '📰',   // Newspaper
        'github': '💻',       // Laptop
        'techcrunch': '📡',   // Satellite
        'newsapi': '📰'       // Newspaper
    };
    return emojis[source.toLowerCase()] || '🌐';
}

async function testEnhancedTrendReport() {
    try {
        console.log('🚀 Testing Enhanced Trend Report with Descriptions and Links...\n');
        
        // Collect trend data
        console.log('📊 Collecting trend data...');
        const trendService = new TrendCollectionService();
        const trendData = await trendService.collectAllTrends();
        
        console.log('✅ Trend data collected:');
        console.log(`- Trends: ${trendData.summary.totalTrends}`);
        console.log(`- Duration: ${trendData.duration}ms\n`);
        
        // Show sample of enhanced data
        if (trendData.trends[0]) {
            const sample = trendData.trends[0];
            console.log('📝 Sample enhanced trend:');
            console.log(`- Keyword: ${sample.keyword}`);
            console.log(`- Description: ${sample.description}`);
            console.log(`- Articles: ${sample.topArticles?.length || 0}`);
            if (sample.topArticles && sample.topArticles[0]) {
                console.log(`- First link: ${sample.topArticles[0].url}\n`);
            }
        }
        
        // Create enhanced cards
        console.log('📤 Creating enhanced Google Chat cards...');
        const cards = await createEnhancedTrendCards(trendData);
        
        const message = {
            cardsV2: cards
        };
        
        // Send to Google Chat
        console.log('📨 Sending enhanced report to Google Chat...');
        const response = await axios.post(webhookUrl, message, {
            headers: {
                'Content-Type': 'application/json'
            },
            timeout: 15000
        });
        
        console.log('✅ Enhanced report sent successfully!');
        console.log(`- Response: ${response.status} ${response.statusText}`);
        console.log(`- Cards sent: ${cards.length}`);
        console.log(`- Features: Descriptions ✓, Article links ✓, Clickable buttons ✓\n`);
        
        console.log('🎉 Test completed! Check Google Chat for the enhanced report.');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        }
    }
}

testEnhancedTrendReport();