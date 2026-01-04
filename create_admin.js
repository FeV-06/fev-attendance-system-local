"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const admin = await prisma.user.upsert({
        where: { email: 'admin@university.edu' },
        update: {},
        create: {
            email: 'admin@university.edu',
            name: 'Admin User',
            role: 'ADMIN' // Crucial
        }
    });
    console.log('Created Admin:', admin);
}
main()
    .catch(e => console.error(e))
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=create_admin.js.map