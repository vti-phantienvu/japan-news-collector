/**
 * Test Script for Enhanced Trend Collection with Descriptions and Links
 */

const TrendCollectionService = require('./src/services/TrendCollectionService');
const GoogleChatService = require('./src/services/GoogleChatService');
const logger = require('./src/utils/logger');

async function testEnhancedTrendCollection() {
    try {
        console.log('🚀 Testing Enhanced Trend Collection with Descriptions and Links...\n');
        
        // Initialize services
        const trendService = new TrendCollectionService();
        const googleChatService = new GoogleChatService();
        
        console.log('📊 Collecting AI/Tech trends...');
        const trendData = await trendService.collectAllTrends();
        
        console.log('✅ Trend collection completed:');
        console.log(`- Total trends: ${trendData.summary.totalTrends}`);
        console.log(`- Sources used: ${trendData.summary.sourcesUsed}`);
        console.log(`- Duration: ${trendData.duration}ms\n`);
        
        // Display sample trend data
        if (trendData.trends.length > 0) {
            const sampleTrend = trendData.trends[0];
            console.log('📝 Sample trend with description:');
            console.log(`- Keyword: ${sampleTrend.keyword}`);
            console.log(`- Description: ${sampleTrend.description}`);
            console.log(`- Top articles: ${sampleTrend.topArticles?.length || 0}`);
            if (sampleTrend.topArticles && sampleTrend.topArticles.length > 0) {
                console.log(`- First article: ${sampleTrend.topArticles[0].title}`);
                console.log(`- Article URL: ${sampleTrend.topArticles[0].url}\n`);
            }
        }
        
        console.log('📤 Sending enhanced report to Google Chat...');
        const result = await googleChatService.sendTechTrendReport(trendData);
        
        console.log('✅ Enhanced trend report sent successfully!');
        console.log(`- Cards sent: ${result.cardCount || 'unknown'}`);
        console.log(`- Trends included: ${result.trendCount || trendData.summary.totalTrends}`);
        console.log(`- Response: ${result.status || 'success'}\n`);
        
        console.log('🎉 Test completed successfully!');
        console.log('Check your Google Chat for the enhanced report with descriptions and links.');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
        console.error(error.stack);
    }
}

// Run the test
testEnhancedTrendCollection();