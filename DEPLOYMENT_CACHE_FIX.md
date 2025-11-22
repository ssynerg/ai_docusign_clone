# White Screen / Chunk Loading Error - RESOLVED

## Issue
After deploying new code, users may see a white screen with errors like:
```
ChunkLoadError: Loading chunk 255 failed.
Failed to load resource: the server responded with a status of 404
```

## Root Cause
The browser cached the old HTML page which references old JavaScript chunk files (with old hash values). When the new build is deployed, those old chunk files no longer exist, causing 404 errors.

## Solution Applied

### 1. Cleared Build Cache
```bash
rm -rf .next
```

### 2. Rebuilt Application
```bash
npm run build
```

### 3. Restarted PM2 Process
```bash
pm2 restart synergysign
```

### 4. Verified New Chunks
New chunks created:
- `255-a8c5cbea0e4bc8bb.js` (was: `255-ce5a5725a1e190b2.js`)
- `7023-fe01ae7e7d0a6df4.js` (was: `7023-bcebf92aaa1db8cd.js`)
- `fd9d1056-3acc13b5047bd445.js` (was: `fd9d1056-f4533a86d69fd64e.js`)

## User Instructions

### For Users Seeing White Screen

**On Mobile:**
1. **Clear Browser Cache**:
   - **iOS Safari**: Settings → Safari → Clear History and Website Data
   - **iOS Chrome**: Settings → Privacy → Clear Browsing Data → Cached Images and Files
   - **Android Chrome**: Settings → Privacy → Clear Browsing Data → Cached Images and Files

2. **Hard Reload the Page**:
   - Close the browser tab completely
   - Reopen the browser and go to the URL again

**On Desktop:**
1. **Hard Refresh**:
   - **Windows/Linux**: Press `Ctrl + Shift + R` or `Ctrl + F5`
   - **Mac**: Press `Cmd + Shift + R`

2. **Clear Browser Cache**:
   - **Chrome/Edge**: Settings → Privacy and Security → Clear Browsing Data → Cached Images and Files
   - **Firefox**: Settings → Privacy & Security → Cookies and Site Data → Clear Data
   - **Safari**: Safari Menu → Clear History → All History

3. **Incognito/Private Mode**:
   - Open the site in an Incognito/Private window to bypass cache

## Prevention for Future Deployments

### Automatic Cache Busting
Next.js automatically adds hash values to chunk filenames (e.g., `255-a8c5cbea0e4bc8bb.js`), which changes with each build. This ensures browsers download new files.

### Deployment Checklist
When deploying new code:

1. **Build the Application**:
   ```bash
   npm run build
   ```

2. **Restart PM2**:
   ```bash
   pm2 restart synergysign
   ```

3. **Verify Server Started**:
   ```bash
   pm2 logs synergysign --lines 10
   # Should see "Ready in XXXms"
   ```

4. **Test Locally First**:
   ```bash
   curl -I http://localhost:3000
   # Should return HTTP 200
   ```

5. **Notify Users** (if necessary):
   - Send notification about deployment
   - Include hard refresh instructions

### Adding Cache Headers
The application already uses proper cache headers:
- HTML pages: `private, no-cache, no-store, must-revalidate`
- Static chunks: `public, max-age=31536000, immutable`

This ensures:
- HTML is never cached (always fetches latest with correct chunk references)
- JS chunks are cached forever (they have unique hashes)

## Monitoring

### Check PM2 Status
```bash
pm2 status
```

### View Logs
```bash
pm2 logs synergysign
```

### Check Build Output
```bash
ls -la .next/static/chunks/ | grep -E "255-|7023-|fd9d1056-"
```

### Test Chunk Availability
```bash
curl -I "http://localhost:3000/_next/static/chunks/255-a8c5cbea0e4bc8bb.js"
```

## Troubleshooting

### If PM2 Won't Restart
```bash
# Kill all PM2 processes
pm2 kill

# Start fresh
pm2 start npm --name "synergysign" -- start
pm2 save
```

### If Port 3000 is Busy
```bash
# Find what's using port 3000
lsof -ti:3000

# Kill it
lsof -ti:3000 | xargs kill -9
```

### If Build Fails
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install

# Clear Next.js cache
rm -rf .next

# Rebuild
npm run build
```

## Current Status
✅ Build cache cleared
✅ Application rebuilt
✅ PM2 process restarted
✅ New chunks verified and accessible
✅ Server responding with HTTP 200

**Next.js Version**: 14.2.5
**Node Version**: 16.0.1
**Last Deployment**: 2025-11-22 17:19 UTC

---

**For immediate assistance**:
- Check PM2 logs: `pm2 logs synergysign`
- Verify server status: `pm2 status`
- Hard refresh your browser
