#!/data/data/com.termux/files/usr/bin/bash

# --- ANSI Color Codes ---
GREEN='\033[1;32m'
RED='\033[1;31m'
CYAN='\033[1;36m'
WHITE='\033[1;37m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color


if ! command -v gh &> /dev/null; then
    echo -e "${CYAN}[*] GitHub CLI not found. Installing...${NC}"
    pkg install gh -y
fi

if ! gh auth status &> /dev/null; then
    echo -e "${RED}[!] You are not logged in. Please authenticate.${NC}"
    gh auth login
fi

echo -e "${CYAN}[*] Detecting current repository...${NC}"
REPO=$(gh repo view --json nameWithOwner --jq .nameWithOwner 2>/dev/null)
if [ -z "$REPO" ] || [ "$REPO" == "null" ]; then
    echo -e "${RED}[❌] Error: Could not detect GitHub repository.${NC}"
    echo -e "${YELLOW}[!] Make sure you are inside a valid Git repository.${NC}"
    exit 1
fi
echo -e "${GREEN}[+] Found Repository: $REPO${NC}"

echo -e "${CYAN}[*] Fetching latest workflow run...${NC}"
sleep 2

RUN_ID=$(gh run list --repo "$REPO" --limit 1 --json databaseId --jq '.[0].databaseId')

if [ -z "$RUN_ID" ] || [ "$RUN_ID" == "null" ]; then
    echo -e "${RED}[-] No workflow runs found.${NC}"
    exit 1
fi

echo -e "${GREEN}[+] Found Run ID: $RUN_ID${NC}"
echo -e "${CYAN}[*] Streaming live logs... (Press Ctrl+C to stop)${NC}"
echo -e "--------------------------------------------------------"

# Watch the run live
gh run watch "$RUN_ID" --repo "$REPO" --exit-status

EXIT_CODE=$?

echo -e "--------------------------------------------------------"
if [ $EXIT_CODE -eq 0 ]; then
    echo -e "${GREEN}[✅] BUILD SUCCESSFUL!${NC}"
    RELEASE_URL=$(gh release view --repo "$REPO" --json url --jq .url 2>/dev/null)
    if [ -n "$RELEASE_URL" ]; then
        echo -e "${CYAN}[*] Release Page: ${WHITE}$RELEASE_URL${NC}"
    else
        echo -e "${CYAN}[*] Release Page: ${WHITE}https://github.com/$REPO/releases/latest${NC}"
    fi
    echo -e "${CYAN}[*] Download APK via terminal: ${WHITE}gh release download --repo $REPO${NC}"
else
    echo -e "${RED}[❌] BUILD FAILED! Extracting errors...${NC}"
    echo -e "--------------------------------------------------------"
    
    # Clean up logs and highlight errors
    gh run view "$RUN_ID" --repo "$REPO" --log-failed | \
    sed -E 's/^build[[:space:]]+Build release APK[[:space:]]+[0-9T:.Z-]+[[:space:]]*//' | \
    grep -vE "^(Note:|Run with)" | \
    grep -E "error:|Error:|FAILURE:|What went wrong:|Execution failed|> " -A 2 | \
    while IFS= read -r line; do
        if [[ "$line" == *"error:"* ]] || [[ "$line" == *"FAILURE:"* ]] || [[ "$line" == *"Execution failed"* ]]; then
            # Highlight errors in RED
            echo -e "${RED}$line${NC}"
        else
            # Keep context lines in normal WHITE
            echo -e "${WHITE}$line${NC}"
        fi
    done
fi
