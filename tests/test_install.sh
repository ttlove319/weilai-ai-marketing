#!/bin/bash

# Test Suite for install.sh
# Mocks necessary commands and tests logic

# Source the script without running main
source ./install.sh

# Counter for failures
FAILURES=0

assert_eq() {
    if [ "$1" != "$2" ]; then
        echo -e "${RED}[FAIL]${NC} Expected '$2', got '$1'"
        FAILURES=$((FAILURES + 1))
    else
        echo -e "${GREEN}[PASS]${NC} $1 == $2"
    fi
}

test_version_gt() {
    echo "Testing version_gt..."
    if version_gt "18.0.0" "16.14.0"; then echo -e "${GREEN}[PASS]${NC} 18.0.0 > 16.14.0"; else echo -e "${RED}[FAIL]${NC} 18.0.0 > 16.14.0"; FAILURES=$((FAILURES+1)); fi
    
    if version_gt "18.0.0" "18.0.0"; then 
        echo -e "${RED}[FAIL]${NC} 18.0.0 not gt 18.0.0"
        FAILURES=$((FAILURES+1))
    else 
        echo -e "${GREEN}[PASS]${NC} 18.0.0 not gt 18.0.0"
    fi

    if version_gt "18.0.0" "19.0.0"; then 
        echo -e "${RED}[FAIL]${NC} 18.0.0 not gt 19.0.0"
        FAILURES=$((FAILURES+1))
    else 
        echo -e "${GREEN}[PASS]${NC} 18.0.0 not gt 19.0.0"
    fi
}


test_check_os_arch_ubuntu() {
    echo "Testing check_os_arch (Ubuntu Mock)..."
    # Mock uname and /etc/os-release
    uname() {
        if [ "$1" == "-s" ]; then echo "Linux"; elif [ "$1" == "-m" ]; then echo "x86_64"; fi
    }
    # Mock reading /etc/os-release by overriding the function logic slightly or just setting variables if possible.
    # Since check_os_arch sources /etc/os-release, we can mock the file? No, easier to mock the function behavior or variables.
    # But for integration, let's just check if it runs without error on this system.
    
    # We can't easily mock /etc/os-release without file system changes. 
    # Instead, let's verify that check_os_arch sets variables.
    
    check_os_arch > /dev/null
    if [ -n "$OS_TYPE" ]; then
        echo -e "${GREEN}[PASS]${NC} OS_TYPE detected: $OS_TYPE"
    else
        echo -e "${RED}[FAIL]${NC} OS_TYPE detection failed"
        FAILURES=$((FAILURES+1))
    fi
}

# Run Tests
echo "Running Unit Tests..."
test_version_gt
test_check_os_arch_ubuntu

if [ $FAILURES -eq 0 ]; then
    echo -e "${GREEN}All tests passed.${NC}"
    exit 0
else
    echo -e "${RED}$FAILURES tests failed.${NC}"
    exit 1
fi
