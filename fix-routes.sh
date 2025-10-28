#!/bin/bash

# Add dynamic export to all affiliate API routes
routes=(
  "app/api/admin/affiliates/list/route.ts"
  "app/api/admin/affiliates/stats/route.ts"
  "app/api/admin/affiliates/overview/route.ts"
  "app/api/affiliates/dashboard/route.ts"
  "app/api/affiliates/referrals/route.ts"
  "app/api/affiliates/earnings/route.ts"
  "app/api/affiliates/stats/route.ts"
)

for route in "${routes[@]}"; do
  if [ -f "$route" ]; then
    # Check if it already has the export
    if ! grep -q "export const dynamic" "$route"; then
      # Add after imports, before first export function
      sed -i "/^export async function/i export const dynamic = 'force-dynamic';\n" "$route"
      echo "✅ Added dynamic export to $route"
    else
      echo "⏭️  $route already has dynamic export"
    fi
  else
    echo "⚠️  $route not found"
  fi
done
