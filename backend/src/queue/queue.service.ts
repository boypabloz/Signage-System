import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * TASK-1-17: Legacy Queue Service (Adapted to New Schema)
 * 
 * Maintains backward compatibility with operator panel
 * Maps clientId to tenantId (DEFAULT tenant for MVP)
 * 
 * @author AI Assistant
 * @date 2024-11-19
 */

@Injectable()
export class QueueService {
  constructor(private prisma: PrismaService) {}

  /**
   * Update queue slot (upsert)
   * Maps clientId to screen's tenant
   */
  async updateQueueSlot(
    clientId: string,
    slotNumber: number,
    loketName: string,
    currentNumber: string,
  ) {
    // Get screen's tenantId from clientId (screen code)
    const screen = await this.prisma.screen.findFirst({
      where: { code: clientId },
      select: { tenantId: true },
    });

    const tenantId = screen?.tenantId || 'default';

    // Check if slot exists
    const existing = await this.prisma.queueSlot.findUnique({
      where: {
        clientId_slotNumber: {
          clientId,
          slotNumber,
        },
      },
    });

    if (existing) {
      // Update existing slot
      return this.prisma.queueSlot.update({
        where: {
          clientId_slotNumber: {
            clientId,
            slotNumber,
          },
        },
        data: {
          loketName,
          currentNumber,
          updatedAt: new Date(),
        },
      });
    } else {
      // Create new slot
      return this.prisma.queueSlot.create({
        data: {
          tenantId,
          clientId,
          slotNumber,
          loketName,
          currentNumber,
        },
      });
    }
  }

  /**
   * Get all queue slots for a client
   * Used by signage player to display queue
   */
  async getQueueSlots(clientId: string) {
    return this.prisma.queueSlot.findMany({
      where: { clientId },
      orderBy: { slotNumber: 'asc' },
    });
  }

  /**
   * Get screen by code (for WebSocket room lookup)
   */
  async getScreenByCode(code: string) {
    return this.prisma.screen.findFirst({
      where: { code },
      select: {
        id: true,
        code: true,
        tenantId: true,
      },
    });
  }
}
