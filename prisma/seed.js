"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config"); // Load env vars
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    // 1. Create Professors
    const profTuring = await prisma.user.upsert({
        where: { email: 'prof.cs@school.edu' },
        update: { name: 'Prof. Turing', role: 'PROFESSOR' },
        create: { email: 'prof.cs@school.edu', name: 'Prof. Turing', role: 'PROFESSOR' },
    });
    const profDarwin = await prisma.user.upsert({
        where: { email: 'prof.bio@school.edu' },
        update: { name: 'Prof. Darwin', role: 'PROFESSOR' },
        create: { email: 'prof.bio@school.edu', name: 'Prof. Darwin', role: 'PROFESSOR' },
    });
    // 2. Create Students
    const studentAlice = await prisma.user.upsert({
        where: { email: 'alice@school.edu' },
        update: { name: 'Alice Student', role: 'STUDENT' },
        create: { email: 'alice@school.edu', name: 'Alice Student', role: 'STUDENT' },
    });
    const studentBob = await prisma.user.upsert({
        where: { email: 'bob@school.edu' },
        update: { name: 'Bob Student', role: 'STUDENT' },
        create: { email: 'bob@school.edu', name: 'Bob Student', role: 'STUDENT' },
    });
    const studentCharlie = await prisma.user.upsert({
        where: { email: 'charlie@school.edu' },
        update: { name: 'Charlie Student', role: 'STUDENT' },
        create: { email: 'charlie@school.edu', name: 'Charlie Student', role: 'STUDENT' },
    });
    // 3. Create Courses
    const cs101 = await prisma.course.upsert({
        where: { code: 'CS101' },
        update: { name: 'Intro to Computer Science', professorId: profTuring.id },
        create: { code: 'CS101', name: 'Intro to Computer Science', professorId: profTuring.id },
    });
    const cs201 = await prisma.course.upsert({
        where: { code: 'CS201' },
        update: { name: 'Advanced Algorithms', professorId: profTuring.id },
        create: { code: 'CS201', name: 'Advanced Algorithms', professorId: profTuring.id },
    });
    const bio101 = await prisma.course.upsert({
        where: { code: 'BIO101' },
        update: { name: 'Intro to Biology', professorId: profDarwin.id },
        create: { code: 'BIO101', name: 'Intro to Biology', professorId: profDarwin.id },
    });
    // 4. Enrollments (Explicit)
    // Helper
    const enroll = async (studentId, courseId) => {
        const exists = await prisma.enrollment.findUnique({
            where: { studentId_courseId: { studentId, courseId } }
        });
        if (!exists) {
            await prisma.enrollment.create({ data: { studentId, courseId } });
        }
    };
    // Alice -> CS101, BIO101
    await enroll(studentAlice.id, cs101.id);
    await enroll(studentAlice.id, bio101.id);
    // Bob -> CS101
    await enroll(studentBob.id, cs101.id);
    // Charlie -> BIO101
    await enroll(studentCharlie.id, bio101.id);
    // 5. System Config (Singleton)
    await prisma.systemConfig.upsert({
        where: { id: 1 },
        update: {}, // No-op if exists
        create: {
            id: 1,
            defaultSessionDurationSeconds: 600,
            maxSessionDurationSeconds: 3600,
            attendanceThresholdPercentage: 75
        }
    });
    // 6. Real Email User for Testing
    const realUser = await prisma.user.upsert({
        where: { email: 'gorijulka786@gmail.com' },
        update: { name: 'Gori Julka', role: 'ADMIN', isSuspended: false },
        create: { email: 'gorijulka786@gmail.com', name: 'Gori Julka', role: 'ADMIN', isSuspended: false },
    });
    console.log({
        profTuring: profTuring.email,
        profDarwin: profDarwin.email,
        students: [studentAlice.email, studentBob.email, studentCharlie.email],
        realUser: realUser.email,
        enrollments: "Seeded",
        config: "Initialized"
    });
}
main()
    .then(async () => {
    await prisma.$disconnect();
})
    .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
});
//# sourceMappingURL=seed.js.map