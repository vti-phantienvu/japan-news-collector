/**
 * Trend Collection Service
 * 
 * Orchestrates AI/Tech trend collection with translation to Vietnamese
 */

const TrendCollector = require('../collectors/TrendCollector');
const TranslationService = require('./TranslationService');
const logger = require('../utils/logger');
const config = require('../config/config');

class TrendCollectionService {
    constructor() {
        this.trendCollector = new TrendCollector();
        this.translationService = new TranslationService();
        this.isCollecting = false;
        this.lastCollectionTime = null;
        this.collectionStats = {
            totalCollections: 0,
            successfulCollections: 0,
            failedCollections: 0,
            averageDuration: 0,
            lastError: null
        };
    }

    async collectAllTrends(options = {}) {
        if (this.isCollecting) {
            logger.warn('Trend collection already in progress, skipping');
            return { status: 'skipped', reason: 'Collection already in progress' };
        }

        this.isCollecting = true;
        const startTime = Date.now();
        const timer = logger.time('TrendCollection-Full');

        try {
            logger.collection('Starting comprehensive trend collection');

            const results = {
                timestamp: new Date().toISOString(),
                duration: 0,
                trends: [],
                sources: {},
                summary: {
                    totalTrends: 0,
                    sourcesUsed: 0,
                    errors: 0
                },
                errors: []
            };

            // Collect trend data
            const trendData = await this.trendCollector.collectTrendingTopics();
            
            // Translate to Vietnamese
            logger.info('Translating trend data to Vietnamese');
            const translatedData = await this.translationService.translateTrendData(trendData);
            
            // Update results
            results.trends = translatedData.trends;
            results.sources = translatedData.sources;
            results.errors = translatedData.errors || [];
            
            // Update summary
            results.summary.totalTrends = results.trends.length;
            results.summary.sourcesUsed = Object.keys(results.sources).length;
            results.summary.errors = results.errors.length;

            // Calculate duration
            const endTime = Date.now();
            results.duration = endTime - startTime;

            // Update statistics
            this.updateCollectionStats(results, true);
            this.lastCollectionTime = new Date().toISOString();

            timer.end();
            logger.collection('Trend collection completed successfully', {
                collectionId: this.generateCollectionId(),
                duration: `${results.duration}ms`,
                totalTrends: results.summary.totalTrends,
                sourcesUsed: results.summary.sourcesUsed,
                errors: results.summary.errors
            });

            return results;

        } catch (error) {
            this.updateCollectionStats(null, false, error);
            timer.end();
            logger.error('Trend collection failed', error);
            throw error;
        } finally {
            this.isCollecting = false;
        }
    }

    async collectTrendsWithRetry(retryCount = 0) {
        const maxRetries = config.collection?.maxRetries || 3;
        
        try {
            return await this.collectAllTrends();
        } catch (error) {
            if (retryCount < maxRetries) {
                const retryDelay = Math.pow(2, retryCount) * 1000; // Exponential backoff
                logger.warn(`Trend collection failed, retrying in ${retryDelay}ms (attempt ${retryCount + 1}/${maxRetries})`);
                
                await new Promise(resolve => setTimeout(resolve, retryDelay));
                return this.collectTrendsWithRetry(retryCount + 1);
            } else {
                throw error;
            }
        }
    }

    updateCollectionStats(results, success, error = null) {
        this.collectionStats.totalCollections++;
        
        if (success) {
            this.collectionStats.successfulCollections++;
            
            // Update average duration
            if (results && results.duration) {
                const currentAvg = this.collectionStats.averageDuration;
                const totalSuccessful = this.collectionStats.successfulCollections;
                this.collectionStats.averageDuration = 
                    (currentAvg * (totalSuccessful - 1) + results.duration) / totalSuccessful;
            }
        } else {
            this.collectionStats.failedCollections++;
            this.collectionStats.lastError = {
                message: error?.message || 'Unknown error',
                timestamp: new Date().toISOString()
            };
        }
    }

    generateCollectionId() {
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 15);
        return `trend_${timestamp}_${random}`;
    }

    getCollectionStats() {
        const successRate = this.collectionStats.totalCollections > 0 
            ? (this.collectionStats.successfulCollections / this.collectionStats.totalCollections * 100).toFixed(2)
            : 0;

        return {
            ...this.collectionStats,
            successRate: `${successRate}%`,
            lastCollectionTime: this.lastCollectionTime,
            isCurrentlyCollecting: this.isCollecting
        };
    }

    async validateTrendData(trendData) {
        const validation = {
            isValid: true,
            errors: [],
            warnings: []
        };

        try {
            // Check if we have trends
            if (!trendData.trends || !Array.isArray(trendData.trends)) {
                validation.isValid = false;
                validation.errors.push('No trends array found');
                return validation;
            }

            // Validate each trend
            trendData.trends.forEach((trend, index) => {
                if (!trend.keyword || typeof trend.keyword !== 'string') {
                    validation.errors.push(`Trend ${index}: Missing or invalid keyword`);
                }

                if (typeof trend.relevanceScore !== 'number' || trend.relevanceScore < 0) {
                    validation.errors.push(`Trend ${index}: Invalid relevance score`);
                }

                if (!trend.sources || !Array.isArray(trend.sources)) {
                    validation.warnings.push(`Trend ${index}: No sources information`);
                }

                if (!trend.sampleItems || !Array.isArray(trend.sampleItems)) {
                    validation.warnings.push(`Trend ${index}: No sample items`);
                }
            });

            // Check sources
            if (!trendData.sources || typeof trendData.sources !== 'object') {
                validation.warnings.push('No source data available');
            }

            if (validation.errors.length > 0) {
                validation.isValid = false;
            }

            logger.info('Trend data validation completed', {
                isValid: validation.isValid,
                errors: validation.errors.length,
                warnings: validation.warnings.length
            });

        } catch (error) {
            validation.isValid = false;
            validation.errors.push(`Validation error: ${error.message}`);
            logger.error('Trend data validation failed', error);
        }

        return validation;
    }

    getTimeBasedGreeting() {
        const hour = new Date().getHours();
        if (hour >= 9 && hour < 12) return 'Chào buổi sáng! ☀️';
        if (hour >= 12 && hour < 18) return 'Chào buổi chiều! 🌤️';
        if (hour >= 18 && hour < 22) return 'Chào buổi tối! 🌆';
        return 'Chúc bạn ngủ ngon! 🌙';
    }

    getScheduleInfo() {
        const now = new Date();
        const vietnamTime = new Date(now.toLocaleString("en-US", {timeZone: "Asia/Ho_Chi_Minh"}));
        
        return {
            currentTime: vietnamTime.toLocaleString('vi-VN'),
            hour: vietnamTime.getHours(),
            isScheduledTime: vietnamTime.getHours() === 9 || vietnamTime.getHours() === 21,
            nextSchedule: vietnamTime.getHours() < 9 ? '9:00 sáng' : 
                         vietnamTime.getHours() < 21 ? '9:00 tối' : '9:00 sáng mai'
        };
    }
}

module.exports = TrendCollectionService;