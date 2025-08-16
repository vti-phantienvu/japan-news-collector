/**
 * Smart Scheduler Service
 * 
 * Manages intelligent scheduling to minimize Railway hours usage
 * while ensuring daily news delivery
 */

const cron = require('node-cron');
const logger = require('../utils/logger');

class SmartScheduler {
    constructor(trendCollectionService, googleChatService) {
        this.trendCollectionService = trendCollectionService;
        this.googleChatService = googleChatService;
        this.isTaskCompleted = false;
        this.shutdownTimer = null;
    }

    start() {
        logger.info('🧠 Smart Scheduler started - Railway optimization mode');
        
        // Schedule daily news at 9 AM Vietnam time (2 AM UTC)
        const job = cron.schedule('0 2 * * *', async () => {
            await this.executeDailyTask();
        }, {
            scheduled: true,
            timezone: 'UTC'
        });

        // Also check if we need to run immediately (for testing or missed runs)
        this.checkImmediateRun();

        // Auto-shutdown after 30 minutes if no activity
        this.scheduleAutoShutdown();

        logger.info('📅 Daily news scheduled for 9:00 AM Vietnam time');
        return job;
    }

    async executeDailyTask() {
        try {
            logger.info('🚀 Executing daily Japan IT news collection...');
            
            const startTime = Date.now();
            
            // Collect trends
            const trendData = await this.trendCollectionService.collectTrends();
            
            // Send to Google Chat
            await this.googleChatService.sendTechTrendReport(trendData);
            
            const duration = (Date.now() - startTime) / 1000;
            logger.info(`✅ Daily task completed in ${duration}s`);
            
            this.isTaskCompleted = true;
            
            // Schedule shutdown in 5 minutes to allow for any cleanup
            this.scheduleGracefulShutdown(5 * 60 * 1000); // 5 minutes
            
        } catch (error) {
            logger.error('❌ Daily task failed:', error);
            
            // Still shutdown after failure to save hours
            this.scheduleGracefulShutdown(10 * 60 * 1000); // 10 minutes
        }
    }

    checkImmediateRun() {
        const now = new Date();
        const vietnamTime = new Date(now.toLocaleString("en-US", {timeZone: "Asia/Ho_Chi_Minh"}));
        const hour = vietnamTime.getHours();
        const minute = vietnamTime.getMinutes();
        
        // If it's between 9:00-9:30 AM Vietnam time and task not completed today
        if (hour === 9 && minute <= 30 && !this.isTaskCompleted) {
            logger.info('🔄 Running immediate task - within daily window');
            setTimeout(() => this.executeDailyTask(), 5000); // Run after 5 seconds
        }
    }

    scheduleAutoShutdown() {
        // Auto-shutdown after 30 minutes to prevent wasting hours
        this.shutdownTimer = setTimeout(() => {
            if (!this.isTaskCompleted) {
                logger.warn('⏰ Auto-shutdown: No task completed within 30 minutes');
                this.gracefulShutdown();
            }
        }, 30 * 60 * 1000); // 30 minutes
    }

    scheduleGracefulShutdown(delay = 5 * 60 * 1000) {
        if (this.shutdownTimer) {
            clearTimeout(this.shutdownTimer);
        }
        
        logger.info(`💤 Scheduling graceful shutdown in ${delay/1000}s to save Railway hours`);
        
        this.shutdownTimer = setTimeout(() => {
            this.gracefulShutdown();
        }, delay);
    }

    gracefulShutdown() {
        logger.info('🛑 Graceful shutdown initiated - Railway hours optimization');
        
        // Clear any pending timers
        if (this.shutdownTimer) {
            clearTimeout(this.shutdownTimer);
        }
        
        // Log final statistics
        const uptime = process.uptime();
        logger.info(`📊 Session stats: Uptime ${Math.round(uptime/60)}min, Task completed: ${this.isTaskCompleted}`);
        
        // Send final status if needed
        if (this.isTaskCompleted) {
            logger.info('✅ Daily mission accomplished! See you tomorrow at 9 AM Vietnam time.');
        } else {
            logger.warn('⚠️ Shutting down without completing daily task');
        }
        
        // Exit process to stop Railway instance
        setTimeout(() => {
            process.exit(0);
        }, 2000); // Give 2 seconds for logs to flush
    }

    // Reset daily task status (for testing)
    resetDailyTask() {
        this.isTaskCompleted = false;
        logger.info('🔄 Daily task status reset');
    }

    // Manual trigger for testing
    async triggerManualRun() {
        logger.info('🔧 Manual trigger activated');
        await this.executeDailyTask();
    }
}

module.exports = SmartScheduler;