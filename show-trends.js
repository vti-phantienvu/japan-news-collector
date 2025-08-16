#!/usr/bin/env node

/**
 * Show collected trends (for testing the format changes)
 */

const TrendCollector = require('./src/collectors/TrendCollector');

async function showTrends() {
    const trendCollector = new TrendCollector();
    const trendData = await trendCollector.collectTrendingTopics();
    
    console.log('\n🔥 TOP TRENDING TOPICS:');
    console.log('='.repeat(50));
    
    trendData.trends.forEach((trend, index) => {
        console.log(`\n${index + 1}. ${trend.keyword.toUpperCase()}`);
        console.log(`Score: ${trend.relevanceScore} | Sources: ${trend.sources.join(', ')}`);
        console.log('---');
        console.log(trend.description);
        console.log('='.repeat(50));
    });
}

showTrends().catch(console.error);