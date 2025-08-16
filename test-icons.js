/**
 * Test Icon URLs for Google Chat
 */

const axios = require('axios');

const iconUrls = [
    // Main icons
    { name: 'Header Computer', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4bb.svg' },
    { name: 'Trending Up', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4c8.svg' },
    { name: 'Data Chart', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4ca.svg' },
    { name: 'Brain', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f9e0.svg' },
    
    // Source icons
    { name: 'Reddit Speech', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4ac.svg' },
    { name: 'HackerNews Paper', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4f0.svg' },
    { name: 'GitHub Laptop', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4bb.svg' },
    { name: 'TechCrunch Satellite', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f4e1.svg' },
    { name: 'Default Globe', url: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f310.svg' }
];

async function testIconUrls() {
    console.log('🔍 Testing icon URLs...\n');
    
    for (const icon of iconUrls) {
        try {
            const response = await axios.get(icon.url, { timeout: 5000 });
            console.log(`✅ ${icon.name}: ${response.status} - ${icon.url}`);
        } catch (error) {
            console.log(`❌ ${icon.name}: ${error.response?.status || 'FAILED'} - ${icon.url}`);
            console.log(`   Error: ${error.message}`);
        }
    }
    
    console.log('\n🔍 Testing alternative icon sources...\n');
    
    // Test alternative sources
    const alternatives = [
        { name: 'Emoji API Computer', url: 'https://emojiapi.dev/api/v1/laptop_computer/128.png' },
        { name: 'OpenMoji Computer', url: 'https://cdn.jsdelivr.net/npm/@svgmoji/openmoji@2.0.0/svg/1F4BB.svg' },
        { name: 'Noto Emoji Computer', url: 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f4bb/512.webp' }
    ];
    
    for (const icon of alternatives) {
        try {
            const response = await axios.get(icon.url, { timeout: 5000 });
            console.log(`✅ ${icon.name}: ${response.status} - ${icon.url}`);
        } catch (error) {
            console.log(`❌ ${icon.name}: ${error.response?.status || 'FAILED'} - ${icon.url}`);
        }
    }
}

testIconUrls();