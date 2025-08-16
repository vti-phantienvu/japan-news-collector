#!/bin/bash

# Health Check Script for Financial Data Collection System
# This script performs comprehensive health checks for monitoring systems

set -e

# Configuration
HEALTH_ENDPOINT="http://localhost:3000/health"
TIMEOUT=10
RETRY_COUNT=3
LOG_FILE="/app/logs/healthcheck.log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo "$(date '+%Y-%m-%d %H:%M:%S') - $1" | tee -a "$LOG_FILE"
}

# Health check function
check_health() {
    local attempt=1
    
    while [ $attempt -le $RETRY_COUNT ]; do
        log "Health check attempt $attempt/$RETRY_COUNT"
        
        # Make health check request
        response=$(curl -s -w "%{http_code}" --max-time $TIMEOUT "$HEALTH_ENDPOINT" || echo "000")
        http_code="${response: -3}"
        body="${response%???}"
        
        if [ "$http_code" = "200" ]; then
            # Parse response for detailed status
            status=$(echo "$body" | grep -o '"status":"[^"]*"' | cut -d'"' -f4 2>/dev/null || echo "unknown")
            
            if [ "$status" = "healthy" ]; then
                echo -e "${GREEN}✓ Health check passed${NC}"
                log "SUCCESS: Application is healthy"
                return 0
            elif [ "$status" = "degraded" ]; then
                echo -e "${YELLOW}⚠ Health check warning: System degraded${NC}"
                log "WARNING: Application is degraded"
                return 1
            else
                echo -e "${RED}✗ Health check failed: Status $status${NC}"
                log "ERROR: Application status is $status"
                return 1
            fi
        elif [ "$http_code" = "503" ]; then
            echo -e "${RED}✗ Health check failed: Service unavailable${NC}"
            log "ERROR: Service unavailable (503)"
        elif [ "$http_code" = "000" ]; then
            echo -e "${RED}✗ Health check failed: Connection timeout${NC}"
            log "ERROR: Connection timeout or connection refused"
        else
            echo -e "${RED}✗ Health check failed: HTTP $http_code${NC}"
            log "ERROR: HTTP error $http_code"
        fi
        
        if [ $attempt -lt $RETRY_COUNT ]; then
            echo "Retrying in 2 seconds..."
            sleep 2
        fi
        
        attempt=$((attempt + 1))
    done
    
    log "ERROR: All health check attempts failed"
    return 1
}

# Memory check function
check_memory() {
    log "Checking memory usage..."
    
    if command -v free >/dev/null 2>&1; then
        # Linux
        memory_info=$(free -m)
        total_mem=$(echo "$memory_info" | awk 'NR==2{print $2}')
        used_mem=$(echo "$memory_info" | awk 'NR==2{print $3}')
        memory_percent=$((used_mem * 100 / total_mem))
        
        if [ $memory_percent -gt 90 ]; then
            echo -e "${RED}✗ Critical memory usage: ${memory_percent}%${NC}"
            log "ERROR: Critical memory usage: ${memory_percent}%"
            return 1
        elif [ $memory_percent -gt 80 ]; then
            echo -e "${YELLOW}⚠ High memory usage: ${memory_percent}%${NC}"
            log "WARNING: High memory usage: ${memory_percent}%"
        else
            echo -e "${GREEN}✓ Memory usage normal: ${memory_percent}%${NC}"
            log "INFO: Memory usage: ${memory_percent}%"
        fi
    else
        log "WARNING: Cannot check memory usage (free command not available)"
    fi
    
    return 0
}

# Disk check function
check_disk() {
    log "Checking disk usage..."
    
    if command -v df >/dev/null 2>&1; then
        disk_usage=$(df / | awk 'NR==2 {print $5}' | sed 's/%//')
        
        if [ "$disk_usage" -gt 95 ]; then
            echo -e "${RED}✗ Critical disk usage: ${disk_usage}%${NC}"
            log "ERROR: Critical disk usage: ${disk_usage}%"
            return 1
        elif [ "$disk_usage" -gt 85 ]; then
            echo -e "${YELLOW}⚠ High disk usage: ${disk_usage}%${NC}"
            log "WARNING: High disk usage: ${disk_usage}%"
        else
            echo -e "${GREEN}✓ Disk usage normal: ${disk_usage}%${NC}"
            log "INFO: Disk usage: ${disk_usage}%"
        fi
    else
        log "WARNING: Cannot check disk usage (df command not available)"
    fi
    
    return 0
}

# Process check function
check_process() {
    log "Checking application process..."
    
    if pgrep -f "node.*index.js" >/dev/null; then
        echo -e "${GREEN}✓ Application process running${NC}"
        log "INFO: Application process is running"
        return 0
    else
        echo -e "${RED}✗ Application process not found${NC}"
        log "ERROR: Application process not found"
        return 1
    fi
}

# Redis check function
check_redis() {
    log "Checking Redis connection..."
    
    if command -v redis-cli >/dev/null 2>&1; then
        redis_host="${REDIS_HOST:-localhost}"
        redis_port="${REDIS_PORT:-6379}"
        
        if redis-cli -h "$redis_host" -p "$redis_port" ping >/dev/null 2>&1; then
            echo -e "${GREEN}✓ Redis connection successful${NC}"
            log "INFO: Redis connection successful"
            return 0
        else
            echo -e "${RED}✗ Redis connection failed${NC}"
            log "ERROR: Redis connection failed"
            return 1
        fi
    else
        log "WARNING: Cannot check Redis (redis-cli not available)"
        return 0
    fi
}

# Main health check function
main() {
    echo "=================== Health Check Report ==================="
    echo "Timestamp: $(date)"
    echo "=========================================================="
    
    log "Starting comprehensive health check"
    
    local exit_code=0
    
    # Perform all checks
    check_health || exit_code=1
    check_memory || exit_code=1
    check_disk || exit_code=1
    check_process || exit_code=1
    check_redis || exit_code=1
    
    echo "=========================================================="
    
    if [ $exit_code -eq 0 ]; then
        echo -e "${GREEN}Overall Status: HEALTHY${NC}"
        log "SUCCESS: Overall health check passed"
    else
        echo -e "${RED}Overall Status: UNHEALTHY${NC}"
        log "ERROR: Overall health check failed"
    fi
    
    echo "=========================================================="
    
    return $exit_code
}

# Handle script arguments
case "${1:-check}" in
    "check")
        main
        ;;
    "health-only")
        check_health
        ;;
    "memory")
        check_memory
        ;;
    "disk")
        check_disk
        ;;
    "process")
        check_process
        ;;
    "redis")
        check_redis
        ;;
    "help")
        echo "Usage: $0 [check|health-only|memory|disk|process|redis|help]"
        echo "  check       - Run all health checks (default)"
        echo "  health-only - Check only application health endpoint"
        echo "  memory      - Check memory usage only"
        echo "  disk        - Check disk usage only"
        echo "  process     - Check application process only"
        echo "  redis       - Check Redis connection only"
        echo "  help        - Show this help message"
        ;;
    *)
        echo "Unknown command: $1"
        echo "Use '$0 help' for usage information"
        exit 1
        ;;
esac