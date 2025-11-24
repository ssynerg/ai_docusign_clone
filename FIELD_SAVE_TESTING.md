# Field Save Testing & Debugging Guide

## Issue Report
User reported: "Did we stop saving fields all together???"

## What Was Changed

### 1. Enhanced Error Handling in `saveFieldValue`
**Location**: `components/documents/PdfFieldOverlay.tsx:462-511`

**Changes Made**:
- ✅ Added response validation (`if (!response.ok)`)
- ✅ Added user-facing error alerts
- ✅ Added console logging for successful saves
- ✅ Added detailed error messages for network failures

**Before**:
```typescript
try {
  await fetch(...);
  // Silent failure if API returns error
  setFields(...);
} catch (err) {
  console.error('Save field error:', err); // Only logs network errors
}
```

**After**:
```typescript
try {
  const response = await fetch(...);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
    console.error('Failed to save field:', errorData);
    alert(`Failed to save field: ${errorData.error || 'Unknown error'}`);
    return; // Stop execution - don't update UI
  }

  const result = await response.json();
  console.log('Field saved successfully:', result);

  setFields(...); // Only update UI if save succeeded
} catch (err) {
  console.error('Save field error:', err);
  alert(`Error saving field: ${err instanceof Error ? err.message : 'Network error'}`);
}
```

## How to Test if Field Saving is Working

### Test 1: Check Browser Console
1. Open browser DevTools (F12)
2. Go to the signing page
3. Click on a field and fill it in
4. Click "Confirm"
5. **Look for**:
   - ✅ `Field saved successfully: {success: true, field: {...}}`
   - ❌ `Failed to save field: ...` (means API error)
   - ❌ `Error saving field: ...` (means network error)

### Test 2: Check Network Tab
1. Open DevTools → Network tab
2. Click on a field and fill it in
3. Click "Confirm"
4. **Look for**:
   - Request: `PATCH /api/documents/[id]/fields/[fieldId]`
   - Status: **200 OK** (means save succeeded)
   - Status: **400/500** (means API error - check response)

### Test 3: Check Database Directly
```sql
-- Connect to PostgreSQL
psql $DATABASE_URL

-- Check if field values are being saved
SELECT id, "fieldType", label, value, "updatedAt"
FROM "document_fields"
WHERE "documentId" = 'YOUR_DOCUMENT_ID'
ORDER BY "updatedAt" DESC
LIMIT 10;

-- Check if updatedAt timestamp is recent
SELECT id, label, value,
  NOW() - "updatedAt" as "seconds_ago"
FROM "document_fields"
WHERE "documentId" = 'YOUR_DOCUMENT_ID'
ORDER BY "updatedAt" DESC;
```

### Test 4: Manual API Test
```bash
# Get a field ID from your document
DOCUMENT_ID="clxxxxxxx"
FIELD_ID="clyyyyyyy"

# Test the PATCH endpoint directly
curl -X PATCH \
  -H "Content-Type: application/json" \
  -d '{"value":"test value"}' \
  http://localhost:3000/api/documents/$DOCUMENT_ID/fields/$FIELD_ID

# Expected response:
# {"success":true,"field":{"id":"...","value":"test value",...}}
```

## What to Check if Fields Are NOT Saving

### 1. Check API Endpoint
The field save endpoint is: `/api/documents/[id]/fields/[fieldId]/route.ts`

**Verify it exists**:
```bash
ls -la /var/www/ai_docusign_clone/app/api/documents/\[id\]/fields/\[fieldId\]/route.ts
```

**Check for errors in code**:
```bash
cat /var/www/ai_docusign_clone/app/api/documents/\[id\]/fields/\[fieldId\]/route.ts
```

### 2. Check PM2 Logs
```bash
# Real-time logs
pm2 logs synergysign

# Filter for field-related errors
pm2 logs synergysign --nostream --lines 100 | grep -i "field\|PATCH\|error"

# Check for database errors
pm2 logs synergysign --nostream --lines 100 | grep -i "prisma\|database"
```

### 3. Check for CORS Issues
If testing from a different domain:
```bash
# Check if CORS headers are present
curl -I -H "Origin: https://doc.synergytech.cloud" \
  http://localhost:3000/api/documents/test/fields/test
```

### 4. Check Database Connection
```bash
# Test database connection
psql $DATABASE_URL -c "SELECT NOW();"

# Check if document_fields table exists
psql $DATABASE_URL -c "\d document_fields"
```

### 5. Common Issues & Solutions

#### Issue: "Failed to save field: Failed to update field"
**Cause**: Database error (field not found, constraint violation, etc.)
**Check**: PM2 logs for Prisma errors
```bash
pm2 logs synergysign | grep -i prisma
```

#### Issue: "Error saving field: Network error"
**Cause**: API endpoint not responding
**Check**: Server is running
```bash
pm2 status
curl http://localhost:3000/api/health
```

#### Issue: No error, but field not saved
**Cause**: Response validation might be passing but database update failing silently
**Solution**: Check the API response body in Network tab

#### Issue: "Field saved successfully" but value not persisting
**Cause**: Database update succeeded but not being read back correctly
**Check**: Field loading logic in `loadFields()`

## Current Implementation Status

### ✅ What's Working
1. **API Endpoint**: `/api/documents/[id]/fields/[fieldId]/route.ts` exists and handles PATCH
2. **Error Handling**: Now shows alerts and logs if save fails
3. **Response Validation**: Checks if API returned success
4. **User Feedback**: User sees error message if something goes wrong

### 🔍 What Was Added (Latest Changes)
1. Response status checking (`if (!response.ok)`)
2. Error alerts for failed saves
3. Success logging for debugging
4. Better error messages

### 📝 How Field Saving Works

**Flow**:
1. User clicks field → Modal opens
2. User enters value/draws signature
3. User clicks "Confirm"
4. `saveFieldValue()` is called
5. Sends PATCH to `/api/documents/[documentId]/fields/[fieldId]`
6. API updates database via Prisma
7. Returns `{success: true, field: {...}}`
8. Frontend updates local state
9. Modal closes
10. `onFieldsUpdate()` callback triggers (optional)

**Key Functions**:
- `saveFieldValue()` - components/documents/PdfFieldOverlay.tsx:462
- PATCH handler - app/api/documents/[id]/fields/[fieldId]/route.ts:5

## Next Steps if Still Not Working

1. **Enable Debug Logging**:
   - Add `console.log` statements in the API route
   - Log every PATCH request body
   - Log database query results

2. **Test with Simple Field**:
   - Create a basic text field
   - Try to save just "test"
   - Check if it appears in database

3. **Check Signing vs Edit Mode**:
   - Field saving works differently in edit vs sign mode
   - Verify you're in the correct mode
   - Check if `currentSignerId` is set correctly

4. **Verify Field Assignment**:
   - Fields must be assigned to a signer to be fillable in sign mode
   - Check `assignedToId` matches the current signer

## Monitoring Field Saves

### Real-Time Monitoring
```bash
# Watch for PATCH requests
pm2 logs synergysign | grep PATCH

# Watch for successful saves
pm2 logs synergysign | grep "Field saved successfully"

# Watch for errors
pm2 logs synergysign --err
```

### Database Monitoring
```sql
-- Watch for field updates (run in psql)
SELECT id, label, value, "updatedAt"
FROM "document_fields"
WHERE "updatedAt" > NOW() - INTERVAL '1 minute'
ORDER BY "updatedAt" DESC;
```

---

**Last Updated**: 2025-11-22 18:30 UTC
**Status**: ✅ Enhanced error handling deployed
**Next**: User should test and report if they see any error messages
