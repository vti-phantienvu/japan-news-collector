/**
 * Simple Google Chat Test Script
 */

const axios = require('axios');

const webhookUrl = 'https://chat.googleapis.com/v1/spaces/AAQAMaXZD68/messages?key=AIzaSyDdI0hCZtE6vySjMm-WEfRq3CPzqKqqsHI&token=1nnTIXfNrK-AafwY2_bg6zsccNirpAsWGOr94ew28F4';

async function testGoogleChat() {
    try {
        console.log('Testing Google Chat webhook...');
        
        const testMessage = {
            text: `🧪 Test message từ AI/Tech Trend Collector\nThời gian: ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`
        };

        console.log('Sending message:', testMessage);

        const response = await axios.post(webhookUrl, testMessage, {
            headers: {
                'Content-Type': 'application/json'
            },
            timeout: 15000
        });

        console.log('✅ Success! Response:', response.status, response.statusText);
        console.log('Response data:', response.data);
        
    } catch (error) {
        console.error('❌ Error sending to Google Chat:');
        console.error('Status:', error.response?.status);
        console.error('Status Text:', error.response?.statusText);
        console.error('Error Message:', error.message);
        console.error('Response Data:', error.response?.data);
    }
}

async function testTrendReport() {
    try {
        console.log('\n🤖 Testing AI/Tech Trend Report...');
        
        const trendMessage = {
            cardsV2: [{
                cardId: 'test_trend_report',
                card: {
                    header: {
                        title: "🤖 Báo Cáo Xu Hướng AI & Công Nghệ [TEST]",
                        subtitle: `Buổi chiều - ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`,
                        imageUrl: "https://img.icons8.com/fluency/96/000000/artificial-intelligence.png"
                    },
                    sections: [{
                        widgets: [{
                            decoratedText: {
                                topLabel: "Tổng quan",
                                text: "5 xu hướng hot nhất trong 24h",
                                startIcon: {
                                    iconUrl: "https://img.icons8.com/fluency/48/000000/trending-up.png"
                                }
                            }
                        }, {
                            decoratedText: {
                                topLabel: "Nguồn dữ liệu", 
                                text: "4 nguồn: Reddit, HackerNews, GitHub, NewsAPI",
                                startIcon: {
                                    iconUrl: "https://img.icons8.com/fluency/48/000000/data-source.png"
                                }
                            }
                        }]
                    }]
                }
            }, {
                cardId: 'test_trend_1',
                card: {
                    header: {
                        title: "🥇 Machine Learning",
                        subtitle: "Xu hướng #1"
                    },
                    sections: [{
                        widgets: [{
                            decoratedText: {
                                topLabel: "Top 1",
                                text: "Machine Learning",
                                bottomLabel: "Điểm số: 150 | Xuất hiện: 25 lần",
                                startIcon: {
                                    iconUrl: "https://img.icons8.com/fluency/48/000000/brain.png"
                                }
                            }
                        }, {
                            decoratedText: {
                                text: "📰 New breakthrough in machine learning algorithms",
                                bottomLabel: "Nguồn: Hacker News",
                                wrapText: true
                            }
                        }, {
                            decoratedText: {
                                text: "📰 Microsoft releases new ML framework",
                                bottomLabel: "Nguồn: GitHub",
                                wrapText: true
                            }
                        }]
                    }]
                }
            }]
        };

        console.log('Sending trend report...');

        const response = await axios.post(webhookUrl, trendMessage, {
            headers: {
                'Content-Type': 'application/json'
            },
            timeout: 15000
        });

        console.log('✅ Trend report sent successfully!');
        console.log('Response:', response.status, response.statusText);
        
    } catch (error) {
        console.error('❌ Error sending trend report:');
        console.error('Status:', error.response?.status);
        console.error('Error Message:', error.message);
        console.error('Response Data:', error.response?.data);
    }
}

// Run tests
async function runTests() {
    console.log('🚀 Starting Google Chat Tests...\n');
    
    await testGoogleChat();
    await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
    await testTrendReport();
    
    console.log('\n✨ Tests completed!');
}

runTests();