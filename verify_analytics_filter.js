"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const axios_1 = __importDefault(require("axios"));
const BASE_URL = 'http://localhost:3000';
async function run() {
    try {
        // 1. Login as Admin
        console.log('Logging in as Admin...');
        const loginRes = await axios_1.default.post(`${BASE_URL}/auth/login`, { email: 'admin@university.edu' });
        const token = loginRes.data.token;
        console.log('Admin logged in. Token acquired.');
        const headers = { Authorization: `Bearer ${token}` };
        // 2. Fetch Courses
        console.log('\nFetching Courses...');
        const coursesRes = await axios_1.default.get(`${BASE_URL}/admin/courses`, { headers });
        const courses = coursesRes.data;
        console.log(`Found ${courses.length} courses:`, courses.map((c) => c.code).join(', '));
        if (courses.length === 0) {
            console.error('No courses found! Cannot verify filtering.');
            return;
        }
        const targetCourseId = courses[0].id;
        console.log(`Targeting First Course: ${courses[0].code} (${targetCourseId})`);
        // 3. Test Overview (Global)
        console.log('\nTesting Global Overview...');
        const globalRes = await axios_1.default.get(`${BASE_URL}/admin/analytics/overview`, { headers });
        console.log('Global Overview:', JSON.stringify(globalRes.data, null, 2));
        // 4. Test Overview (Filtered)
        console.log(`\nTesting Filtered Overview (Course: ${targetCourseId})...`);
        const filteredRes = await axios_1.default.get(`${BASE_URL}/admin/analytics/overview?courseId=${targetCourseId}`, { headers });
        console.log('Filtered Overview:', JSON.stringify(filteredRes.data, null, 2));
        if (filteredRes.data.totalCourses !== 1) {
            console.error('FAIL: Filtered totalCourses should be 1');
        }
        else {
            console.log('PASS: Filtered totalCourses is 1');
        }
        // 5. Test Invalid Filter
        console.log('\nTesting Invalid Course Filter...');
        try {
            await axios_1.default.get(`${BASE_URL}/admin/analytics/overview?courseId=invalid-id-123`, { headers });
            console.error('FAIL: Should have returned 404');
        }
        catch (e) {
            if (e.response.status === 404) {
                console.log('PASS: Returned 404 for invalid course');
            }
            else {
                console.error('FAIL: Unexpected error status', e.response.status);
            }
        }
        // 6. Test Trends (Filtered)
        console.log('\nTesting Filtered Trends...');
        const trendsRes = await axios_1.default.get(`${BASE_URL}/admin/analytics/attendance-trends?courseId=${targetCourseId}`, { headers });
        console.log(`Received ${trendsRes.data.length} trend points`);
        // 7. Test Risks (Filtered)
        console.log('\nTesting Filtered Risks...');
        const risksRes = await axios_1.default.get(`${BASE_URL}/admin/analytics/risk-signals?courseId=${targetCourseId}`, { headers });
        console.log('Risks:', Object.keys(risksRes.data));
    }
    catch (e) {
        console.error('Test Failed:', e.message);
        if (e.response)
            console.error('Data:', e.response.data);
    }
}
run();
//# sourceMappingURL=verify_analytics_filter.js.map