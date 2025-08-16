/**
 * Logging Utility
 * 
 * Winston-based logging with structured output, rotation, and multiple transports
 */

const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

// Custom format for console output
const consoleFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.colorize(),
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
        let log = `${timestamp} [${level}]: ${message}`;
        
        // Add metadata if present
        if (Object.keys(meta).length > 0) {
            log += '\n' + JSON.stringify(meta, null, 2);
        }
        
        return log;
    })
);

// Custom format for file output
const fileFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
);

// Create logger instance
const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: fileFormat,
    defaultMeta: {
        service: 'financial-data-collector',
        version: require('../../package.json').version,
        environment: process.env.NODE_ENV || 'production'
    },
    transports: [
        // Console transport for development
        new winston.transports.Console({
            format: consoleFormat,
            level: process.env.NODE_ENV === 'production' ? 'info' : 'debug'
        }),

        // File transport for all logs
        new winston.transports.File({
            filename: path.join(logsDir, 'app.log'),
            maxsize: 50 * 1024 * 1024, // 50MB
            maxFiles: 5,
            tailable: true
        }),

        // Separate file for errors
        new winston.transports.File({
            filename: path.join(logsDir, 'error.log'),
            level: 'error',
            maxsize: 50 * 1024 * 1024, // 50MB
            maxFiles: 5,
            tailable: true
        }),

        // Separate file for system events
        new winston.transports.File({
            filename: path.join(logsDir, 'system.log'),
            level: 'info',
            maxsize: 50 * 1024 * 1024, // 50MB
            maxFiles: 3,
            tailable: true,
            format: winston.format.combine(
                winston.format.timestamp(),
                winston.format.json(),
                winston.format((info) => {
                    // Only log system-related events
                    if (info.category === 'system' || 
                        info.message.includes('started') || 
                        info.message.includes('stopped') || 
                        info.message.includes('health') ||
                        info.message.includes('collection')) {
                        return info;
                    }
                    return false;
                })()
            )
        })
    ],

    // Handle uncaught exceptions and rejections
    exceptionHandlers: [
        new winston.transports.File({ 
            filename: path.join(logsDir, 'exceptions.log'),
            maxsize: 50 * 1024 * 1024,
            maxFiles: 3
        })
    ],
    
    rejectionHandlers: [
        new winston.transports.File({ 
            filename: path.join(logsDir, 'rejections.log'),
            maxsize: 50 * 1024 * 1024,
            maxFiles: 3
        })
    ]
});

// Add custom methods for structured logging
logger.collection = (message, data = {}) => {
    logger.info(message, { category: 'collection', ...data });
};

logger.email = (message, data = {}) => {
    logger.info(message, { category: 'email', ...data });
};

logger.api = (message, data = {}) => {
    logger.info(message, { category: 'api', ...data });
};

logger.alert = (message, data = {}) => {
    logger.warn(message, { category: 'alert', ...data });
};

logger.system = (message, data = {}) => {
    logger.info(message, { category: 'system', ...data });
};

logger.queue = (message, data = {}) => {
    logger.info(message, { category: 'queue', ...data });
};

logger.health = (message, data = {}) => {
    logger.info(message, { category: 'health', ...data });
};

// Performance timing utility
logger.time = (label) => {
    const start = Date.now();
    return {
        end: (message = `${label} completed`) => {
            const duration = Date.now() - start;
            logger.info(message, { 
                category: 'performance',
                label,
                duration: `${duration}ms`
            });
            return duration;
        }
    };
};

// Request logging middleware for Express
logger.requestMiddleware = () => {
    return (req, res, next) => {
        const start = Date.now();
        
        // Log request
        logger.info(`${req.method} ${req.originalUrl}`, {
            category: 'request',
            method: req.method,
            url: req.originalUrl,
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });

        // Log response when finished
        const originalSend = res.send;
        res.send = function(data) {
            const duration = Date.now() - start;
            logger.info(`${req.method} ${req.originalUrl} - ${res.statusCode}`, {
                category: 'response',
                method: req.method,
                url: req.originalUrl,
                statusCode: res.statusCode,
                duration: `${duration}ms`,
                responseSize: data ? data.length : 0
            });
            originalSend.call(this, data);
        };

        next();
    };
};

// Error logging utility
logger.logError = (error, context = {}) => {
    logger.error(error.message || 'Unknown error', {
        category: 'error',
        error: {
            name: error.name,
            message: error.message,
            stack: error.stack,
            code: error.code,
            statusCode: error.statusCode
        },
        context
    });
};

// API response logging
logger.logApiResponse = (url, response, duration) => {
    logger.api(`API Response: ${url}`, {
        url,
        status: response.status,
        statusText: response.statusText,
        duration: `${duration}ms`,
        responseSize: response.data ? JSON.stringify(response.data).length : 0
    });
};

// Data validation logging
logger.logValidation = (type, symbol, isValid, errors = []) => {
    const level = isValid ? 'info' : 'warn';
    logger[level](`Data validation ${isValid ? 'passed' : 'failed'}: ${type} - ${symbol}`, {
        category: 'validation',
        type,
        symbol,
        isValid,
        errors
    });
};

module.exports = logger;