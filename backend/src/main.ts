import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const origins = process.env.FRONTEND_ORIGIN?.split(',').map((s) => s.trim());
  app.enableCors({ origin: origins || true });
  await app.listen(Number(process.env.PORT || 4000), '0.0.0.0');
}
bootstrap();
