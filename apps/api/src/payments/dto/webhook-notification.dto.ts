import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  Allow,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class WebhookPaymentDataDto {
  @ApiProperty({ example: '1234567890' })
  @Transform(({ value }) => (value == null ? value : String(value)))
  @IsString()
  @IsNotEmpty()
  id!: string;
}

export class WebhookNotificationDto {
  @ApiProperty({ type: WebhookPaymentDataDto })
  @Transform(({ value }) => {
    const dto = new WebhookPaymentDataDto();
    if (value && typeof value === 'object' && 'id' in value) {
      const id = (value as { id?: unknown }).id;
      if (id != null) {
        dto.id = String(id);
      }
    }
    return dto;
  })
  @ValidateNested()
  @Type(() => WebhookPaymentDataDto)
  data!: WebhookPaymentDataDto;

  @ApiPropertyOptional({ example: 'payment.updated' })
  @Allow()
  @IsOptional()
  action?: string;

  @ApiPropertyOptional({ example: 'v1' })
  @Allow()
  @IsOptional()
  api_version?: string;

  @ApiPropertyOptional({ example: '7255333517291496' })
  @Allow()
  @IsOptional()
  application_id?: string;

  @ApiPropertyOptional({ example: 'payment' })
  @Allow()
  @IsOptional()
  type?: string;

  @Allow()
  @IsOptional()
  date_created?: string;

  @Allow()
  @IsOptional()
  id?: string | number;

  @Allow()
  @IsOptional()
  live_mode?: boolean;

  @Allow()
  @IsOptional()
  user_id?: string | number;
}
