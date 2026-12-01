import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorEnvelopeDto } from '../common/http-envelope.dto';
import { WebhookNotificationDto } from './dto/webhook-notification.dto';
import { PaymentsService } from './payments.service';
import { gatewayPaymentIdFromNotification } from './webhook-signature';

@ApiTags('payments')
@Controller('payments')
export class PaymentsWebhookController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Recebe notificação autenticada do gateway e ativa Assinatura quando aprovado.',
  })
  @ApiOkResponse({ description: 'Notificação recebida.' })
  @ApiUnauthorizedResponse({ type: ErrorEnvelopeDto })
  webhook(
    @Headers('x-signature') xSignature: string | undefined,
    @Headers('x-request-id') xRequestId: string | undefined,
    @Req() req: { query: Record<string, unknown> },
    @Body() dto: WebhookNotificationDto,
  ) {
    return this.paymentsService.handleWebhook({
      xSignature,
      xRequestId,
      gatewayPaymentId: gatewayPaymentIdFromNotification({
        query: req.query,
        bodyDataId: dto.data.id,
      }),
    });
  }
}
