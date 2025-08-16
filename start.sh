#!/bin/bash

# Financial Data Collection System - Startup Script
# Automated startup with dependency checks and configuration validation

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
APP_NAME="Financial Data Collection System"
NODE_VERSION_REQUIRED="18"
REDIS_REQUIRED="true"
HEALTH_CHECK_URL="http://localhost:3000/health"
MAX_STARTUP_TIME=60

# Logging
log() {
    echo -e "${BLUE}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} $1"
}

success() {
    echo -e "${GREEN}✓${NC} $1"
}

warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

error() {
    echo -e "${RED}✗${NC} $1"
}

# Header
print_header() {
    echo -e "${BLUE}"
    echo "==========================================="
    echo "  $APP_NAME"
    echo "  Startup Script v1.0"
    echo "==========================================="
    echo -e "${NC}"
}

# Check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check Node.js version
check_node() {
    log "Checking Node.js installation..."
    
    if ! command_exists node; then
        error "Node.js is not installed"
        echo "Please install Node.js $NODE_VERSION_REQUIRED or higher"
        echo "Visit: https://nodejs.org/"
        return 1
    fi
    
    node_version=$(node -v | sed 's/v//' | cut -d. -f1)
    if [ "$node_version" -lt "$NODE_VERSION_REQUIRED" ]; then
        error "Node.js version $node_version is too old"
        echo "Required: Node.js $NODE_VERSION_REQUIRED or higher"
        echo "Current: $(node -v)"
        return 1
    fi
    
    success "Node.js $(node -v) is installed"
    return 0
}

# Check npm and install dependencies
check_dependencies() {
    log "Checking dependencies..."
    
    if [ ! -f "package.json" ]; then
        error "package.json not found"
        echo "Make sure you're in the correct directory"
        return 1
    fi
    
    if [ ! -d "node_modules" ] || [ "package.json" -nt "node_modules" ]; then
        log "Installing/updating dependencies..."
        npm install
        success "Dependencies installed"
    else
        success "Dependencies are up to date"
    fi
    
    return 0
}

# Check Redis connection
check_redis() {
    if [ "$REDIS_REQUIRED" != "true" ]; then
        return 0
    fi
    
    log "Checking Redis connection..."
    
    # Get Redis configuration from environment
    redis_host="${REDIS_HOST:-localhost}"
    redis_port="${REDIS_PORT:-6379}"
    
    if command_exists redis-cli; then
        if redis-cli -h "$redis_host" -p "$redis_port" ping >/dev/null 2>&1; then
            success "Redis is running on $redis_host:$redis_port"
            return 0
        else
            warning "Redis is not running on $redis_host:$redis_port"
            echo "Starting Redis with Docker..."
            
            if command_exists docker; then
                docker run -d --name financial-redis -p 6379:6379 redis:7-alpine >/dev/null 2>&1 || true
                sleep 3
                
                if redis-cli -h "$redis_host" -p "$redis_port" ping >/dev/null 2>&1; then
                    success "Redis started successfully"
                    return 0
                else
                    error "Failed to start Redis"
                    return 1
                fi
            else
                error "Docker not found. Please install Redis manually"
                echo "Ubuntu/Debian: sudo apt install redis-server"
                echo "macOS: brew install redis"
                echo "Or use Docker: docker run -d -p 6379:6379 redis:7-alpine"
                return 1
            fi
        fi
    else
        warning "redis-cli not found, assuming Redis is available"
        return 0
    fi
}

# Check environment configuration
check_environment() {
    log "Checking environment configuration..."
    
    if [ ! -f ".env" ]; then
        warning ".env file not found"
        if [ -f ".env.example" ]; then
            log "Creating .env from .env.example..."
            cp .env.example .env
            warning "Please edit .env file with your API keys and settings"
            echo "Required: API keys, email configuration"
        else
            error "No .env.example file found"
            return 1
        fi
    else
        success ".env file exists"
    fi
    
    # Check for required environment variables
    source .env 2>/dev/null || true
    
    local missing_vars=()
    
    # Check email configuration
    if [ -z "$EMAIL_USER" ] || [ -z "$EMAIL_PASS" ]; then
        missing_vars+=("EMAIL_USER/EMAIL_PASS")
    fi
    
    # Check if at least one API key is present
    if [ -z "$ALPHA_VANTAGE_API_KEY" ] && [ -z "$IEX_CLOUD_API_KEY" ] && [ -z "$FINNHUB_API_KEY" ]; then
        missing_vars+=("At least one stock API key")
    fi
    
    if [ ${#missing_vars[@]} -gt 0 ]; then
        warning "Missing required configuration:"
        for var in "${missing_vars[@]}"; do
            echo "  - $var"
        done
        echo ""
        echo "Please edit .env file and add the missing configuration"
        return 1
    fi
    
    success "Environment configuration is valid"
    return 0
}

# Create required directories
create_directories() {
    log "Creating required directories..."
    
    directories=("logs" "data" "src/templates")
    
    for dir in "${directories[@]}"; do
        if [ ! -d "$dir" ]; then
            mkdir -p "$dir"
            log "Created directory: $dir"
        fi
    done
    
    success "Required directories are ready"
    return 0
}

# Start the application
start_application() {
    log "Starting $APP_NAME..."
    
    # Determine startup method
    local start_method="npm"
    local start_command="npm start"
    
    if command_exists pm2 && [ "$1" = "pm2" ]; then
        start_method="pm2"
        start_command="npm run pm2:start"
    elif [ "$1" = "dev" ]; then
        start_method="development"
        start_command="npm run dev"
    elif [ "$1" = "docker" ]; then
        start_method="docker"
        start_command="docker-compose up -d"
    fi
    
    log "Starting with $start_method mode..."
    
    # Kill existing processes if any
    if [ "$start_method" = "pm2" ]; then
        pm2 stop financial-data-collector 2>/dev/null || true
        pm2 delete financial-data-collector 2>/dev/null || true
    fi
    
    # Start the application
    case $start_method in
        "pm2")
            npm run pm2:start
            success "Application started with PM2"
            echo "Use 'pm2 logs financial-data-collector' to view logs"
            echo "Use 'pm2 monit' to monitor the application"
            ;;
        "docker")
            docker-compose up -d
            success "Application started with Docker Compose"
            echo "Use 'docker-compose logs -f' to view logs"
            ;;
        "development")
            success "Starting in development mode..."
            echo "Use Ctrl+C to stop the application"
            npm run dev
            ;;
        *)
            success "Starting in production mode..."
            echo "Use Ctrl+C to stop the application"
            npm start
            ;;
    esac
    
    return 0
}

# Wait for application to be ready
wait_for_ready() {
    if [ "$1" = "dev" ] || [ "$1" = "npm" ]; then
        # Don't wait for foreground processes
        return 0
    fi
    
    log "Waiting for application to be ready..."
    
    local count=0
    while [ $count -lt $MAX_STARTUP_TIME ]; do
        if curl -s "$HEALTH_CHECK_URL" >/dev/null 2>&1; then
            success "Application is ready!"
            
            # Show application info
            echo ""
            echo "Application URLs:"
            echo "  Health Check: $HEALTH_CHECK_URL"
            echo "  Status: http://localhost:3000/status"
            echo "  Queue Stats: http://localhost:3000/queue"
            echo ""
            echo "Management Commands:"
            if command_exists pm2; then
                echo "  View Logs: pm2 logs financial-data-collector"
                echo "  Monitor: pm2 monit"
                echo "  Restart: pm2 restart financial-data-collector"
                echo "  Stop: pm2 stop financial-data-collector"
            else
                echo "  Health Check: ./healthcheck.sh"
                echo "  Manual Collection: curl -X POST http://localhost:3000/collect"
            fi
            
            return 0
        fi
        
        sleep 2
        count=$((count + 2))
        echo -n "."
    done
    
    echo ""
    warning "Application may not be ready yet (timeout after ${MAX_STARTUP_TIME}s)"
    echo "Check logs for any issues:"
    if command_exists pm2; then
        echo "  pm2 logs financial-data-collector"
    else
        echo "  tail -f logs/app.log"
    fi
    
    return 1
}

# Show usage
show_usage() {
    echo "Usage: $0 [mode] [options]"
    echo ""
    echo "Modes:"
    echo "  npm       Start with npm (default)"
    echo "  pm2       Start with PM2 cluster mode"
    echo "  dev       Start in development mode"
    echo "  docker    Start with Docker Compose"
    echo ""
    echo "Options:"
    echo "  --no-checks    Skip dependency checks"
    echo "  --help         Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0              # Start with npm"
    echo "  $0 pm2          # Start with PM2"
    echo "  $0 dev          # Start in development mode"
    echo "  $0 docker       # Start with Docker"
}

# Main execution
main() {
    local mode="${1:-npm}"
    local skip_checks=false
    
    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --no-checks)
                skip_checks=true
                shift
                ;;
            --help)
                show_usage
                exit 0
                ;;
            npm|pm2|dev|docker)
                mode="$1"
                shift
                ;;
            *)
                echo "Unknown option: $1"
                show_usage
                exit 1
                ;;
        esac
    done
    
    print_header
    
    if [ "$skip_checks" = false ]; then
        # Run all checks
        check_node || exit 1
        check_dependencies || exit 1
        check_redis || exit 1
        check_environment || exit 1
        create_directories || exit 1
    else
        log "Skipping dependency checks..."
    fi
    
    # Start the application
    start_application "$mode" || exit 1
    
    # Wait for readiness (background processes only)
    wait_for_ready "$mode" || exit 1
}

# Handle Ctrl+C
trap 'echo -e "\n${YELLOW}Startup cancelled${NC}"; exit 1' INT

# Run main function
main "$@"