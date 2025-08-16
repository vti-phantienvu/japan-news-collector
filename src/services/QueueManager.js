/**
 * Queue Manager Service
 * 
 * Redis-based queue management for reliable job processing with retry logic,
 * dead letter queues, and monitoring
 */

const Queue = require('bull');
const Redis = require('ioredis');
const logger = require('../utils/logger');
const config = require('../config/config');
// DataCollectionService removed - no longer used
const GoogleChatService = require('./GoogleChatService');
const AlertService = require('./AlertService');

class QueueManager {
    constructor() {
        this.redis = null;
        this.queues = new Map();
        this.processors = new Map();
        this.isInitialized = false;
        this.stats = {
            totalJobs: 0,
            completedJobs: 0,
            failedJobs: 0,
            activeJobs: 0
        };
    }

    async initialize() {
        try {
            logger.queue('Initializing Queue Manager...');

            // Check if Redis is configured
            if (!config.redis.host) {
                logger.warn('Redis not configured, running in simple mode without queue management');
                this.isInitialized = true;
                return;
            }

            // Initialize Redis connection
            this.redis = new Redis({
                host: config.redis.host,
                port: config.redis.port,
                password: config.redis.password || undefined,
                db: config.redis.db,
                retryDelayOnFailover: 100,
                maxRetriesPerRequest: 3,
                lazyConnect: true
            });

            // Test Redis connection
            await this.redis.connect();
            await this.redis.ping();
            logger.queue('Redis connection established');

            // Initialize queues
            await this.setupQueues();

            // Initialize job processors
            await this.setupProcessors();

            // Setup queue monitoring
            this.setupQueueMonitoring();

            this.isInitialized = true;
            logger.queue('Queue Manager initialized successfully');

        } catch (error) {
            logger.error('Failed to initialize Queue Manager:', error);
            throw error;
        }
    }

    async setupQueues() {
        const queueConfig = {
            redis: {
                host: config.redis.host,
                port: config.redis.port,
                password: config.redis.password || undefined,
                db: config.redis.db
            },
            defaultJobOptions: {
                removeOnComplete: 10, // Keep last 10 completed jobs
                removeOnFail: 25,     // Keep last 25 failed jobs
                attempts: config.collection.maxRetries + 1,
                backoff: {
                    type: 'exponential',
                    delay: 2000
                }
            },
            settings: {
                stalledInterval: 30 * 1000,    // 30 seconds
                maxStalledCount: 1
            }
        };

        // Data collection queue
        this.queues.set('data-collection', new Queue('data-collection', queueConfig));
        
        // Email queue
        this.queues.set('notifications', new Queue('notifications', queueConfig));
        
        // Alert queue (high priority)
        this.queues.set('alerts', new Queue('alerts', {
            ...queueConfig,
            defaultJobOptions: {
                ...queueConfig.defaultJobOptions,
                priority: 10, // Higher priority
                attempts: 5   // More retry attempts for alerts
            }
        }));

        // Health check queue
        this.queues.set('health-check', new Queue('health-check', queueConfig));

        logger.queue('Queues initialized', { 
            queues: Array.from(this.queues.keys()) 
        });
    }

    async setupProcessors() {
        const alertService = new AlertService();

        // Data collection processor
        this.queues.get('data-collection').process('collect-all', 1, async (job) => {
            const timer = logger.time(`DataCollection-Job-${job.id}`);
            
            try {
                logger.queue('Processing data collection job', { 
                    jobId: job.id,
                    data: job.data 
                });

                job.progress(10); // Started
                
                const collectionResult = await dataCollectionService.collectAllData(job.data.options || {});
                
                job.progress(70); // Data collected
                
                // Send email report if enabled
                if (job.data.sendEmail !== false) {
                    await this.addEmailJob('market-report', {
                        collectionData: collectionResult,
                        priority: 'normal'
                    });
                }
                
                job.progress(90); // Email queued
                
                // Process alerts
                if (collectionResult.summary.alerts.length > 0) {
                    await this.addAlertJob('process-alerts', {
                        alerts: collectionResult.summary.alerts,
                        collectionId: collectionResult.metadata.collectionId
                    });
                }

                job.progress(100); // Completed
                timer.end();
                
                return {
                    success: true,
                    collectionId: collectionResult.metadata.collectionId,
                    totalAssets: collectionResult.summary.totalAssets,
                    alerts: collectionResult.summary.alerts.length,
                    duration: collectionResult.duration
                };

            } catch (error) {
                timer.end();
                logger.error('Data collection job failed:', error);
                
                // Add system alert for failed collection
                await this.addAlertJob('system-alert', {
                    title: 'Data Collection Failed',
                    message: error.message,
                    severity: 'high',
                    jobId: job.id
                });
                
                throw error;
            }
        });

        // Google Chat processor
        this.queues.get('notifications').process('market-report', 2, async (job) => {
            const timer = logger.time(`GoogleChat-Job-${job.id}`);
            
            try {
                logger.queue('Processing Google Chat report job', { 
                    jobId: job.id,
                    type: 'market-report'
                });

                job.progress(20);
                
                const googleChatService = new GoogleChatService();
                const result = await googleChatService.sendFinancialReport(job.data.collectionData);
                
                job.progress(100);
                timer.end();
                
                return result;

            } catch (error) {
                timer.end();
                logger.error('Google Chat job failed:', error);
                throw error;
            }
        });

        this.queues.get('notifications').process('alert', 5, async (job) => {
            const timer = logger.time(`GoogleChatAlert-Job-${job.id}`);
            
            try {
                logger.queue('Processing alert Google Chat job', { 
                    jobId: job.id,
                    alertType: job.data.alert.type
                });

                const googleChatService = new GoogleChatService();
                const result = await googleChatService.sendAlert(job.data.alert);
                
                timer.end();
                return result;

            } catch (error) {
                timer.end();
                logger.error('Alert Google Chat job failed:', error);
                throw error;
            }
        });

        this.queues.get('notifications').process('system-notification', 3, async (job) => {
            const timer = logger.time(`GoogleChatNotification-Job-${job.id}`);
            
            try {
                logger.queue('Processing system notification job', { 
                    jobId: job.id,
                    title: job.data.title
                });

                const googleChatService = new GoogleChatService();
                const result = await googleChatService.sendHealthStatus({
                    status: job.data.severity === 'HIGH' ? 'unhealthy' : 'healthy',
                    message: `${job.data.title}: ${job.data.message}`
                });
                
                timer.end();
                return result;

            } catch (error) {
                timer.end();
                logger.error('System notification job failed:', error);
                throw error;
            }
        });

        // Alert processor
        this.queues.get('alerts').process('process-alerts', 3, async (job) => {
            const timer = logger.time(`ProcessAlerts-Job-${job.id}`);
            
            try {
                logger.queue('Processing alerts job', { 
                    jobId: job.id,
                    alertCount: job.data.alerts.length
                });

                job.progress(10);
                
                // Process each alert
                for (let i = 0; i < job.data.alerts.length; i++) {
                    const alert = job.data.alerts[i];
                    
                    // Send immediate email for high severity alerts
                    if (alert.severity === 'HIGH') {
                        await this.addEmailJob('alert', {
                            alert,
                            additionalData: {
                                collectionId: job.data.collectionId
                            }
                        });
                    }
                    
                    job.progress(20 + (i / job.data.alerts.length) * 60);
                }
                
                // Log alerts for monitoring
                await alertService.logAlerts(job.data.alerts, job.data.collectionId);
                
                job.progress(100);
                timer.end();
                
                return {
                    processed: job.data.alerts.length,
                    highSeverity: job.data.alerts.filter(a => a.severity === 'HIGH').length
                };

            } catch (error) {
                timer.end();
                logger.error('Process alerts job failed:', error);
                throw error;
            }
        });

        this.queues.get('alerts').process('system-alert', 5, async (job) => {
            const timer = logger.time(`SystemAlert-Job-${job.id}`);
            
            try {
                logger.queue('Processing system alert job', { 
                    jobId: job.id,
                    title: job.data.title
                });

                // Send system notification email
                await this.addEmailJob('system-notification', {
                    title: job.data.title,
                    message: job.data.message,
                    severity: job.data.severity || 'high'
                });
                
                // Log system alert
                await alertService.logSystemAlert(job.data);
                
                timer.end();
                return { success: true };

            } catch (error) {
                timer.end();
                logger.error('System alert job failed:', error);
                throw error;
            }
        });

        logger.queue('Job processors initialized');
    }

    setupQueueMonitoring() {
        // Monitor all queues for events
        this.queues.forEach((queue, name) => {
            queue.on('completed', (job, result) => {
                this.stats.completedJobs++;
                logger.queue(`Job completed: ${name}/${job.data.type || 'unknown'}`, {
                    jobId: job.id,
                    duration: Date.now() - job.processedOn,
                    result: typeof result === 'object' ? JSON.stringify(result) : result
                });
            });

            queue.on('failed', (job, err) => {
                this.stats.failedJobs++;
                logger.error(`Job failed: ${name}/${job.data.type || 'unknown'}`, {
                    jobId: job.id,
                    error: err.message,
                    attempts: job.attemptsMade,
                    maxAttempts: job.opts.attempts
                });
            });

            queue.on('active', (job) => {
                this.stats.activeJobs++;
                logger.queue(`Job started: ${name}/${job.data.type || 'unknown'}`, {
                    jobId: job.id,
                    attempts: job.attemptsMade
                });
            });

            queue.on('stalled', (job) => {
                logger.warn(`Job stalled: ${name}/${job.data.type || 'unknown'}`, {
                    jobId: job.id,
                    attempts: job.attemptsMade
                });
            });

            queue.on('progress', (job, progress) => {
                logger.queue(`Job progress: ${name}/${job.data.type || 'unknown'}`, {
                    jobId: job.id,
                    progress: `${progress}%`
                });
            });
        });

        logger.queue('Queue monitoring setup complete');
    }

    // Public methods for adding jobs
    async addCollectionJob(options = {}) {
        if (!this.redis) {
            logger.warn('Queue not available, executing collection directly');
            const dataCollectionService = new (require('./DataCollectionService'))();
            const result = await dataCollectionService.collectAllData(options);
            if (options.sendEmail !== false) {
                await this.sendDirectNotification('trend-report', { collectionData: result });
            }
            return 'direct-execution';
        }
        
        this.validateInitialized();
        
        const jobData = {
            type: 'collect-all',
            timestamp: new Date().toISOString(),
            options,
            sendEmail: options.sendEmail !== false
        };

        const job = await this.queues.get('data-collection').add('collect-all', jobData, {
            priority: options.priority || 1,
            delay: options.delay || 0
        });

        this.stats.totalJobs++;
        
        logger.queue('Data collection job added', {
            jobId: job.id,
            options
        });

        return job.id;
    }

    async addTrendCollectionJob(options = {}) {
        if (!this.redis) {
            logger.warn('Queue not available, executing trend collection directly');
            const TrendCollectionService = require('./TrendCollectionService');
            const trendCollectionService = new TrendCollectionService();
            const result = await trendCollectionService.collectAllTrends(options);
            if (options.sendEmail !== false) {
                await this.sendDirectNotification('trend-report', { collectionData: result });
            }
            return 'direct-execution';
        }
        
        this.validateInitialized();
        
        const jobData = {
            type: 'collect-trends',
            timestamp: new Date().toISOString(),
            options,
            sendEmail: options.sendEmail !== false
        };

        const job = await this.queues.get('data-collection').add('collect-trends', jobData, {
            priority: options.priority || 1,
            delay: options.delay || 0
        });

        this.stats.totalJobs++;
        
        logger.queue('Trend collection job added', {
            jobId: job.id,
            options
        });

        return job.id;
    }

    async addEmailJob(type, data, options = {}) {
        if (!this.redis) {
            logger.warn('Queue not available, sending notification directly');
            await this.sendDirectNotification(type, data);
            return 'direct-execution';
        }
        
        this.validateInitialized();
        
        const jobData = {
            type,
            timestamp: new Date().toISOString(),
            ...data
        };

        const job = await this.queues.get('notifications').add(type, jobData, {
            priority: options.priority === 'high' ? 10 : 1,
            delay: options.delay || 0
        });

        this.stats.totalJobs++;
        
        logger.queue('Email job added', {
            jobId: job.id,
            type,
            priority: options.priority || 'normal'
        });

        return job.id;
    }

    async addAlertJob(type, data, options = {}) {
        this.validateInitialized();
        
        const jobData = {
            type,
            timestamp: new Date().toISOString(),
            ...data
        };

        const job = await this.queues.get('alerts').add(type, jobData, {
            priority: 10, // Always high priority for alerts
            delay: options.delay || 0
        });

        this.stats.totalJobs++;
        
        logger.queue('Alert job added', {
            jobId: job.id,
            type
        });

        return job.id;
    }

    // Queue monitoring and management
    async getQueueStats() {
        this.validateInitialized();
        
        const stats = { ...this.stats };
        
        for (const [name, queue] of this.queues) {
            const queueStats = await queue.getJobCounts();
            stats[name] = queueStats;
        }

        return stats;
    }

    async getJobDetails(queueName, jobId) {
        this.validateInitialized();
        
        const queue = this.queues.get(queueName);
        if (!queue) {
            throw new Error(`Queue '${queueName}' not found`);
        }

        const job = await queue.getJob(jobId);
        if (!job) {
            throw new Error(`Job '${jobId}' not found in queue '${queueName}'`);
        }

        return {
            id: job.id,
            data: job.data,
            progress: job.progress(),
            state: await job.getState(),
            attemptsMade: job.attemptsMade,
            finishedOn: job.finishedOn,
            processedOn: job.processedOn,
            failedReason: job.failedReason
        };
    }

    async pauseQueue(queueName) {
        this.validateInitialized();
        
        const queue = this.queues.get(queueName);
        if (!queue) {
            throw new Error(`Queue '${queueName}' not found`);
        }

        await queue.pause();
        logger.queue(`Queue paused: ${queueName}`);
    }

    async resumeQueue(queueName) {
        this.validateInitialized();
        
        const queue = this.queues.get(queueName);
        if (!queue) {
            throw new Error(`Queue '${queueName}' not found`);
        }

        await queue.resume();
        logger.queue(`Queue resumed: ${queueName}`);
    }

    async clearQueue(queueName, state = 'all') {
        this.validateInitialized();
        
        const queue = this.queues.get(queueName);
        if (!queue) {
            throw new Error(`Queue '${queueName}' not found`);
        }

        let count;
        switch (state) {
            case 'completed':
                count = await queue.clean(0, 'completed');
                break;
            case 'failed':
                count = await queue.clean(0, 'failed');
                break;
            case 'active':
                count = await queue.clean(0, 'active');
                break;
            case 'waiting':
                count = await queue.clean(0, 'waiting');
                break;
            default:
                count = await queue.empty();
        }

        logger.queue(`Queue cleared: ${queueName}`, { state, count });
        return count;
    }

    // Health check
    async performHealthCheck() {
        const health = {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            queues: {},
            redis: { connected: false },
            issues: []
        };

        try {
            // Check Redis connection
            await this.redis.ping();
            health.redis.connected = true;

            // Check each queue
            for (const [name, queue] of this.queues) {
                try {
                    const stats = await queue.getJobCounts();
                    const waiting = stats.waiting || 0;
                    const active = stats.active || 0;
                    const failed = stats.failed || 0;

                    health.queues[name] = {
                        ...stats,
                        healthy: true
                    };

                    // Check for concerning patterns
                    if (failed > 10) {
                        health.issues.push(`High failed job count in ${name}: ${failed}`);
                    }
                    
                    if (waiting > 100) {
                        health.issues.push(`High waiting job count in ${name}: ${waiting}`);
                    }

                    if (active > 10) {
                        health.issues.push(`High active job count in ${name}: ${active}`);
                    }

                } catch (error) {
                    health.queues[name] = {
                        healthy: false,
                        error: error.message
                    };
                    health.issues.push(`Queue ${name} health check failed: ${error.message}`);
                }
            }

            if (health.issues.length > 0) {
                health.status = 'degraded';
            }

        } catch (error) {
            health.status = 'unhealthy';
            health.redis.connected = false;
            health.issues.push(`Redis connection failed: ${error.message}`);
        }

        return health;
    }

    // Cleanup and shutdown
    async close() {
        if (!this.isInitialized) return;

        logger.queue('Closing Queue Manager...');

        try {
            // Close all queues
            for (const [name, queue] of this.queues) {
                await queue.close();
                logger.queue(`Queue closed: ${name}`);
            }

            // Close Redis connection
            if (this.redis) {
                await this.redis.disconnect();
                logger.queue('Redis connection closed');
            }

            this.isInitialized = false;
            logger.queue('Queue Manager closed successfully');

        } catch (error) {
            logger.error('Error closing Queue Manager:', error);
            throw error;
        }
    }

    async sendDirectNotification(type, data) {
        try {
            const GoogleChatService = require('./GoogleChatService');
            const googleChatService = new GoogleChatService();
            
            switch (type) {
                case 'market-report':
                    await googleChatService.sendFinancialReport(data.collectionData);
                    break;
                case 'trend-report':
                    await googleChatService.sendTechTrendReport(data.collectionData);
                    break;
                case 'alert':
                    await googleChatService.sendAlert(data.alert);
                    break;
                case 'system-notification':
                    await googleChatService.sendHealthStatus({
                        status: data.severity === 'HIGH' ? 'unhealthy' : 'healthy',
                        message: `${data.title}: ${data.message}`
                    });
                    break;
                default:
                    logger.warn(`Unknown notification type: ${type}`);
            }
        } catch (error) {
            logger.error(`Failed to send direct notification: ${error.message}`);
        }
    }

    // Utility methods
    validateInitialized() {
        if (!this.isInitialized) {
            throw new Error('Queue Manager not initialized. Call initialize() first.');
        }
    }

    getAvailableQueues() {
        return Array.from(this.queues.keys());
    }
}

module.exports = QueueManager;