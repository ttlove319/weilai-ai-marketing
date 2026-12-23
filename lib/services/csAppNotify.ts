import { prisma } from '@/app/lib/prisma';

const MAX_PREVIEW_LENGTH = 100;

function buildPreview(text: string) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  return normalized.length > MAX_PREVIEW_LENGTH
    ? `${normalized.slice(0, MAX_PREVIEW_LENGTH)}…`
    : normalized;
}

export async function notifyCustomerServiceAppUsers(input: {
  conversationId: string;
  text: string;
}) {
  try {
    const admins = await prisma.adminuser.findMany({
      where: { status: 'active' },
      select: { username: true },
    });

    const recipients = await prisma.appuser.findMany({
      where: {
        status: 'active',
        deletedAt: null,
        OR: [
          { username: { in: admins.map((admin) => admin.username) } },
          { roleId: { not: null } },
        ],
      },
      select: { id: true },
    });

    if (!recipients.length) return;

    const preview = buildPreview(input.text);
    const content = `${preview}\n会话：${input.conversationId}`;
    await prisma.usernotification.createMany({
      data: recipients.map((recipient) => ({
        userId: recipient.id,
        type: 'customer_service',
        title: '新的客服咨询',
        content,
      })),
    });
  } catch (error) {
    console.error('[Customer Service App Notify] Failed:', error);
  }
}
