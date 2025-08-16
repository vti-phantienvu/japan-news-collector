#!/usr/bin/env node

/**
 * Financial Data Collection System - Main Entry Point
 * 
 * Production-ready real-time financial data collection and reporting system
 * with multi-source API integration, automated email reports, and robust error handling.
 */

require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cron = require('node-cron');

const logger = require('./utils/logger');
const config = require('./config/config');
const TrendCollectionService = require('./services/TrendCollectionService');
const GoogleChatService = require('./services/GoogleChatService');
const HealthMonitor = require('./services/HealthMonitor');
const QueueManager = require('./services/QueueManager');
const AlertService = require('./services/AlertService');
const SmartScheduler = require('./services/SmartScheduler');

class TrendCollector {
    constructor() {
        this.app = express();
        this.trendCollectionService = new TrendCollectionService();
        this.googleChatService = new GoogleChatService();
        this.healthMonitor = new HealthMonitor();
        this.queueManager = new QueueManager();
        this.alertService = new AlertService();
        this.smartScheduler = new SmartScheduler(this.trendCollectionService, this.googleChatService);
        this.isRunning = false;
        this.collectionJob = null;
        this.healthCheckJob = null;
        this.smartMode = process.env.RAILWAY_SMART_MODE === 'true';
    }

    async initialize() {
        try {
            logger.info('Initializing AI/Tech Trend Collection System...');

            // Setup Express middleware
            this.setupMiddleware();
            this.setupRoutes();

            // Initialize services
            await this.queueManager.initialize();
            await this.healthMonitor.initialize();
            await this.alertService.initialize();

            // Setup scheduled jobs or smart scheduler
            if (this.smartMode) {
                logger.info('🧠 Smart Mode enabled - Railway optimization');
                this.smartScheduler.start();
            } else {
                this.setupScheduledJobs();
                this.startHealthMonitoring();
            }

            logger.info('Financial Data Collection System initialized successfully');
            return true;
        } catch (error) {
            logger.error('Failed to initialize system:', error);
            throw error;
        }
    }

    setupMiddleware() {
        this.app.use(helmet());
        this.app.use(cors());
        this.app.use(express.json({ limit: '10mb' }));
        this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));
    }

    setupRoutes() {
        // Health check endpoint
        this.app.get('/health', async (req, res) => {
            try {
                const health = await this.healthMonitor.getSystemHealth();
                const statusCode = health.status === 'healthy' ? 200 : 503;
                res.status(statusCode).json(health);
            } catch (error) {
                logger.error('Health check failed:', error);
                res.status(503).json({
                    status: 'error',
                    message: 'Health check failed',
                    timestamp: new Date().toISOString()
                });
            }
        });

        // Manual trend collection trigger
        this.app.post('/collect', async (req, res) => {
            try {
                logger.info('Manual trend collection triggered via API');
                const result = await this.triggerTrendCollection();
                res.json({
                    success: true,
                    message: 'Trend collection triggered successfully',
                    timestamp: new Date().toISOString(),
                    result
                });
            } catch (error) {
                logger.error('Manual trend collection failed:', error);
                res.status(500).json({
                    success: false,
                    message: 'Trend collection failed',
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }
        });

        // System status endpoint
        this.app.get('/status', (req, res) => {
            res.json({
                status: this.isRunning ? 'running' : 'stopped',
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                pid: process.pid,
                timestamp: new Date().toISOString(),
                config: {
                    collectionMode: config.collection.mode,
                    scheduleHours: config.collection.scheduleHours,
                    enabledSources: {
                        trends: config.sources.enableTrends,
                        reddit: config.sources.enableReddit,
                        hackerNews: config.sources.enableHackerNews,
                        github: config.sources.enableGitHub,
                        news: config.sources.enableNews
                    }
                }
            });
        });

        // Queue status endpoint
        this.app.get('/queue', async (req, res) => {
            try {
                const queueStats = await this.queueManager.getQueueStats();
                res.json(queueStats);
            } catch (error) {
                logger.error('Failed to get queue stats:', error);
                res.status(500).json({ error: 'Failed to get queue stats' });
            }
        });

        // Test Google Chat endpoint
        this.app.post('/test-chat', async (req, res) => {
            try {
                logger.info('Testing Google Chat connection...');
                const result = await this.googleChatService.testConnection();
                res.json({
                    success: true,
                    message: 'Google Chat test message sent successfully',
                    timestamp: new Date().toISOString(),
                    result
                });
            } catch (error) {
                logger.error('Google Chat test failed:', error);
                res.status(500).json({
                    success: false,
                    message: 'Google Chat test failed',
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }
        });

        // Smart scheduler manual trigger (for testing)
        this.app.post('/trigger-daily', async (req, res) => {
            try {
                if (this.smartMode) {
                    logger.info('Manual daily task trigger requested');
                    await this.smartScheduler.triggerManualRun();
                    res.json({
                        success: true,
                        message: 'Daily task triggered successfully',
                        timestamp: new Date().toISOString()
                    });
                } else {
                    const result = await this.triggerTrendCollection();
                    res.json({
                        success: true,
                        message: 'Trend collection triggered successfully',
                        timestamp: new Date().toISOString(),
                        result
                    });
                }
            } catch (error) {
                logger.error('Manual trigger failed:', error);
                res.status(500).json({
                    success: false,
                    message: 'Manual trigger failed',
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }
        });
    }

    setupScheduledJobs() {
        // Schedule for specific hours (9am and 9pm Vietnam time)
        const scheduleHours = config.collection.scheduleHours; // [9, 21]
        
        scheduleHours.forEach(hour => {
            const cronExpression = `0 ${hour} * * *`; // Run at specific hour every day
            
            this.collectionJob = cron.schedule(cronExpression, async () => {
                if (!this.isRunning) return;
                
                logger.info(`Scheduled trend collection starting at ${hour}:00...`);
                try {
                    await this.triggerTrendCollection();
                    logger.info('Scheduled trend collection completed successfully');
                } catch (error) {
                    logger.error('Scheduled trend collection failed:', error);
                    await this.alertService.sendSystemAlert('Trend Collection Failed', error.message);
                }
            }, {
                scheduled: false,
                timezone: 'Asia/Ho_Chi_Minh'
            });
        });

        logger.info(`Trend collection scheduled at ${scheduleHours.join(', ')} hours daily (Vietnam time)`);
    }

    startHealthMonitoring() {
        const healthCheckInterval = config.healthCheck.intervalMinutes;
        const cronExpression = `*/${healthCheckInterval} * * * *`;

        this.healthCheckJob = cron.schedule(cronExpression, async () => {
            try {
                const health = await this.healthMonitor.performHealthCheck();
                if (health.status !== 'healthy') {
                    logger.warn('System health check failed:', health);
                    await this.alertService.sendSystemAlert('Health Check Failed', JSON.stringify(health, null, 2));
                }
            } catch (error) {
                logger.error('Health monitoring failed:', error);
            }
        }, {
            scheduled: true,
            timezone: config.reports.timezone
        });

        logger.info(`Health monitoring started with ${healthCheckInterval} minute intervals`);
    }

    async triggerTrendCollection() {
        try {
            // Add trend collection job to queue for reliable processing
            const jobId = await this.queueManager.addTrendCollectionJob({
                timestamp: new Date().toISOString(),
                sources: {
                    reddit: config.sources.enableReddit,
                    hackerNews: config.sources.enableHackerNews,
                    github: config.sources.enableGitHub,
                    news: config.sources.enableNews
                },
                config: {
                    topicsToTrack: config.trends.topicsToTrack,
                    aiKeywords: config.trends.aiKeywords,
                    techKeywords: config.trends.techKeywords
                }
            });

            logger.info(`Trend collection job queued with ID: ${jobId}`);
            return { jobId, status: 'queued' };
        } catch (error) {
            logger.error('Failed to queue trend collection job:', error);
            throw error;
        }
    }

    async start() {
        try {
            await this.initialize();

            const server = this.app.listen(config.server.port, () => {
                logger.info(`AI/Tech Trend Collection System started on port ${config.server.port}`);
                logger.info(`Environment: ${config.server.nodeEnv}`);
                logger.info(`Collection mode: ${config.collection.mode}`);
                logger.info(`Schedule: ${config.collection.scheduleHours.join(', ')} hours daily (Vietnam time)`);
            });

            // Graceful shutdown handling
            process.on('SIGTERM', () => this.gracefulShutdown(server));
            process.on('SIGINT', () => this.gracefulShutdown(server));
            process.on('uncaughtException', (error) => {
                logger.error('Uncaught exception:', error);
                this.gracefulShutdown(server);
            });
            process.on('unhandledRejection', (reason, promise) => {
                logger.error('Unhandled rejection at:', promise, 'reason:', reason);
            });

            this.isRunning = true;
            this.collectionJob.start();

            // Trigger initial trend collection
            setTimeout(async () => {
                logger.info('Triggering initial trend collection...');
                try {
                    await this.triggerTrendCollection();
                } catch (error) {
                    logger.error('Initial trend collection failed:', error);
                }
            }, 5000);

            return server;
        } catch (error) {
            logger.error('Failed to start AI/Tech Trend Collection System:', error);
            process.exit(1);
        }
    }

    async gracefulShutdown(server) {
        logger.info('Graceful shutdown initiated...');
        this.isRunning = false;

        try {
            // Stop scheduled jobs
            if (this.collectionJob) {
                this.collectionJob.stop();
                logger.info('Data collection job stopped');
            }

            if (this.healthCheckJob) {
                this.healthCheckJob.stop();
                logger.info('Health check job stopped');
            }

            // Close queue connections
            await this.queueManager.close();
            logger.info('Queue manager closed');

            // Close server
            server.close(() => {
                logger.info('HTTP server closed');
                process.exit(0);
            });

            // Force exit after 30 seconds
            setTimeout(() => {
                logger.error('Forced shutdown after timeout');
                process.exit(1);
            }, 30000);

        } catch (error) {
            logger.error('Error during graceful shutdown:', error);
            process.exit(1);
        }
    }
}

// Start the application
if (require.main === module) {
    const collector = new TrendCollector();
    collector.start();
}

module.exports = TrendCollector;