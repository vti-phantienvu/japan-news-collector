#!/usr/bin/env node

/**
 * Test script to collect trends and send a message
 */

// Load environment variables
require('dotenv').config();

const TrendCollector = require('./src/collectors/TrendCollector');
const GoogleChatService = require('./src/services/GoogleChatService');
const logger = require('./src/utils/logger');

async function testTrendMessage() {
    try {
        logger.info('Starting trend collection test...');
        
        // Initialize services
        const trendCollector = new TrendCollector();
        const chatService = new GoogleChatService();
        
        // Collect trends
        logger.info('Collecting trending topics...');
        const trendData = await trendCollector.collectTrendingTopics();
        
        if (trendData.trends.length === 0) {
            logger.warn('No trends found');
            return;
        }
        
        logger.info(`Found ${trendData.trends.length} trends`);
        
        // Send report to Google Chat
        logger.info('Sending trend report...');
        await chatService.sendTechTrendReport(trendData);
        
        logger.info('Test completed successfully!');
        
    } catch (error) {
        logger.error('Test failed:', error);
        process.exit(1);
    }
}

// Run the test
if (require.main === module) {
    testTrendMessage();
}

module.exports = testTrendMessage;