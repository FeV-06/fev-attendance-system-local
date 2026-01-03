
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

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
