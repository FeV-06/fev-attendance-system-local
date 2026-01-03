#!/bin/bash
TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjA5NjdmMTQ1LTAwYjgtNDRmNi1iZDI4LTQwYjAzMzI1ODc5YSIsImVtYWlsIjoiYWRtaW5AdW5pdmVyc2l0eS5lZHUiLCJyb2xlIjoiQURNSU4iLCJuYW1lIjoiQWRtaW4gVXNlciIsImlhdCI6MTc2NzQwNDkxMX0.4hTu5iqumrwXWK5lcZlFnFWSoXgoVUgXLPqLB6nxOJU"
BASE="http://localhost:3000"
COURSE_ID="0f99aa91-8cc5-48c9-817c-a68b05c1c89b"

echo "--- 1. GLOBAL OVERVIEW ---"
curl -s -H "Authorization: Bearer $TOKEN" "$BASE/admin/analytics/overview" | python3 -m json.tool

echo -e "\n\n--- 2. FILTERED OVERVIEW (CS101) ---"
curl -s -H "Authorization: Bearer $TOKEN" "$BASE/admin/analytics/overview?courseId=$COURSE_ID" | python3 -m json.tool

echo -e "\n\n--- 3. FILTERED TRENDS (CS101) ---"
curl -s -H "Authorization: Bearer $TOKEN" "$BASE/admin/analytics/attendance-trends?courseId=$COURSE_ID" | python3 -m json.tool

echo -e "\n\n--- 4. INVALID FILTER [EXPECT 404] ---"
curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $TOKEN" "$BASE/admin/analytics/overview?courseId=INVALID"
echo ""
