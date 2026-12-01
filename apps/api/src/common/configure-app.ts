import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpExceptionFilter } from './http-exception.filter';
import { ResponseInterceptor } from './response.interceptor';
import { useSecurityHeaders } from './security-headers';
import { setupSwagger } from './setup-swagger';

export function configureApp(app: INestApplication): void {
  const origin = app.get(ConfigService).getOrThrow<string>('FRONTEND_URL');
  useSecurityHeaders(app);
  app.enableCors({ origin });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());
  setupSwagger(app);
}
