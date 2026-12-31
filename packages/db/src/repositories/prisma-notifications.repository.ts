import type { NotificationDto } from '@utkarsh/contracts';
import type { NotificationsRepositoryPort } from '@utkarsh/domain';
import type { PrismaClient } from '../client.js';

export type PrismaNotificationsRepository = NotificationsRepositoryPort;

export function PrismaNotificationsRepository(
  prisma: PrismaClient
): NotificationsRepositoryPort {
  return {
    async listForUser(
      userId: string,
      limit: number,
      offset: number
    ): Promise<{ items: NotificationDto[]; unreadCount: number; total: number }> {
      const [total, unreadCount, rows] = await Promise.all([
        prisma.notification.count({ where: { userId, channel: 'IN_APP' } }),
        prisma.notification.count({ where: { userId, channel: 'IN_APP', readAt: null } }),
        prisma.notification.findMany({
          where: { userId, channel: 'IN_APP' },
          orderBy: { createdAt: 'desc' },
          take: limit,
          skip: offset,
        }),
      ]);

      return {
        total,
        unreadCount,
        items: rows.map((r) => ({
          id: r.id,
          channel: r.channel as NotificationDto['channel'],
          title: r.title ?? 'Update',
          message: r.body,
          relatedEntityType: r.templateKey ?? null,
          relatedEntityId: r.providerId ?? null,
          actionUrl: null,
          readAt: r.readAt ? r.readAt.toISOString() : null,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },

    async markRead(userId: string, notificationId: string): Promise<boolean> {
      const res = await prisma.notification.updateMany({
        where: { id: notificationId, userId, readAt: null },
        data: { readAt: new Date() },
      });
      return res.count > 0;
    },

    async markAllRead(userId: string): Promise<number> {
      const res = await prisma.notification.updateMany({
        where: { userId, readAt: null },
        data: { readAt: new Date() },
      });
      return res.count;
    },
  };
}
