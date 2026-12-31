import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { raw } from 'express';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [HttpModule], // Nhớ import cái này
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(raw({ type: 'image/*', limit: '5mb', inflate: false }))
      .forRoutes('chat/signs');
  }
}
