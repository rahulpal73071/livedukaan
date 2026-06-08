#!/bin/bash
# ============================================================
# Live Dukaan — Zero-Downtime Update Script
# Pulls latest code from GitHub and redeploys
# Usage: bash update.sh [--backend-only] [--frontend-only]
# ============================================================

set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'

ok()   { echo -e "${GREEN}✓ $1${NC}"; }
info() { echo -e "${CYAN}  → $1${NC}"; }
warn() { echo -e "${YELLOW}⚠ $1${NC}"; }
die()  { echo -e "${RED}✗ $1${NC}"; exit 1; }

# ── Config ────────────────────────────────────────────────────
GITHUB_REPO="https://github.com/rahulpal73071/livedukaan.git"
GITHUB_BRANCH="main"

INSTALL_ROOT="/var/www/livedukaan"
BACKEND_DIR="$INSTALL_ROOT/backend"
FRONTEND_DIR="$INSTALL_ROOT/frontend"
MEDIA_DIR="$INSTALL_ROOT/media"
LOG_DIR="/var/log/livedukaan"
CLONE_DIR="/tmp/livedukaan_update_$(date +%s)"

BACKEND_DOMAIN="livedukaan.server.tcagro.com"
FRONTEND_DOMAIN="livedukaan.tcagro.com"

DO_BACKEND=true
DO_FRONTEND=true

# ── Argument parsing ──────────────────────────────────────────
for arg in "$@"; do
  case $arg in
    --backend-only)  DO_FRONTEND=false ;;
    --frontend-only) DO_BACKEND=false  ;;
    --branch=*)      GITHUB_BRANCH="${arg#*=}" ;;
    --help|-h)
      echo "Usage: bash update.sh [--backend-only] [--frontend-only] [--branch=BRANCH]"
      exit 0 ;;
  esac
done

[ "$EUID" -ne 0 ] && die "Run as root: sudo bash update.sh"

echo -e "\n${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BOLD}${GREEN}  Live Dukaan — Update from GitHub${NC}"
echo -e "${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "  Repo  : $GITHUB_REPO"
echo -e "  Branch: $GITHUB_BRANCH"
echo -e "  Time  : $(date '+%Y-%m-%d %H:%M:%S')\n"

# ── Step 1: Pull latest code ──────────────────────────────────
info "Cloning latest code from GitHub..."
git clone --depth 1 --branch "$GITHUB_BRANCH" "$GITHUB_REPO" "$CLONE_DIR" \
  || die "Clone failed. Check network or branch name."

# Resolve repo root (handles potential sub-folder from GitHub ZIP naming)
REPO_ROOT="$CLONE_DIR"
[ -d "$CLONE_DIR/rahulpal73071-livedukaan" ] && REPO_ROOT="$CLONE_DIR/rahulpal73071-livedukaan"

[ -f "$REPO_ROOT/backend/manage.py" ]     || die "backend/manage.py not found"
[ -f "$REPO_ROOT/frontend/package.json" ] || die "frontend/package.json not found"

COMMIT=$(git -C "$CLONE_DIR" log -1 --format="%h — %s (%cr)" 2>/dev/null || echo "unknown")
ok "Cloned  commit: $COMMIT"

# ── Step 2: Backend update ────────────────────────────────────
if $DO_BACKEND; then
  echo -e "\n${BOLD}Backend Update${NC}"

  # Sync — never overwrite .env or media
  rsync -a \
    --exclude='.env' \
    --exclude='venv/' \
    --exclude='__pycache__/' \
    --exclude='*.pyc' \
    --exclude='db.sqlite3' \
    --exclude='media/' \
    "$REPO_ROOT/backend/" "$BACKEND_DIR/"
  info "Source files synced"

  cd "$BACKEND_DIR"
  source venv/bin/activate

  info "Installing/upgrading Python packages..."
  pip install -r requirements.txt -q
  pip install gunicorn -q

  info "Running migrations..."
  python manage.py migrate --noinput

  info "Collecting static files..."
  python manage.py collectstatic --noinput -v 0

  deactivate
  chown -R www-data:www-data "$BACKEND_DIR"

  info "Reloading Gunicorn (zero-downtime)..."
  systemctl reload livedukaan-backend 2>/dev/null \
    || systemctl restart livedukaan-backend
  sleep 2
  systemctl is-active --quiet livedukaan-backend \
    && ok "Backend updated and running" \
    || warn "Backend may have issues — check: journalctl -u livedukaan-backend -n 20"
fi

# ── Step 3: Frontend update ───────────────────────────────────
if $DO_FRONTEND; then
  echo -e "\n${BOLD}Frontend Update${NC}"

  rsync -a \
    --exclude='node_modules/' \
    --exclude='.next/' \
    --exclude='.env.production' \
    "$REPO_ROOT/frontend/" "$FRONTEND_DIR/"
  info "Source files synced"

  cd "$FRONTEND_DIR"

  info "Installing npm packages..."
  npm install --silent

  info "Building Next.js bundle..."
  npm run build || die "Build failed. Fix errors then re-run this script."

  # Copy static assets for standalone mode
  if [ -f ".next/standalone/server.js" ]; then
    cp -r .next/static   .next/standalone/.next/static 2>/dev/null || true
    cp -r public         .next/standalone/public       2>/dev/null || true
  fi

  info "Restarting PM2 (zero-downtime reload)..."
  pm2 reload livedukaan-frontend --update-env 2>/dev/null \
    || pm2 restart livedukaan-frontend
  pm2 save --force
  ok "Frontend updated and running"
fi

# ── Cleanup ───────────────────────────────────────────────────
rm -rf "$CLONE_DIR"

# ── Health check ──────────────────────────────────────────────
echo ""
sleep 2
BE_OK=false; FE_OK=false
curl -sf "http://localhost/api/auth/login/" -o /dev/null && BE_OK=true || true
curl -sf "http://127.0.0.1:3000/"          -o /dev/null && FE_OK=true || true

echo -e "\n${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BOLD}${GREEN}  ✅  Update Complete${NC}"
echo -e "${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "  Deployed: $COMMIT"
$BE_OK  && echo -e "  Backend : ${GREEN}✓ OK — https://$BACKEND_DOMAIN/api/${NC}" \
        || echo -e "  Backend : ${YELLOW}⚠ Check: journalctl -u livedukaan-backend -n 20${NC}"
$FE_OK  && echo -e "  Frontend: ${GREEN}✓ OK — https://$FRONTEND_DOMAIN${NC}" \
        || echo -e "  Frontend: ${YELLOW}⚠ Check: pm2 logs livedukaan-frontend${NC}"
echo ""
