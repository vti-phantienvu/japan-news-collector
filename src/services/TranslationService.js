/**
 * Translation Service
 * 
 * Translates content to Vietnamese using free translation APIs
 */

const axios = require('axios');
const logger = require('../utils/logger');

class TranslationService {
    constructor() {
        this.rateLimiter = {
            requests: [],
            limit: 50 // requests per minute
        };
    }

    async checkRateLimit() {
        const now = Date.now();
        const oneMinuteAgo = now - 60000;
        
        this.rateLimiter.requests = this.rateLimiter.requests.filter(time => time > oneMinuteAgo);
        
        if (this.rateLimiter.requests.length >= this.rateLimiter.limit) {
            const waitTime = this.rateLimiter.requests[0] - oneMinuteAgo;
            logger.warn(`Translation rate limit reached, waiting ${waitTime}ms`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
            return this.checkRateLimit();
        }
        
        this.rateLimiter.requests.push(now);
        return true;
    }

    async translateToVietnamese(text) {
        if (!text || typeof text !== 'string') {
            return text;
        }

        try {
            await this.checkRateLimit();
            
            // Use MyMemory Translation API (free)
            const response = await axios.get('https://api.mymemory.translated.net/get', {
                params: {
                    q: text,
                    langpair: 'en|vi'
                },
                timeout: 10000
            });

            if (response.data && response.data.responseStatus === 200) {
                return response.data.responseData.translatedText;
            } else {
                logger.warn('Translation API returned error, using fallback');
                return this.fallbackTranslation(text);
            }
        } catch (error) {
            logger.warn('Translation failed, using fallback:', error.message);
            return this.fallbackTranslation(text);
        }
    }

    fallbackTranslation(text) {
        // Simple keyword-based translation for common AI/Tech terms
        const translations = {
            'artificial intelligence': 'trí tuệ nhân tạo',
            'machine learning': 'học máy',
            'deep learning': 'học sâu',
            'neural network': 'mạng neural',
            'chatgpt': 'ChatGPT',
            'openai': 'OpenAI',
            'computer vision': 'thị giác máy tính',
            'natural language processing': 'xử lý ngôn ngữ tự nhiên',
            'nlp': 'NLP',
            'automation': 'tự động hóa',
            'robotics': 'robot học',
            'data science': 'khoa học dữ liệu',
            'algorithm': 'thuật toán',
            'programming': 'lập trình',
            'software': 'phần mềm',
            'technology': 'công nghệ',
            'innovation': 'đổi mới',
            'startup': 'startup',
            'tech news': 'tin tức công nghệ',
            'breakthrough': 'đột phá',
            'development': 'phát triển',
            'research': 'nghiên cứu',
            'trending': 'xu hướng',
            'popular': 'phổ biến',
            'latest': 'mới nhất',
            'update': 'cập nhật',
            'release': 'phát hành',
            'feature': 'tính năng',
            'tools': 'công cụ',
            'platform': 'nền tảng',
            'framework': 'framework',
            'library': 'thư viện',
            'api': 'API',
            'cloud computing': 'điện toán đám mây',
            'blockchain': 'chuỗi khối',
            'cryptocurrency': 'tiền điện tử',
            'web development': 'phát triển web',
            'mobile app': 'ứng dụng di động',
            'github': 'GitHub',
            'repository': 'kho lưu trữ',
            'open source': 'mã nguồn mở'
        };

        let translatedText = text.toLowerCase();
        
        // Replace known terms
        Object.entries(translations).forEach(([english, vietnamese]) => {
            const regex = new RegExp(`\\b${english.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
            translatedText = translatedText.replace(regex, vietnamese);
        });

        // Capitalize first letter
        return translatedText.charAt(0).toUpperCase() + translatedText.slice(1);
    }

    async translateTrendData(trendData) {
        logger.info('Translating trend data to Vietnamese');

        try {
            const translatedTrends = await Promise.all(
                trendData.trends.map(async (trend) => {
                    const translatedSampleItems = await Promise.all(
                        trend.sampleItems.map(async (item) => ({
                            ...item,
                            title: await this.translateToVietnamese(item.title),
                            description: item.description ? await this.translateToVietnamese(item.description) : item.description
                        }))
                    );

                    return {
                        ...trend,
                        keyword: await this.translateToVietnamese(trend.keyword),
                        sampleItems: translatedSampleItems
                    };
                })
            );

            return {
                ...trendData,
                trends: translatedTrends
            };
        } catch (error) {
            logger.error('Failed to translate trend data:', error);
            return trendData; // Return original data if translation fails
        }
    }

    async translateText(text) {
        if (!text) return text;
        
        try {
            // Split long text into chunks to avoid API limits
            const chunks = this.splitIntoChunks(text, 500);
            const translatedChunks = await Promise.all(
                chunks.map(chunk => this.translateToVietnamese(chunk))
            );
            
            return translatedChunks.join(' ');
        } catch (error) {
            logger.error('Text translation failed:', error);
            return this.fallbackTranslation(text);
        }
    }

    splitIntoChunks(text, maxLength) {
        if (text.length <= maxLength) {
            return [text];
        }

        const chunks = [];
        let currentChunk = '';
        const sentences = text.split('. ');

        sentences.forEach(sentence => {
            if ((currentChunk + sentence).length <= maxLength) {
                currentChunk += (currentChunk ? '. ' : '') + sentence;
            } else {
                if (currentChunk) {
                    chunks.push(currentChunk);
                }
                currentChunk = sentence;
            }
        });

        if (currentChunk) {
            chunks.push(currentChunk);
        }

        return chunks;
    }

    getVietnameseDateTime() {
        return new Date().toLocaleString('vi-VN', {
            timeZone: 'Asia/Ho_Chi_Minh',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            weekday: 'long'
        });
    }

    getFormattedDateTime() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hour = String(now.getHours()).padStart(2, '0');
        const minute = String(now.getMinutes()).padStart(2, '0');
        
        return `${year}/${month}/${day} ${hour}:${minute}`;
    }

    getVietnameseTimeOfDay() {
        const hour = new Date().getHours();
        if (hour >= 5 && hour < 12) return 'Buổi sáng';
        if (hour >= 12 && hour < 18) return 'Buổi chiều';
        if (hour >= 18 && hour < 22) return 'Buổi tối';
        return 'Đêm';
    }

    async getWeatherGreeting() {
        try {
            // Get real Tokyo weather using free OpenWeatherMap API
            const response = await axios.get('https://api.openweathermap.org/data/2.5/weather', {
                params: {
                    q: 'Tokyo,JP',
                    appid: process.env.OPENWEATHER_API_KEY || 'demo',
                    units: 'metric',
                    lang: 'en'
                },
                timeout: 5000
            });

            if (response.data && response.data.main && response.data.weather) {
                const temp = Math.round(response.data.main.temp);
                const weatherMain = response.data.weather[0].main.toLowerCase();
                const description = response.data.weather[0].description;
                
                // Map weather conditions to Vietnamese
                const weatherMapping = {
                    'clear': { condition: 'nắng đẹp', emoji: '☀️' },
                    'clouds': { condition: 'có mây', emoji: '☁️' },
                    'rain': { condition: 'mưa', emoji: '🌧️' },
                    'drizzle': { condition: 'mưa phùn', emoji: '🌦️' },
                    'thunderstorm': { condition: 'giông bão', emoji: '⛈️' },
                    'snow': { condition: 'tuyết', emoji: '❄️' },
                    'mist': { condition: 'sương mù', emoji: '🌫️' },
                    'fog': { condition: 'sương mù', emoji: '🌫️' },
                    'haze': { condition: 'sương mù', emoji: '🌫️' }
                };

                const weather = weatherMapping[weatherMain] || { condition: 'dễ chịu', emoji: '🌤️' };
                
                logger.info(`Tokyo weather: ${temp}°C, ${description}`);
                
                return {
                    condition: weather.condition,
                    emoji: weather.emoji,
                    temp: `${temp}°C`,
                    city: 'Tokyo'
                };
            } else {
                throw new Error('Invalid weather API response');
            }
        } catch (error) {
            logger.warn('Failed to get Tokyo weather data, using fallback:', error.message);
            
            // Fallback with realistic Tokyo weather based on season
            const now = new Date();
            const month = now.getMonth() + 1; // 1-12
            
            let fallbackWeather;
            if (month >= 6 && month <= 8) {
                // Summer: Hot and humid
                fallbackWeather = { condition: 'nắng nóng', emoji: '☀️', temp: '32°C' };
            } else if (month >= 12 || month <= 2) {
                // Winter: Cool and dry
                fallbackWeather = { condition: 'se lạnh', emoji: '🌤️', temp: '8°C' };
            } else if (month >= 3 && month <= 5) {
                // Spring: Mild and pleasant
                fallbackWeather = { condition: 'dễ chịu', emoji: '🌸', temp: '18°C' };
            } else {
                // Fall: Cool and comfortable
                fallbackWeather = { condition: 'mát mẻ', emoji: '🍂', temp: '22°C' };
            }
            
            return {
                condition: fallbackWeather.condition,
                emoji: fallbackWeather.emoji,
                temp: fallbackWeather.temp,
                city: 'Tokyo'
            };
        }
    }

    async getFriendlyGreeting() {
        const hour = new Date().getHours();
        const dateTime = this.getFormattedDateTime();
        const weather = await this.getWeatherGreeting();
        
        let greeting = '';
        if (hour >= 5 && hour < 12) {
            greeting = `Chào buổi sáng! ${weather.emoji}`;
        } else if (hour >= 12 && hour < 18) {
            greeting = `Chào buổi chiều! ${weather.emoji}`;
        } else if (hour >= 18 && hour < 22) {
            greeting = `Chào buổi tối! ${weather.emoji}`;
        } else {
            greeting = `Chào đêm khuya! 🌙`;
        }
        
        const location = weather.city ? ` tại ${weather.city}` : '';
        return `${greeting} Hôm nay thời tiết${location} ${weather.condition} (${weather.temp}) - ${dateTime}`;
    }
}

module.exports = TranslationService;