import { Controller, Post, Param, Body } from '@nestjs/common';
import { QueueService } from './queue.service';
import { SignageGateway } from '../websocket/signage.gateway';
import { SignageService } from '../signage/signage.service';
import { Public } from '../auth/decorators/public.decorator';

@Controller('api/signage')
@Public() // Legacy queue endpoints - no auth required
export class QueueController {
  constructor(
    private queueService: QueueService,
    private signageGateway: SignageGateway,
    private signageService: SignageService,
  ) {}

  /**
   * Map loket name to slot number (A=1, B=2, C=3, etc.)
   */
  private getSlotNumberFromLoket(loket: string): number {
    const char = loket.toUpperCase().charCodeAt(0);
    return char >= 65 && char <= 90 ? char - 64 : 1; // A=1, B=2, ...
  }

  @Post(':clientId/queue/call')
  async callQueue(
    @Param('clientId') clientId: string,
    @Body() data: {
      loket?: string;         // Legacy format
      nomor?: number;         // Legacy format
      slotNumber?: number;    // New format
      loketName?: string;     // New format
      currentNumber?: string; // New format
    },
  ) {
    // Support both legacy and new format
    const loketName = data.loketName || data.loket || 'A';
    const currentNumber = data.currentNumber || String(data.nomor || 0);
    const slotNumber = data.slotNumber || this.getSlotNumberFromLoket(loketName);

    // Update queue slot
    const updated = await this.queueService.updateQueueSlot(
      clientId,
      slotNumber,
      loketName,
      currentNumber,
    );

    // Lookup screen by code to get screenId and tenantId
    const screen = await this.queueService.getScreenByCode(clientId);

    // Emit WebSocket event untuk panggilan antrian (untuk animasi & TTS)
    // Legacy emit (for old players)
    this.signageGateway.emitQueue(clientId, {
      slotNumber: slotNumber,
      loketName: loketName,
      currentNumber: currentNumber,
    });

    // Modern emit (for new screen mode players)
    if (screen) {
      this.signageGateway.emitQueueCall(screen.tenantId, screen.id, {
        slotNumber: slotNumber,
        loketName: loketName,
        currentNumber: currentNumber,
      });
    }

    // Get updated full config dan emit refresh
    const config = await this.signageService.getSignageConfig(clientId);
    this.signageGateway.emitRefresh(clientId, config);

    return {
      message: 'Queue called successfully',
      data: updated,
    };
  }
}
