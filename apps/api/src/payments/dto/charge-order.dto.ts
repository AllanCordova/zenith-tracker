import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class PayerIdentificationDto {
  @ApiProperty({ example: 'CPF' })
  @IsString()
  @IsNotEmpty()
  type!: string;

  @ApiProperty({ example: '19119119100' })
  @IsString()
  @IsNotEmpty()
  number!: string;
}

export class ChargeOrderDto {
  @ApiProperty({ example: 'card-token-from-brick' })
  @IsString()
  @IsNotEmpty()
  token!: string;

  @ApiProperty({ example: 'visa' })
  @IsString()
  @IsNotEmpty()
  paymentMethodId!: string;

  @ApiPropertyOptional({ example: '310' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  issuerId?: string;

  @ApiPropertyOptional({ type: PayerIdentificationDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PayerIdentificationDto)
  identification?: PayerIdentificationDto;
}
