/**
 * PM2 Configuration for Financial Data Collection System
 * 
 * Production-ready process management with clustering, monitoring, and logging
 */

module.exports = {
  apps: [
    {
      name: 'financial-data-collector',
      script: 'src/index.js',
      instances: process.env.NODE_ENV === 'production' ? 'max' : 1,
      exec_mode: 'cluster',
      
      // Environment
      env: {
        NODE_ENV: 'development',
        PORT: 3000,
        LOG_LEVEL: 'debug'
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
        LOG_LEVEL: 'info'
      },
      
      // Process Management
      max_memory_restart: '1G',
      max_restarts: 10,
      min_uptime: '10s',
      restart_delay: 4000,
      
      // Logging
      log_file: './logs/pm2-combined.log',
      out_file: './logs/pm2-out.log',
      error_file: './logs/pm2-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      
      // Monitoring
      monitoring: false, // Set to true if using PM2 Plus
      pmx: true,
      
      // Advanced PM2 Features
      source_map_support: true,
      instance_var: 'INSTANCE_ID',
      
      // Graceful shutdown
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 3000,
      
      // Health monitoring
      health_check_grace_period: 3000,
      
      // Clustering options
      increment_var: 'PORT',
      
      // Watch options (disabled in production)
      watch: process.env.NODE_ENV !== 'production',
      watch_delay: 1000,
      ignore_watch: [
        'node_modules',
        'logs',
        'data',
        '.git',
        '*.log'
      ],
      
      // Additional options
      autorestart: true,
      vizion: false,
      post_update: ['npm install'],
      
      // Environment variables override
      env_file: '.env'
    }
  ],

  // Deployment configuration
  deploy: {
    production: {
      user: 'deploy',
      host: ['your-production-server.com'],
      ref: 'origin/main',
      repo: 'git@github.com:your-username/financial-data-collector.git',
      path: '/var/www/financial-data-collector',
      'post-deploy': 'npm install && pm2 reload ecosystem.config.js --env production',
      'pre-setup': 'apt update && apt install git -y'
    },
    
    staging: {
      user: 'deploy',
      host: ['your-staging-server.com'],
      ref: 'origin/develop',
      repo: 'git@github.com:your-username/financial-data-collector.git',
      path: '/var/www/financial-data-collector-staging',
      'post-deploy': 'npm install && pm2 reload ecosystem.config.js --env staging',
      env: {
        NODE_ENV: 'staging',
        LOG_LEVEL: 'debug'
      }
    }
  }
};