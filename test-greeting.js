#!/usr/bin/env node

/**
 * Test the new friendly greeting format
 */

require('dotenv').config();
const TranslationService = require('./src/services/TranslationService');

async function testGreeting() {
    const translator = new TranslationService();
    
    console.log('🌟 Testing new friendly greeting format:');
    console.log('================================================');
    
    const greeting = await translator.getFriendlyGreeting();
    console.log('Greeting:', greeting);
    
    console.log('\n📅 Date/Time format:', translator.getFormattedDateTime());
    console.log('🌤️  Weather info: Included in greeting');
    console.log('💬 Style: Friendly and gentle Vietnamese');
}

testGreeting().catch(console.error);