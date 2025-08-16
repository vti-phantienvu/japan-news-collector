/**
 * Test PNG Icon URLs
 */

const axios = require('axios');

const pngIconUrls = [
    // Main icons
    { name: 'Header Computer', url: 'https://em-content.zobj.net/thumbs/120/twitter/348/laptop_1f4bb.png' },
    { name: 'Trending Up', url: 'https://em-content.zobj.net/thumbs/120/twitter/348/chart-increasing_1f4c8.png' },
    { name: 'Data Chart', url: 'https://em-content.zobj.net/thumbs/120/twitter/348/bar-chart_1f4ca.png' },
    { name: 'Brain', url: 'https://em-content.zobj.net/thumbs/120/twitter/348/brain_1f9e0.png' },
    
    // Source icons
    { name: 'Reddit Speech', url: 'https://em-content.zobj.net/thumbs/120/twitter/348/speech-balloon_1f4ac.png' },
    { name: 'HackerNews Paper', url: 'https://em-content.zobj.net/thumbs/120/twitter/348/newspaper_1f4f0.png' },
    { name: 'GitHub Laptop', url: 'https://em-content.zobj.net/thumbs/120/twitter/348/laptop_1f4bb.png' },
    { name: 'TechCrunch Satellite', url: 'https://em-content.zobj.net/thumbs/120/twitter/348/satellite-antenna_1f4e1.png' },
    { name: 'Default Globe', url: 'https://em-content.zobj.net/thumbs/120/twitter/348/globe-with-meridians_1f310.png' }
];

async function testPngIcons() {
    console.log('🔍 Testing PNG icon URLs...\n');
    
    for (const icon of pngIconUrls) {
        try {
            const response = await axios.get(icon.url, { timeout: 5000 });
            console.log(`✅ ${icon.name}: ${response.status} - ${icon.url}`);
        } catch (error) {
            console.log(`❌ ${icon.name}: ${error.response?.status || 'FAILED'} - ${icon.url}`);
            console.log(`   Error: ${error.message}`);
        }
    }
}

testPngIcons();