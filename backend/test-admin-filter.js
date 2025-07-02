const telegramService = require("./src/services/telegramService");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function testAdminFilter() {
  try {
    const session = await prisma.telegramSession.findFirst({
      where: { isConnected: true }
    });
    
    if (!session) {
      console.log(" Nenhuma sessão conectada encontrada");
      return;
    }
    
    console.log(" Sessão encontrada:", session.phoneNumber);
    
    const groups = await telegramService.getGroupsAndChannels(session.sessionData);
    
    console.log(" Resultados filtrados (apenas admin/criador):");
    console.log("Total:", groups.length);
    
    groups.slice(0, 5).forEach(group => {
      console.log(`- ${group.title} (${group.type})`);
      console.log(`  ID: ${group.id}`);
      console.log(`  Participantes: ${group.membersCount}`);
      console.log(`  Criador: ${group.isCreator ? "" : ""}`);
      console.log(`  Admin: ${group.isAdmin ? "" : ""}`);
      console.log("");
    });
    
  } catch (error) {
    console.error(" Erro:", error.message);
  } finally {
    await prisma.$disconnect();
  }
}

testAdminFilter();
